from fastapi import FastAPI, APIRouter, UploadFile, File, BackgroundTasks
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import base64
import io
import json
import zipfile
import asyncio
from pathlib import Path
from datetime import datetime, timezone
from typing import Optional
from bs4 import BeautifulSoup
from PIL import Image
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Ollama config
OLLAMA_URL = os.environ.get('OLLAMA_URL', 'http://localhost:11434')

app = FastAPI()
api_router = APIRouter(prefix="/api")

# In-memory job storage
jobs = {}

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


def resize_image(image_bytes: bytes, max_size: int = 1024) -> bytes:
    """Resize image to max dimension while preserving aspect ratio."""
    img = Image.open(io.BytesIO(image_bytes))
    if img.mode == 'RGBA':
        img = img.convert('RGB')
    w, h = img.size
    if max(w, h) > max_size:
        ratio = max_size / max(w, h)
        new_size = (int(w * ratio), int(h * ratio))
        img = img.resize(new_size, Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format='JPEG', quality=85)
    return buf.getvalue()


async def call_ollama_llava(image_base64: str) -> str:
    """Send image to LLaVA model via Ollama and get structured JSON."""
    prompt = (
        "Analyze this UI image and return structured JSON with:\n"
        "- layout (header, sections, footer)\n"
        "- components (buttons, text, images)\n"
        "- text content\n"
        "- approximate styles (colors, spacing)\n"
        "Return only valid JSON, no extra text or markdown."
    )
    payload = {
        "model": "llava:latest",
        "prompt": prompt,
        "images": [image_base64],
        "stream": False
    }
    async with httpx.AsyncClient(timeout=120.0) as client_http:
        resp = await client_http.post(f"{OLLAMA_URL}/api/generate", json=payload)
        resp.raise_for_status()
        data = resp.json()
        return data.get("response", "")


async def call_ollama_gemma(json_structure: str) -> str:
    """Send JSON to Gemma model via Ollama and get HTML."""
    prompt = (
        "Generate clean, complete HTML with inline Tailwind CSS using this JSON structure.\n"
        "Ensure semantic structure, responsiveness, and proper spacing.\n"
        "Return ONLY the complete HTML document starting with <!DOCTYPE html>.\n"
        "Do not include any markdown formatting or code blocks.\n\n"
        f"JSON Structure:\n{json_structure}"
    )
    payload = {
        "model": "gemma:latest",
        "prompt": prompt,
        "stream": False
    }
    async with httpx.AsyncClient(timeout=120.0) as client_http:
        resp = await client_http.post(f"{OLLAMA_URL}/api/generate", json=payload)
        resp.raise_for_status()
        data = resp.json()
        return data.get("response", "")


def validate_html(html_content: str) -> dict:
    """QC validation of generated HTML using BeautifulSoup."""
    issues = []
    valid = True

    if not html_content or not html_content.strip():
        return {"valid": False, "issues": ["HTML content is empty"]}

    soup = BeautifulSoup(html_content, 'html.parser')

    # Check for html tag
    if not soup.find('html'):
        issues.append("Missing <html> tag")
        valid = False

    # Check for head tag
    if not soup.find('head'):
        issues.append("Missing <head> tag")
        valid = False

    # Check for body tag
    if not soup.find('body'):
        issues.append("Missing <body> tag")
        valid = False

    # Check for non-empty content
    body = soup.find('body')
    if body and not body.get_text(strip=True):
        issues.append("Body content is empty")
        valid = False

    # Check for broken tags (basic check)
    text = html_content
    open_count = text.count('<') - text.count('</')
    if open_count < 0:
        issues.append("Potential broken/mismatched tags detected")
        valid = False

    # Check for title
    if not soup.find('title'):
        issues.append("Missing <title> tag (minor)")

    # Check for meta viewport (responsiveness)
    meta_viewport = soup.find('meta', attrs={'name': 'viewport'})
    if not meta_viewport:
        issues.append("Missing viewport meta tag (minor)")

    if not issues:
        issues.append("All checks passed")

    return {"valid": valid, "issues": issues, "element_count": len(soup.find_all())}


