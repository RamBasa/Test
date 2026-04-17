"""Conversion Tool API — FastAPI backend.

Endpoints (all under /api):
  GET  /api/                          — health
  POST /api/convert/image-to-html     — image upload -> HTML+CSS
  POST /api/convert/pdf-to-image      — PDF upload -> per-page PNGs
  POST /api/convert/eml-to-image      — EML upload -> rendered PNG
  POST /api/convert/export-zip        — zip HTML+CSS into a downloadable archive

MongoDB is used to log conversion jobs for a "Recent Conversions" feed.
"""
from __future__ import annotations

import io
import json
import logging
import os
import uuid
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Literal, Optional

from fastapi import APIRouter, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from starlette.middleware.cors import CORSMiddleware

from converter.image_to_html import convert_image_to_html
from converter.image_to_emailer import (
    _apply_preset,
    analyze_image_for_emailer,
    convert_image_to_emailer,
)
from converter.pdf_to_image import convert_pdf_to_images
from converter.eml_to_image import convert_eml_to_image

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# ----- Mongo -----
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

# ----- App -----
app = FastAPI(title="ConvertKit API", version="1.0.0")
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("convertkit")


# ----- Models -----
class JobRecord(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    kind: Literal["image-to-html", "pdf-to-image", "eml-to-image", "image-to-emailer"]
    filename: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    meta: dict = Field(default_factory=dict)


class ImageToHtmlResponse(BaseModel):
    id: str
    html: str
    css: str
    components: List[str]
    dominant_colors: List[str]
    blocks_count: int
    preview_b64: str
    framework: str


class PdfPageOut(BaseModel):
    index: int
    width: int
    height: int
    png_b64: str


class PdfToImageResponse(BaseModel):
    id: str
    page_count: int
    pages: List[PdfPageOut]


class EmlToImageResponse(BaseModel):
    id: str
    subject: str
    sender: str
    recipient: str
    date: str
    png_b64: str
    width: int
    height: int
    attachments: List[str]


class ExportZipRequest(BaseModel):
    filename: str = "conversion.zip"
    html: str
    css: Optional[str] = ""


class ImageToEmailerResponse(BaseModel):
    id: str
    html: str
    html_universal: str
    mjml: str
    mjml_compiled_html: str
    mjml_errors: List[str]
    output_format: str
    preset: str
    blocks_count: int
    slots_count: int
    slots: List[dict]
    assigned_images: List[str]
    dominant_colors: List[str]
    components: List[str]
    preview_b64: str
    container_width: int


class RestyleRequest(BaseModel):
    html_universal: str
    preset: str = "universal"


class RestyleResponse(BaseModel):
    html: str
    preset: str


class EmailerSlot(BaseModel):
    id: str
    x_pct: float
    y_pct: float
    w_pct: float
    h_pct: float
    bg_color: str


class EmailerAnalyzeResponse(BaseModel):
    slots: List[EmailerSlot]
    blocks_count: int
    dominant_colors: List[str]
    preview_b64: str
    image_width: int
    image_height: int


# ----- Helpers -----
async def _log_job(record: JobRecord) -> None:
    try:
        await db.conversion_jobs.insert_one(record.model_dump())
    except Exception as e:
        logger.warning("Failed to log job: %s", e)


# ----- Routes -----
@api_router.get("/")
async def root():
    return {"service": "ConvertKit API", "status": "ok"}


@api_router.get("/health")
async def health():
    return {"status": "healthy"}


@api_router.post("/convert/image-to-html", response_model=ImageToHtmlResponse)
async def image_to_html(
    file: UploadFile = File(...),
    framework: str = Form("tailwind"),
    fidelity: int = Form(70),
):
    if framework not in ("tailwind", "vanilla"):
        framework = "tailwind"
    data = await file.read()
    if not data:
        raise HTTPException(400, "Empty file")
    if len(data) > 12 * 1024 * 1024:
        raise HTTPException(413, "File too large (max 12MB)")
    try:
        result = convert_image_to_html(data, framework=framework, fidelity=fidelity)  # type: ignore[arg-type]
    except Exception as e:
        logger.exception("image_to_html failed")
        raise HTTPException(500, f"Conversion failed: {e}") from e

    record = JobRecord(
        kind="image-to-html",
        filename=file.filename or "upload.png",
        meta={
            "framework": framework,
            "blocks": result.blocks_count,
            "components": result.components,
        },
    )
    await _log_job(record)
    return ImageToHtmlResponse(
        id=record.id,
        html=result.html,
        css=result.css,
        components=result.components,
        dominant_colors=result.dominant_colors,
        blocks_count=result.blocks_count,
        preview_b64=result.preview_b64,
        framework=framework,
    )


@api_router.post("/convert/emailer/analyze", response_model=EmailerAnalyzeResponse)
async def emailer_analyze(file: UploadFile = File(...)):
    data = await file.read()
    if not data:
        raise HTTPException(400, "Empty file")
    if len(data) > 12 * 1024 * 1024:
        raise HTTPException(413, "Image too large (max 12MB)")
    try:
        res = analyze_image_for_emailer(data)
    except Exception as e:
        logger.exception("emailer_analyze failed")
        raise HTTPException(500, f"Analysis failed: {e}") from e
    return EmailerAnalyzeResponse(
        slots=[EmailerSlot(**s.__dict__) for s in res.slots],
        blocks_count=res.blocks_count,
        dominant_colors=res.dominant_colors,
        preview_b64=res.preview_b64,
        image_width=res.image_width,
        image_height=res.image_height,
    )


@api_router.post("/convert/image-to-emailer", response_model=ImageToEmailerResponse)
async def image_to_emailer(
    file: UploadFile = File(...),
    container_width: int = Form(600),
    preset: str = Form("universal"),
    output_format: str = Form("html"),
    slot_assignments: str = Form("{}"),
    images: List[UploadFile] = File(default_factory=list),
):
    data = await file.read()
    if not data:
        raise HTTPException(400, "Empty file")
    if len(data) > 12 * 1024 * 1024:
        raise HTTPException(413, "Main image too large (max 12MB)")

    # Parse slot_assignments JSON
    try:
        assignments = json.loads(slot_assignments) if slot_assignments else {}
        if not isinstance(assignments, dict):
            assignments = {}
    except json.JSONDecodeError:
        assignments = {}

    # Collect only the filenames of dependent images (bytes stay on the client
    # which bundles them into the ZIP). We accept them here for validation
    # + so the HTML knows the names to reference.
    image_names: List[str] = []
    total_size = 0
    for up in images:
        chunk = await up.read()
        total_size += len(chunk)
        if total_size > 20 * 1024 * 1024:
            raise HTTPException(413, "Dependent images total > 20MB")
        name = (up.filename or "image.png").split("/")[-1].split("\\")[-1]
        image_names.append(name)

    cw = max(320, min(container_width, 900))
    try:
        result = convert_image_to_emailer(
            data,
            dependent_image_names=image_names,
            container_width=cw,
            slot_assignments=assignments,
            preset=preset,
            output_format=output_format,
        )
    except Exception as e:
        logger.exception("image_to_emailer failed")
        raise HTTPException(500, f"Conversion failed: {e}") from e

    record = JobRecord(
        kind="image-to-emailer",
        filename=file.filename or "upload.png",
        meta={
            "blocks": result.blocks_count,
            "slots": result.slots_count,
            "assigned_images": result.assigned_images,
            "preset": result.preset,
            "output_format": result.output_format,
        },
    )
    await _log_job(record)
    return ImageToEmailerResponse(
        id=record.id,
        html=result.html,
        html_universal=result.html_universal,
        mjml=result.mjml,
        mjml_compiled_html=result.mjml_compiled_html,
        mjml_errors=result.mjml_errors,
        output_format=result.output_format,
        preset=result.preset,
        blocks_count=result.blocks_count,
        slots_count=result.slots_count,
        slots=[s.__dict__ for s in result.slots],
        assigned_images=result.assigned_images,
        dominant_colors=result.dominant_colors,
        components=result.components,
        preview_b64=result.preview_b64,
        container_width=cw,
    )


@api_router.post("/convert/emailer/restyle", response_model=RestyleResponse)
async def emailer_restyle(body: RestyleRequest):
    """Apply a different client preset to an already-generated baseline HTML.

    Stateless — no OCR or layout work. Used for instant preset swaps from the UI.
    """
    preset = body.preset if body.preset in ("universal", "outlook", "gmail", "yahoo") else "universal"
    if not body.html_universal or "<table" not in body.html_universal:
        raise HTTPException(400, "html_universal is required and must contain a <table> baseline.")
    if len(body.html_universal) > 2_000_000:
        raise HTTPException(413, "html_universal too large")
    styled = _apply_preset(body.html_universal, preset)
    return RestyleResponse(html=styled, preset=preset)


@api_router.post("/convert/pdf-to-image", response_model=PdfToImageResponse)
async def pdf_to_image(file: UploadFile = File(...), dpi: int = Form(120)):
    data = await file.read()
    if not data:
        raise HTTPException(400, "Empty file")
    if len(data) > 25 * 1024 * 1024:
        raise HTTPException(413, "File too large (max 25MB)")
    try:
        pages = convert_pdf_to_images(data, dpi=max(72, min(dpi, 200)))
    except Exception as e:
        logger.exception("pdf_to_image failed")
        raise HTTPException(500, f"Conversion failed: {e}") from e

    record = JobRecord(
        kind="pdf-to-image",
        filename=file.filename or "upload.pdf",
        meta={"pages": len(pages), "dpi": dpi},
    )
    await _log_job(record)
    return PdfToImageResponse(
        id=record.id,
        page_count=len(pages),
        pages=[PdfPageOut(**p.__dict__) for p in pages],
    )


@api_router.post("/convert/eml-to-image", response_model=EmlToImageResponse)
async def eml_to_image(file: UploadFile = File(...), width: int = Form(860)):
    data = await file.read()
    if not data:
        raise HTTPException(400, "Empty file")
    if len(data) > 15 * 1024 * 1024:
        raise HTTPException(413, "File too large (max 15MB)")
    try:
        res = await convert_eml_to_image(data, width=max(480, min(width, 1400)))
    except Exception as e:
        logger.exception("eml_to_image failed")
        raise HTTPException(500, f"Conversion failed: {e}") from e

    record = JobRecord(
        kind="eml-to-image",
        filename=file.filename or "message.eml",
        meta={"subject": res.subject, "attachments": res.attachments},
    )
    await _log_job(record)
    return EmlToImageResponse(
        id=record.id,
        subject=res.subject,
        sender=res.sender,
        recipient=res.recipient,
        date=res.date,
        png_b64=res.png_b64,
        width=res.width,
        height=res.height,
        attachments=res.attachments,
    )


@api_router.post("/convert/export-zip")
async def export_zip(body: ExportZipRequest):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        # If vanilla -> include styles.css, else leave pure html
        if body.css:
            zf.writestr("index.html", body.html)
            zf.writestr("styles.css", body.css)
        else:
            zf.writestr("index.html", body.html)
        zf.writestr(
            "README.txt",
            "Generated by ConvertKit\n"
            "Open index.html in a browser to view the reconstruction.\n",
        )
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/zip",
        headers={
            "Content-Disposition": f'attachment; filename="{body.filename}"'
        },
    )


@api_router.get("/jobs/recent")
async def recent_jobs(limit: int = 10):
    limit = max(1, min(limit, 50))
    cursor = db.conversion_jobs.find({}, {"_id": 0}).sort("created_at", -1).limit(limit)
    items = await cursor.to_list(limit)
    return {"items": items}


# Register
app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
