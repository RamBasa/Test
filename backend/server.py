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
    team: str = Form(...),
    campaign: str = Form(""),
    file: UploadFile = File(...),
    current: dict = Depends(get_current_user),
):
    if team not in TEAM_SCHEMAS:
        raise HTTPException(status_code=400, detail="Invalid team")
    content = await file.read()
    try:
        parsed = parse_file(file.filename, content)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    corpus = to_text_corpus(parsed)
    session_id = str(uuid.uuid4())
    try:
        extracted = await extract_spec_sheet(team, corpus, session_id)
    except Exception as e:
        logging.exception("LLM extraction failed")
        msg = str(e)
        if "Budget" in msg or "budget" in msg or "quota" in msg.lower():
            raise HTTPException(
                status_code=402,
                detail="LLM budget exceeded. Please top up your Emergent Universal Key from Profile → Universal Key → Add Balance.",
            )
        raise HTTPException(status_code=500, detail=f"LLM extraction failed: {msg}")

    brief = {
        "id": str(uuid.uuid4()),
        "user_id": current["id"],
        "campaign": campaign or extracted.get("campaign") or file.filename,
        "team": team,
        "source_filename": file.filename,
        "source_type": parsed.get("type"),
        "sheets_available": [s["name"] for s in parsed.get("sheets", [])] if parsed.get("type") == "excel" else [],
        "line_items": extracted.get("line_items", []),
        "validation_errors": extracted.get("validation_errors", []),
        "cost_items": [],
        "fx_rate": 1.08,
        "notes": "",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.briefs.insert_one(brief.copy())
    brief.pop("_id", None)
    return brief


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
