"""Briefing Architect - FastAPI backend."""
import asyncio
import base64
import json
import logging
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field
from starlette.middleware.cors import CORSMiddleware

from auth import create_access_token, get_current_user, hash_password, verify_password
from exporters import export_excel, export_pdf
from llm_extractor import TEAM_SCHEMAS, extract_spec_sheet
from parsers import excel_preview, parse_file, to_text_corpus

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI(title="Briefing Architect API")
api = APIRouter(prefix="/api")


# ---------- Models ----------
class RegisterPayload(BaseModel):
    email: EmailStr
    password: str
    name: Optional[str] = None


class LoginPayload(BaseModel):
    email: EmailStr
    password: str


class AuthResponse(BaseModel):
    token: str
    user: Dict[str, Any]


class LineItem(BaseModel):
    id: Optional[str] = None
    line_id: Optional[str] = None

    class Config:
        extra = "allow"


class CostItem(BaseModel):
    id: Optional[str] = None
    item: Optional[str] = None
    description: Optional[str] = None
    qty: Optional[float] = 1
    rate_eur: Optional[float] = 0


class BriefUpdate(BaseModel):
    campaign: Optional[str] = None
    team: Optional[str] = None
    line_items: Optional[List[Dict[str, Any]]] = None
    validation_errors: Optional[List[Dict[str, Any]]] = None
    cost_items: Optional[List[Dict[str, Any]]] = None
    fx_rate: Optional[float] = None
    notes: Optional[str] = None


