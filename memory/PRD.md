# QC Validation Tool — Product Requirements Document

## Original Problem Statement
Build a validation tool to compare and verify creative assets across formats and ensure quality, consistency, and compliance. Features: Image vs Image, HTML vs HTML / EML vs EML, GIF / Motion, Brand validation (colors, fonts, layout), Multi-device responsive testing. Validation types: pixel diff, text/content diff, layout validation, animation frame comparison, responsive validation. Architecture: Frontend Dashboard → Backend QC Engine → Vision Model (Qwen-VL) → Rule Engine → LLM → QC Report. Everything offline, local-first. Pluggable vision + LLM. PyTorch/transformers. API folder separable for future reuse.

## User Choices (2026-04-17)
- Hybrid: OpenCV + rule-based engine, with optional local Qwen-VL adapter
- Vision model: Qwen2-VL (lazy-loaded, opt-in via `QC_ENABLE_VLM=1`)
- Priority: all 5 features (Image / HTML / GIF / Responsive / Brand)
- API packaging: SDK-style Python package inside `/app/backend/qc_engine/`
- No authentication

## Personas
- **QA Engineer** — runs bulk comparisons, exports PDF/JSON reports
- **Designer / Marketer** — uploads reference vs candidate assets for brand and layout validation
- **Email Developer** — diffs EML files across sends

## Architecture
```
React Dashboard (dark Control-Room theme)
   ↓ axios
FastAPI `/api/qc/*` (server.py)
   ↓ imports
qc_engine/  (SDK-style package)
   ├── image_diff.py       OpenCV + SSIM + pHash
   ├── html_diff.py        BeautifulSoup + difflib (EML-aware)
   ├── gif_diff.py         Pillow + SSIM per frame
   ├── brand_validator.py  cv2.kmeans palette extraction
   ├── report_generator.py rule-based verdict + narrative
   ├── vision_model.py     Qwen2-VL adapter (opt-in)
   └── storage.py          Motor async MongoDB
```

## Implemented (2026-04-17)
- **Backend endpoints** (all under `/api/qc/`):
  - `POST /image`, `POST /html`, `POST /gif`, `POST /brand`, `POST /responsive`
  - `GET /reports`, `GET /reports/{id}`, `DELETE /reports/{id}`
  - `GET /reports/{id}/export.json`, `GET /reports/{id}/export.pdf` (reportlab)
  - `GET /health`, static mount at `/api/uploads/*`
- **qc_engine SDK** — offline, pure-Python, copy-pasteable
- **Qwen2-VL adapter** — lazy load, opt-in via env flag, no runtime cost when off
- **PDF export** via reportlab with status color + issues table
- **Frontend** dark SaaS dashboard (IBM Plex / Inter / JetBrains Mono):
  - Dashboard (hero, metrics, tools, recent reports)
  - Image Diff (split, slider, overlay, heatmap modes)
  - HTML / EML Compare (tab switcher)
  - GIF Compare (per-frame similarity bars)
  - Responsive Preview (4 viewports iframes)
  - Brand Check (palette builder + validation)
  - Reports table (list, open, delete)
  - Report Detail (metrics, diff viewer, narrative, issues, JSON/PDF export)
- **Test suite** (`/app/backend/tests/test_qc_api.py`) — 23/23 passing

## Backlog
### P1
- [ ] Playwright/WebDriver headless rendering of HTML → image so HTML comparison produces visual diff too
- [ ] Batch upload (multi-pair queue) + CSV export of verdicts
- [ ] Font detection via OCR (tesseract) or Qwen-VL
### P2
- [ ] Webhook on report completion
- [ ] Report search / filter by type / verdict / score
- [ ] User annotations on diff regions
- [ ] Side-by-side historical diff (trend over commits)

## Next Actions
- Optional: enable Qwen2-VL locally — `pip install torch transformers accelerate qwen-vl-utils && QC_ENABLE_VLM=1`
- Deploy to Emergent preview — backend & frontend are fully stateless + Mongo-backed
