"""Briefing Architect - FastAPI backend."""
import logging
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field
from starlette.middleware.cors import CORSMiddleware

from auth import create_access_token, get_current_user, hash_password, verify_password
from exporters import export_excel, export_pdf
from llm_extractor import TEAM_SCHEMAS, extract_spec_sheet
from parsers import parse_file, to_text_corpus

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
    return [{"team": t, "fields": fs} for t, fs in TEAM_SCHEMAS.items()]


# ---------- Briefs ----------
@api.post("/briefs/upload")
async def upload_brief(
    team: str = Form(""),
    teams: str = Form(""),
    campaign: str = Form(""),
    file: UploadFile = File(...),
    current: dict = Depends(get_current_user),
):
    # Determine team list: prefer `teams` (CSV), else fall back to single `team`.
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

    content = await file.read()
    try:
        parsed = parse_file(file.filename, content)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    corpus = to_text_corpus(parsed)
    bundle_id = str(uuid.uuid4()) if len(team_list) > 1 else None

    # Run extractions in parallel
    import asyncio as _asyncio

    async def _extract(t: str):
        try:
            return t, await extract_spec_sheet(t, corpus, str(uuid.uuid4())), None
        except Exception as e:
            return t, None, str(e)

    results = await _asyncio.gather(*[_extract(t) for t in team_list])

    # If all failed, surface the first error
    if all(err is not None for _, _, err in results):
        first_err = results[0][2] or "LLM extraction failed"
        if "Budget" in first_err or "budget" in first_err or "quota" in first_err.lower():
            raise HTTPException(
                status_code=402,
                detail="LLM budget exceeded. Please top up your Emergent Universal Key from Profile → Universal Key → Add Balance.",
            )
        raise HTTPException(status_code=500, detail=f"LLM extraction failed: {first_err}")

    now_iso = datetime.now(timezone.utc).isoformat()
    sheets_available = (
        [s["name"] for s in parsed.get("sheets", [])]
        if parsed.get("type") == "excel"
        else []
    )
    created: List[Dict[str, Any]] = []
    for t, extracted, err in results:
        if err is not None:
            continue  # skip failed teams in a multi-team upload
        brief = {
            "id": str(uuid.uuid4()),
            "user_id": current["id"],
            "bundle_id": bundle_id,
            "campaign": campaign or extracted.get("campaign") or file.filename,
            "team": t,
            "source_filename": file.filename,
            "source_type": parsed.get("type"),
            "sheets_available": sheets_available,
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
        created.append(brief)

    if not created:
        raise HTTPException(status_code=500, detail="All team extractions failed")

    # Backward-compatible: single-team request returns the brief directly.
    if len(team_list) == 1 and not bundle_id:
        return created[0]
    return {"bundle_id": bundle_id, "briefs": created}


@api.get("/bundles/{bundle_id}")
async def get_bundle(bundle_id: str, current: dict = Depends(get_current_user)):
    briefs = await db.briefs.find(
        {"bundle_id": bundle_id, "user_id": current["id"]}, {"_id": 0}
    ).to_list(10)
    if not briefs:
        raise HTTPException(status_code=404, detail="Bundle not found")
    return {"bundle_id": bundle_id, "briefs": briefs}


@api.get("/briefs")
async def list_briefs(current: dict = Depends(get_current_user)):
    briefs = await db.briefs.find(
        {"user_id": current["id"]}, {"_id": 0}
    ).sort("created_at", -1).to_list(200)
    return briefs


@api.get("/briefs/{brief_id}")
async def get_brief(brief_id: str, current: dict = Depends(get_current_user)):
    brief = await db.briefs.find_one(
        {"id": brief_id, "user_id": current["id"]}, {"_id": 0}
    )
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found")
    if brief.get("bundle_id"):
        siblings = await db.briefs.find(
            {"bundle_id": brief["bundle_id"], "user_id": current["id"]},
            {"_id": 0, "id": 1, "team": 1, "campaign": 1},
        ).to_list(10)
        brief["siblings"] = siblings
    return brief


@api.patch("/briefs/{brief_id}")
async def update_brief(
    brief_id: str, payload: BriefUpdate, current: dict = Depends(get_current_user)
):
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    update["updated_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.briefs.update_one(
        {"id": brief_id, "user_id": current["id"]}, {"$set": update}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Brief not found")
    brief = await db.briefs.find_one({"id": brief_id}, {"_id": 0})
    return brief


@api.delete("/briefs/{brief_id}")
async def delete_brief(brief_id: str, current: dict = Depends(get_current_user)):
    result = await db.briefs.delete_one({"id": brief_id, "user_id": current["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Brief not found")
    return {"ok": True}


@api.get("/briefs/{brief_id}/export/excel")
async def export_brief_excel(brief_id: str, current: dict = Depends(get_current_user)):
    brief = await db.briefs.find_one(
        {"id": brief_id, "user_id": current["id"]}, {"_id": 0}
    )
    if not brief:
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
    brief = await db.briefs.find_one(
        {"id": brief_id, "user_id": current["id"]}, {"_id": 0}
    )
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found")
    content = export_pdf(brief)
    filename = f"spec-sheet-{brief.get('campaign', 'brief')}.pdf".replace(" ", "_")
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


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