# ---------- Auth ----------
@api.post("/auth/register", response_model=AuthResponse)
async def register(payload: RegisterPayload):
    existing = await db.users.find_one({"email": payload.email.lower()}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user = {
        "id": str(uuid.uuid4()),
        "email": payload.email.lower(),
        "name": payload.name or payload.email.split("@")[0],
        "password_hash": hash_password(payload.password),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(user)
    token = create_access_token(user["id"], user["email"])
    return AuthResponse(
        token=token,
        user={"id": user["id"], "email": user["email"], "name": user["name"]},
    )


@api.post("/auth/login", response_model=AuthResponse)
async def login(payload: LoginPayload):
    user = await db.users.find_one({"email": payload.email.lower()}, {"_id": 0})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(user["id"], user["email"])
    return AuthResponse(
        token=token,
        user={"id": user["id"], "email": user["email"], "name": user.get("name")},
    )


@api.get("/auth/me")
async def me(current: dict = Depends(get_current_user)):
    user = await db.users.find_one({"id": current["id"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


# ---------- Templates ----------
@api.get("/templates")
async def list_templates(current: dict = Depends(get_current_user)):
    # Merge defaults with user overrides.
    overrides = await db.user_templates.find(
        {"user_id": current["id"]}, {"_id": 0}
    ).to_list(10)
    by_team = {o["team"]: o["fields"] for o in overrides}
    out = []
    for team, default_fields in TEAM_SCHEMAS.items():
        fields = by_team.get(team, default_fields)
        out.append({
            "team": team,
            "fields": fields,
            "is_custom": team in by_team,
        })
    return out


class TemplateUpdate(BaseModel):
    fields: List[str]


@api.put("/templates/{team}")
async def upsert_template(
    team: str,
    payload: TemplateUpdate,
    current: dict = Depends(get_current_user),
):
    if team not in TEAM_SCHEMAS:
        raise HTTPException(status_code=400, detail="Invalid team")
    fields = [f.strip() for f in payload.fields if f and f.strip()]
    if "line_id" not in fields:
        fields = ["line_id"] + fields
    await db.user_templates.update_one(
        {"user_id": current["id"], "team": team},
        {"$set": {"user_id": current["id"], "team": team, "fields": fields}},
        upsert=True,
    )
    return {"team": team, "fields": fields, "is_custom": True}


@api.delete("/templates/{team}")
async def reset_template(team: str, current: dict = Depends(get_current_user)):
    if team not in TEAM_SCHEMAS:
        raise HTTPException(status_code=400, detail="Invalid team")
    await db.user_templates.delete_one({"user_id": current["id"], "team": team})
    return {"team": team, "reset": True}


# ---------- Briefs ----------
MAX_SOURCE_BYTES = 10 * 1024 * 1024  # 10 MB


async def _load_user_schemas(user_id: str) -> Dict[str, List[str]]:
    """Return {team: fields} override map for user's custom templates."""
    docs = await db.user_templates.find(
        {"user_id": user_id}, {"_id": 0, "team": 1, "fields": 1}
    ).to_list(10)
    return {d["team"]: d["fields"] for d in docs}


async def _extract_one(
    team: str,
    corpus: str,
    field_mapping: Optional[Dict[str, str]],
    schema_override: Optional[List[str]] = None,
):
    try:
        return team, await extract_spec_sheet(
            team,
            corpus,
            str(uuid.uuid4()),
            field_mapping=field_mapping,
            schema_override=schema_override,
        ), None
    except Exception as e:
        return team, None, str(e)


def _build_corpus_for_team(
    parsed_full: Dict[str, Any],
    filename: str,
    content: bytes,
    team: str,
    sheet_selection: Optional[Dict[str, List[str]]],
) -> str:
    """For Excel + sheet_selection, parse only the team's sheets. Else reuse full parse."""
    if (
        parsed_full.get("type") == "excel"
        and sheet_selection
        and sheet_selection.get(team)
    ):
        team_parsed = parse_file(filename, content, sheet_filter=sheet_selection[team])
        return to_text_corpus(team_parsed)
    return to_text_corpus(parsed_full)


@api.post("/briefs/preview")
async def preview_source(
    file: UploadFile = File(...),
    current: dict = Depends(get_current_user),
):
    """Lightweight preview: sheet names, headers, row counts (Excel). Returns source type for others."""
    content = await file.read()
    if len(content) > MAX_SOURCE_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds 10 MB limit")
    lower = file.filename.lower()
    if lower.endswith(".xlsx") or lower.endswith(".xlsm") or lower.endswith(".xls"):
        try:
            return excel_preview(content)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Excel preview failed: {e}")
    if lower.endswith(".docx"):
        return {"type": "docx", "sheets": []}
    if lower.endswith(".pdf"):
        return {"type": "pdf", "sheets": []}
    if lower.endswith(".pptx"):
        return {"type": "pptx", "sheets": []}
    raise HTTPException(status_code=400, detail=f"Unsupported file type: {file.filename}")


@api.post("/briefs/upload")
async def upload_brief(
    team: str = Form(""),
    teams: str = Form(""),
    campaign: str = Form(""),
    sheet_selection: str = Form(""),
    field_mapping: str = Form(""),
    file: UploadFile = File(...),
    current: dict = Depends(get_current_user),
):
    # Determine team list
    team_list: List[str] = []
    if teams:
        team_list = [t.strip() for t in teams.split(",") if t.strip()]
    elif team:
        team_list = [team]
    if not team_list:
        raise HTTPException(status_code=400, detail="Select at least one team")
    for t in team_list:
        if t not in TEAM_SCHEMAS:
            raise HTTPException(status_code=400, detail=f"Invalid team: {t}")

    # Parse selection + mapping
    sel: Optional[Dict[str, List[str]]] = None
    if sheet_selection:
        try:
            sel = json.loads(sheet_selection)
        except json.JSONDecodeError:
            raise HTTPException(status_code=400, detail="sheet_selection must be valid JSON")
    fm: Optional[Dict[str, str]] = None
    if field_mapping:
        try:
            fm = json.loads(field_mapping)
        except json.JSONDecodeError:
            raise HTTPException(status_code=400, detail="field_mapping must be valid JSON")

    content = await file.read()
    if len(content) > MAX_SOURCE_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds 10 MB limit")
    try:
        parsed_full = parse_file(file.filename, content)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    # Run extraction per team in parallel
    user_schemas = await _load_user_schemas(current["id"])
    tasks = [
        _extract_one(
            t,
            _build_corpus_for_team(parsed_full, file.filename, content, t, sel),
            fm,
            schema_override=user_schemas.get(t),
        )
        for t in team_list
    ]
    results = await asyncio.gather(*tasks)

    if all(err is not None for _, _, err in results):
        first_err = results[0][2] or "LLM extraction failed"
        if "Budget" in first_err or "budget" in first_err or "quota" in first_err.lower():
            raise HTTPException(
                status_code=402,
                detail="LLM budget exceeded. Please top up your Emergent Universal Key from Profile → Universal Key → Add Balance.",
            )
        raise HTTPException(status_code=500, detail=f"LLM extraction failed: {first_err}")

    now_iso = datetime.now(timezone.utc).isoformat()
    bundle_id = str(uuid.uuid4()) if len(team_list) > 1 else None
    sheets_available = (
        [s["name"] for s in parsed_full.get("sheets", [])]
        if parsed_full.get("type") == "excel"
        else []
    )
    source_b64 = base64.b64encode(content).decode("ascii")
    created: List[Dict[str, Any]] = []
    for t, extracted, err in results:
        if err is not None:
            continue
        brief = {
            "id": str(uuid.uuid4()),
            "user_id": current["id"],
            "owner_email": current.get("email"),
            "bundle_id": bundle_id,
            "campaign": campaign or extracted.get("campaign") or file.filename,
            "team": t,
            "source_filename": file.filename,
            "source_type": parsed_full.get("type"),
            "source_b64": source_b64,
            "sheets_available": sheets_available,
            "sheet_selection": sel,
            "field_mapping": fm,
            "line_items": extracted.get("line_items", []),
            "validation_errors": extracted.get("validation_errors", []),
            "cost_items": [],
            "fx_rate": 1.08,
            "notes": "",
            "created_at": now_iso,
            "updated_at": now_iso,
        }
        await db.briefs.insert_one(brief.copy())
        brief.pop("_id", None)
        brief.pop("source_b64", None)  # Never return source in responses
        created.append(brief)

    if not created:
        raise HTTPException(status_code=500, detail="All team extractions failed")

    if len(team_list) == 1 and not bundle_id:
        return created[0]
    return {"bundle_id": bundle_id, "briefs": created}


class ReExtractPayload(BaseModel):
    team: Optional[str] = None
    sheet_selection: Optional[Dict[str, List[str]]] = None
    field_mapping: Optional[Dict[str, str]] = None


@api.post("/briefs/{brief_id}/reextract")
async def reextract_brief(
    brief_id: str,
    payload: ReExtractPayload,
    current: dict = Depends(get_current_user),
):
    brief = await db.briefs.find_one(
        {"id": brief_id, "user_id": current["id"]}, {"_id": 0}
    )
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found")
    if not brief.get("source_b64"):
        raise HTTPException(status_code=400, detail="No source file stored for this brief")

    content = base64.b64decode(brief["source_b64"])
    filename = brief["source_filename"]
    try:
        parsed_full = parse_file(filename, content)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    team = payload.team or brief["team"]
    if team not in TEAM_SCHEMAS:
        raise HTTPException(status_code=400, detail=f"Invalid team: {team}")
    sel = payload.sheet_selection if payload.sheet_selection is not None else brief.get("sheet_selection")
    fm = payload.field_mapping if payload.field_mapping is not None else brief.get("field_mapping")

    corpus = _build_corpus_for_team(parsed_full, filename, content, team, sel)
    user_schemas = await _load_user_schemas(current["id"])
    try:
        extracted = await extract_spec_sheet(
            team,
            corpus,
            str(uuid.uuid4()),
            field_mapping=fm,
            schema_override=user_schemas.get(team),
        )
    except Exception as e:
        msg = str(e)
        if "Budget" in msg or "budget" in msg or "quota" in msg.lower():
            raise HTTPException(status_code=402, detail="LLM budget exceeded.")
        raise HTTPException(status_code=500, detail=f"LLM extraction failed: {msg}")

    update = {
        "team": team,
        "line_items": extracted.get("line_items", []),
        "validation_errors": extracted.get("validation_errors", []),
        "sheet_selection": sel,
        "field_mapping": fm,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.briefs.update_one({"id": brief_id}, {"$set": update})
    updated = await db.briefs.find_one({"id": brief_id}, {"_id": 0, "source_b64": 0})
    return updated


@api.get("/bundles/{bundle_id}")
async def get_bundle(bundle_id: str, current: dict = Depends(get_current_user)):
    email = (current.get("email") or "").lower()
    briefs = await db.briefs.find(
        {
            "bundle_id": bundle_id,
            "$or": [
                {"user_id": current["id"]},
                {"shared_with.email": email},
            ],
        },
        {"_id": 0, "source_b64": 0},
    ).to_list(10)
    if not briefs:
        raise HTTPException(status_code=404, detail="Bundle not found")
    return {"bundle_id": bundle_id, "briefs": briefs}


@api.get("/briefs")
async def list_briefs(current: dict = Depends(get_current_user)):
    email = (current.get("email") or "").lower()
    briefs = await db.briefs.find(
        {
            "$or": [
                {"user_id": current["id"]},
                {"shared_with.email": email},
            ]
        },
        {"_id": 0, "source_b64": 0},
    ).sort("created_at", -1).to_list(200)
    for b in briefs:
        b["is_owner"] = b.get("user_id") == current["id"]
    return briefs


def _can_access(brief: dict, current: dict) -> bool:
    if brief.get("user_id") == current["id"]:
        return True
    email = (current.get("email") or "").lower()
    for s in brief.get("shared_with", []) or []:
        if s.get("email", "").lower() == email:
            return True
    return False


@api.get("/briefs/{brief_id}")
async def get_brief(brief_id: str, current: dict = Depends(get_current_user)):
    brief = await db.briefs.find_one(
        {"id": brief_id}, {"_id": 0, "source_b64": 0}
    )
    if not brief or not _can_access(brief, current):
        raise HTTPException(status_code=404, detail="Brief not found")
    brief["is_owner"] = brief.get("user_id") == current["id"]
    if brief.get("bundle_id"):
        siblings = await db.briefs.find(
            {"bundle_id": brief["bundle_id"], "user_id": brief["user_id"]},
            {"_id": 0, "id": 1, "team": 1, "campaign": 1},
        ).to_list(10)
        brief["siblings"] = siblings
    return brief


@api.patch("/briefs/{brief_id}")
async def update_brief(
    brief_id: str, payload: BriefUpdate, current: dict = Depends(get_current_user)
):
    brief = await db.briefs.find_one({"id": brief_id}, {"_id": 0})
    if not brief or not _can_access(brief, current):
        raise HTTPException(status_code=404, detail="Brief not found")
    # Shared viewers (access=view) cannot edit
    if brief.get("user_id") != current["id"]:
        email = (current.get("email") or "").lower()
        shared = next(
            (s for s in brief.get("shared_with", []) if s.get("email", "").lower() == email),
            None,
        )
        if not shared or shared.get("access") != "edit":
            raise HTTPException(status_code=403, detail="Read-only access")

    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    update["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.briefs.update_one({"id": brief_id}, {"$set": update})
    out = await db.briefs.find_one({"id": brief_id}, {"_id": 0, "source_b64": 0})
    return out


@api.delete("/briefs/{brief_id}")
async def delete_brief(brief_id: str, current: dict = Depends(get_current_user)):
    # Owner-only
    result = await db.briefs.delete_one({"id": brief_id, "user_id": current["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Brief not found")
    return {"ok": True}


class SharePayload(BaseModel):
    emails: List[EmailStr]
    access: str = "view"  # "view" | "edit"


@api.post("/briefs/{brief_id}/share")
async def share_brief(
    brief_id: str, payload: SharePayload, current: dict = Depends(get_current_user)
):
    brief = await db.briefs.find_one({"id": brief_id, "user_id": current["id"]})
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found")
    access = payload.access if payload.access in ("view", "edit") else "view"
    existing = {s["email"]: s for s in brief.get("shared_with", []) or []}
    for e in payload.emails:
        existing[e.lower()] = {"email": e.lower(), "access": access}
    shared_with = list(existing.values())
    await db.briefs.update_one(
        {"id": brief_id}, {"$set": {"shared_with": shared_with}}
    )
    return {"shared_with": shared_with}


@api.delete("/briefs/{brief_id}/share/{email}")
async def unshare_brief(
    brief_id: str, email: str, current: dict = Depends(get_current_user)
):
    brief = await db.briefs.find_one({"id": brief_id, "user_id": current["id"]})
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found")
    shared_with = [
        s for s in brief.get("shared_with", []) or [] if s.get("email", "").lower() != email.lower()
    ]
    await db.briefs.update_one(
        {"id": brief_id}, {"$set": {"shared_with": shared_with}}
    )
    return {"shared_with": shared_with}


@api.get("/briefs/{brief_id}/export/excel")
async def export_brief_excel(brief_id: str, current: dict = Depends(get_current_user)):
    brief = await db.briefs.find_one({"id": brief_id}, {"_id": 0})
    if not brief or not _can_access(brief, current):
        raise HTTPException(status_code=404, detail="Brief not found")
    content = export_excel(brief)
    filename = f"spec-sheet-{brief.get('campaign', 'brief')}.xlsx".replace(" ", "_")
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@api.get("/briefs/{brief_id}/export/pdf")
async def export_brief_pdf(brief_id: str, current: dict = Depends(get_current_user)):
    brief = await db.briefs.find_one({"id": brief_id}, {"_id": 0})
    if not brief or not _can_access(brief, current):
        raise HTTPException(status_code=404, detail="Brief not found")
    content = export_pdf(brief)
    filename = f"spec-sheet-{brief.get('campaign', 'brief')}.pdf".replace(" ", "_")
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ---------- FX rates ----------
@api.get("/fx/eur-usd")
async def get_eur_usd_rate():
    """Fetch live EUR → USD exchange rate from a free public API (no key required)."""
    try:
        async with httpx.AsyncClient(timeout=6.0) as http:
            r = await http.get("https://open.er-api.com/v6/latest/EUR")
            data = r.json()
        rate = data.get("rates", {}).get("USD")
        if not rate:
            raise ValueError("USD rate missing in response")
        return {
            "base": "EUR",
            "target": "USD",
            "rate": float(rate),
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "source": "open.er-api.com",
        }
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Failed to fetch FX rate: {e}")


# ---------- Health ----------
@api.get("/")
async def root():
    return {"service": "briefing-architect", "status": "ok"}


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