def extract_css_js(html_content: str) -> tuple:
    """Extract inline CSS and JS from HTML for separate files."""
    soup = BeautifulSoup(html_content, 'html.parser')
    css_parts = []
    js_parts = []

    for style in soup.find_all('style'):
        css_parts.append(style.string or '')
        style.decompose()

    for script in soup.find_all('script'):
        if script.string:
            js_parts.append(script.string)
        script.decompose()

    # Add link to external CSS if we extracted any
    if css_parts:
        head = soup.find('head')
        if head:
            link = soup.new_tag('link', rel='stylesheet', href='styles.css')
            head.append(link)

    # Add script tag if we extracted any JS
    if js_parts:
        body = soup.find('body')
        if body:
            script = soup.new_tag('script', src='script.js')
            body.append(script)

    return str(soup), '\n'.join(css_parts), '\n'.join(js_parts)


async def run_pipeline(job_id: str):
    """Execute the full pipeline: Image → JSON → HTML → QC."""
    job = jobs.get(job_id)
    if not job:
        return

    try:
        # Step 1: Image → JSON via LLaVA
        job['status'] = 'analyzing'
        job['pipeline_step'] = 'Analyzing image with LLaVA...'
        logger.info(f"Job {job_id}: Starting LLaVA analysis")

        raw_json_response = await call_ollama_llava(job['image_base64'])

        # Try to parse JSON from the response
        try:
            # Try to extract JSON from the response
            json_str = raw_json_response.strip()
            if '```json' in json_str:
                json_str = json_str.split('```json')[1].split('```')[0].strip()
            elif '```' in json_str:
                json_str = json_str.split('```')[1].split('```')[0].strip()
            structured_json = json.loads(json_str)
        except (json.JSONDecodeError, IndexError):
            # If JSON parsing fails, wrap the raw response
            structured_json = {"raw_analysis": raw_json_response, "parse_note": "Could not parse structured JSON from model response"}

        job['structured_json'] = structured_json
        logger.info(f"Job {job_id}: LLaVA analysis complete")

        # Step 2: JSON → HTML via Gemma
        job['status'] = 'generating'
        job['pipeline_step'] = 'Generating HTML with Gemma...'

        html_output = await call_ollama_gemma(json.dumps(structured_json, indent=2))

        # Clean up HTML output
        html_clean = html_output.strip()
        if '```html' in html_clean:
            html_clean = html_clean.split('```html')[1].split('```')[0].strip()
        elif '```' in html_clean:
            parts = html_clean.split('```')
            if len(parts) >= 3:
                html_clean = parts[1].strip()

        job['html_output'] = html_clean
        logger.info(f"Job {job_id}: HTML generation complete")

        # Step 3: QC Validation
        job['status'] = 'validating'
        job['pipeline_step'] = 'Running QC validation...'

        qc_report = validate_html(html_clean)
        job['qc_report'] = qc_report
        logger.info(f"Job {job_id}: QC validation complete - valid={qc_report['valid']}")

        job['status'] = 'complete'
        job['pipeline_step'] = 'Pipeline complete'
        job['completed_at'] = datetime.now(timezone.utc).isoformat()

    except httpx.ConnectError as e:
        logger.error(f"Job {job_id}: Ollama connection failed - {str(e)}")
        job['status'] = 'error'
        job['error'] = f"Cannot connect to Ollama at {OLLAMA_URL}. Make sure Ollama is running with LLaVA and Gemma models."
        job['pipeline_step'] = 'Error: Ollama not reachable'
    except httpx.TimeoutException as e:
        logger.error(f"Job {job_id}: Ollama timeout - {str(e)}")
        job['status'] = 'error'
        job['error'] = "Ollama request timed out. The model may be loading or the image may be too complex."
        job['pipeline_step'] = 'Error: Request timeout'
    except Exception as e:
        logger.error(f"Job {job_id}: Pipeline error - {str(e)}")
        job['status'] = 'error'
        job['error'] = str(e)
        job['pipeline_step'] = f'Error: {str(e)}'


