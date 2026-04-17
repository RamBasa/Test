"""FastAPI wrapper exposing the `qc_engine` SDK as HTTP endpoints."""
from __future__ import annotations

import io
import json
import logging
import os
import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import (
    Image as RLImage,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from reportlab.lib import colors as rl_colors
from starlette.middleware.cors import CORSMiddleware

from qc_engine import QCEngine
from qc_engine.models import ComparisonType, QCReport
from qc_engine.storage import ReportStore

# -------------------- config --------------------
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

UPLOAD_DIR = ROOT_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

mongo_url = os.environ["MONGO_URL"]
mongo_client = AsyncIOMotorClient(mongo_url)
db = mongo_client[os.environ["DB_NAME"]]

engine = QCEngine(output_dir=UPLOAD_DIR)
store = ReportStore(db)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

# -------------------- app --------------------
app = FastAPI(title="QC Validation API", version="0.1.0")
api_router = APIRouter(prefix="/api")


# -------------------- helpers --------------------
def _save_upload(file: UploadFile, suffix_fallback: str = "") -> Path:
    safe_name = f"{uuid.uuid4().hex}_{file.filename or 'upload'}{suffix_fallback}"
    dest = UPLOAD_DIR / safe_name
    with dest.open("wb") as f:
        shutil.copyfileobj(file.file, f)
    return dest


def _public_url(path: Path) -> str:
    return f"/api/uploads/{path.name}"


async def _persist_and_return(report: QCReport, reference_path: Optional[Path], candidate_path: Optional[Path]):
    if reference_path:
        report.reference_url = _public_url(reference_path)
    if candidate_path:
        report.candidate_url = _public_url(candidate_path)
    await store.save(report)
    return JSONResponse(content=json.loads(report.model_dump_json()))


# -------------------- routes --------------------
@api_router.get("/")
async def root():
    return {
        "service": "QC Validation Tool",
        "status": "ok",
        "vlm_available": getattr(engine.vlm, "available", False),
    }


@api_router.get("/qc/health")
async def health():
    return {
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "vlm_enabled": os.environ.get("QC_ENABLE_VLM", "0") == "1",
    }


@api_router.post("/qc/image")
async def qc_image(
    reference: UploadFile = File(...),
    candidate: UploadFile = File(...),
):
    ref = _save_upload(reference)
    cand = _save_upload(candidate)
    try:
        report = engine.run_image(ref, cand)
    except Exception as exc:
        logger.exception("image compare failed")
        raise HTTPException(status_code=400, detail=f"Image compare failed: {exc}")
    return await _persist_and_return(report, ref, cand)


@api_router.post("/qc/html")
async def qc_html(
    reference: UploadFile = File(...),
    candidate: UploadFile = File(...),
    mode: str = Form("html"),
):
    ref = _save_upload(reference)
    cand = _save_upload(candidate)
    try:
        report = engine.run_html(ref, cand, mode=mode)
    except Exception as exc:
        logger.exception("html compare failed")
        raise HTTPException(status_code=400, detail=f"HTML compare failed: {exc}")
    return await _persist_and_return(report, ref, cand)


@api_router.post("/qc/gif")
async def qc_gif(
    reference: UploadFile = File(...),
    candidate: UploadFile = File(...),
):
    ref = _save_upload(reference)
    cand = _save_upload(candidate)
    try:
        report = engine.run_gif(ref, cand)
    except Exception as exc:
        logger.exception("gif compare failed")
        raise HTTPException(status_code=400, detail=f"GIF compare failed: {exc}")
    return await _persist_and_return(report, ref, cand)


@api_router.post("/qc/brand")
async def qc_brand(
    image: UploadFile = File(...),
    approved_hex: Optional[str] = Form(None),
):
    ref = _save_upload(image)
    palette = [c.strip() for c in approved_hex.split(",")] if approved_hex else None
    try:
        report = engine.run_brand(ref, approved_hex=palette)
    except Exception as exc:
        logger.exception("brand validate failed")
        raise HTTPException(status_code=400, detail=f"Brand validation failed: {exc}")
    return await _persist_and_return(report, ref, None)


class ResponsivePreviewRequest(BaseModel):
    url: str


@api_router.post("/qc/responsive")
async def qc_responsive(body: ResponsivePreviewRequest):
    """Returns the configured viewports for the frontend to render iframes."""
    return {
        "url": body.url,
        "viewports": [
            {"label": "Mobile", "width": 375, "height": 667, "icon": "device-mobile"},
            {"label": "Tablet", "width": 768, "height": 1024, "icon": "device-tablet"},
            {"label": "Laptop", "width": 1280, "height": 800, "icon": "laptop"},
            {"label": "Desktop", "width": 1920, "height": 1080, "icon": "monitor"},
        ],
    }


@api_router.get("/qc/reports")
async def list_reports(limit: int = 100):
    docs = await store.list(limit=limit)
    # convert created_at to iso string so FE gets a consistent type
    for d in docs:
        if isinstance(d.get("created_at"), datetime):
            d["created_at"] = d["created_at"].isoformat()
    return {"reports": docs, "total": len(docs)}


@api_router.get("/qc/reports/{report_id}")
async def get_report(report_id: str):
    doc = await store.get(report_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Report not found")
    if isinstance(doc.get("created_at"), datetime):
        doc["created_at"] = doc["created_at"].isoformat()
    return doc


@api_router.delete("/qc/reports/{report_id}")
async def delete_report(report_id: str):
    res = await store.collection.delete_one({"id": report_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Report not found")
    return {"deleted": True}


@api_router.get("/qc/reports/{report_id}/export.json")
async def export_report_json(report_id: str):
    doc = await store.get(report_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Report not found")
    if isinstance(doc.get("created_at"), datetime):
        doc["created_at"] = doc["created_at"].isoformat()
    return JSONResponse(
        content=doc,
        headers={"Content-Disposition": f"attachment; filename=report_{report_id}.json"},
    )


@api_router.get("/qc/reports/{report_id}/export.pdf")
async def export_report_pdf(report_id: str):
    doc = await store.get(report_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Report not found")

    buf = io.BytesIO()
    doc_pdf = SimpleDocTemplate(buf, pagesize=LETTER, title=f"QC Report {report_id}")
    styles = getSampleStyleSheet()
    story = []

    title_color = rl_colors.HexColor("#007AFF")
    pass_color = rl_colors.HexColor("#34C759")
    fail_color = rl_colors.HexColor("#FF3B30")

    story.append(Paragraph(f"<b>QC Validation Report</b>", styles["Title"]))
    story.append(Paragraph(f"<font color='#666'>Report ID: {report_id}</font>", styles["Normal"]))
    story.append(Spacer(1, 12))
    verdict_hex = "#34C759" if doc["passed"] else "#FF3B30"
    story.append(
        Paragraph(
            f"<font color='{verdict_hex}'><b>{'PASSED' if doc['passed'] else 'FAILED'}</b></font> "
            f"— score {doc['score']:.1f}/100",
            styles["Heading2"],
        )
    )
    story.append(Paragraph(f"<b>Type:</b> {doc['comparison_type']}", styles["Normal"]))
    story.append(Paragraph(f"<b>Created:</b> {doc['created_at']}", styles["Normal"]))
    story.append(Paragraph(f"<b>Summary:</b> {doc['summary']}", styles["Normal"]))
    story.append(Spacer(1, 12))
    story.append(Paragraph("<b>Narrative</b>", styles["Heading3"]))
    for line in doc["narrative"].splitlines():
        story.append(Paragraph(line.replace("<", "&lt;").replace(">", "&gt;"), styles["Normal"]))
    story.append(Spacer(1, 12))

    if doc.get("issues"):
        story.append(Paragraph("<b>Issues</b>", styles["Heading3"]))
        data = [["Severity", "Code", "Title"]]
        for i in doc["issues"][:60]:
            data.append([i["severity"], i["code"], i["title"]])
        tbl = Table(data, colWidths=[80, 120, 280])
        tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), rl_colors.HexColor("#141414")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), rl_colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 9),
                    ("GRID", (0, 0), (-1, -1), 0.25, rl_colors.grey),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ]
            )
        )
        story.append(tbl)

    doc_pdf.build(story)
    pdf_bytes = buf.getvalue()
    buf.close()

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=report_{report_id}.pdf"},
    )


app.include_router(api_router)

# Uploads must live under /api so ingress routes them to backend port 8001.
app.mount("/api/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    mongo_client.close()