@api_router.get("/")
async def root():
    return {"message": "Image to HTML Automation Studio API"}


@api_router.post("/upload")
async def upload_image(background_tasks: BackgroundTasks, file: UploadFile = File(None)):
    """Upload an image and start the conversion pipeline."""
    if file is None:
        return {"error": "No file provided. Please upload an image."}

    # Validate file type
    allowed_types = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp', 'image/bmp']
    if file.content_type not in allowed_types:
        return {"error": f"Unsupported file type: {file.content_type}. Use PNG, JPEG, GIF, or WebP."}

    image_bytes = await file.read()
    if len(image_bytes) > 10 * 1024 * 1024:  # 10MB limit
        return {"error": "Image too large. Maximum size is 10MB."}

    # Resize image
    resized_bytes = resize_image(image_bytes)
    image_base64 = base64.b64encode(resized_bytes).decode('utf-8')

    # Create job
    job_id = str(uuid.uuid4())
    jobs[job_id] = {
        'id': job_id,
        'status': 'queued',
        'pipeline_step': 'Queued for processing...',
        'filename': file.filename,
        'image_base64': image_base64,
        'image_preview': f"data:image/jpeg;base64,{image_base64}",
        'structured_json': None,
        'html_output': None,
        'qc_report': None,
        'error': None,
        'created_at': datetime.now(timezone.utc).isoformat(),
        'completed_at': None
    }

    # Start pipeline in background
    background_tasks.add_task(run_pipeline, job_id)

    return {
        "job_id": job_id,
        "status": "queued",
        "message": "Image uploaded. Pipeline started."
    }


@api_router.get("/result/{job_id}")
async def get_result(job_id: str):
    """Get the current status and results of a job."""
    job = jobs.get(job_id)
    if not job:
        return {"error": "Job not found"}

    return {
        "id": job['id'],
        "status": job['status'],
        "pipeline_step": job['pipeline_step'],
        "filename": job['filename'],
        "image_preview": job['image_preview'],
        "structured_json": job['structured_json'],
        "html_output": job['html_output'],
        "qc_report": job['qc_report'],
        "error": job['error'],
        "created_at": job['created_at'],
        "completed_at": job['completed_at']
    }


@api_router.get("/download/{job_id}")
async def download_zip(job_id: str):
    """Download the generated project as a ZIP file."""
    job = jobs.get(job_id)
    if not job:
        return {"error": "Job not found"}
    if job['status'] != 'complete' or not job['html_output']:
        return {"error": "Job not complete yet or no HTML generated"}

    html_content = job['html_output']
    clean_html, css_content, js_content = extract_css_js(html_content)

    # Create ZIP in memory
    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zf:
        zf.writestr('index.html', clean_html if clean_html.strip() else html_content)
        if css_content.strip():
            zf.writestr('styles.css', css_content)
        if js_content.strip():
            zf.writestr('script.js', js_content)

    zip_buffer.seek(0)
    filename = f"html-studio-{job_id[:8]}.zip"

    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@api_router.get("/history")
async def get_history():
    """Get list of all processed jobs."""
    history = []
    for job in sorted(jobs.values(), key=lambda x: x['created_at'], reverse=True):
        history.append({
            "id": job['id'],
            "status": job['status'],
            "filename": job['filename'],
            "pipeline_step": job['pipeline_step'],
            "created_at": job['created_at'],
            "completed_at": job['completed_at'],
            "has_html": job['html_output'] is not None,
            "qc_valid": job['qc_report']['valid'] if job['qc_report'] else None
        })
    return history


# Include router and middleware
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
