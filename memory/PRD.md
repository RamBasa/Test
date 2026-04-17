# QC Validation Tool — Product Requirements Document

## Original Problem Statement
Offline validation tool to compare/verify creative assets across formats. Image / HTML / EML / GIF / responsive / brand. Pluggable local Qwen-VL + rule engine. Report generation. FastAPI + React + MongoDB.

## User Choices
- Hybrid: OpenCV + rule-based + pluggable local VLM
- VLM tiers: Qwen2-VL-2B-Instruct / Moondream2 / SmolVLM-256M (pick via env)
- Playwright + Chromium for HTML visual rendering
- Font detection via VLM prompt
- Batch: CSV + aggregated PDF
- No auth

## Architecture
```
React Dashboard (dark Control-Room theme)
   ↓ axios
FastAPI `/api/qc/*` (server.py)
   ↓ imports
qc_engine/  (SDK-style package)
   ├── image_diff.py        OpenCV + SSIM + pHash
   ├── html_diff.py         BeautifulSoup + difflib (EML-aware)
   ├── html_render.py       Playwright async → PNG
   ├── gif_diff.py          Pillow + SSIM per frame
   ├── brand_validator.py   cv2.kmeans palette extraction
   ├── font_detector.py     VLM-powered typeface identification
   ├── report_generator.py  rule-based verdict + narrative
   ├── vision_model.py      Qwen2-VL / Moondream / SmolVLM adapters
   └── storage.py           Motor async MongoDB (ReportStore + BatchStore)
```

## Implemented

### v0.1 (2026-04-17)
- Core endpoints under `/api/qc/`: `image`, `html`, `gif`, `brand`, `responsive`, `reports` CRUD, `reports/{id}/export.{json,pdf}`, `health`, `/api/uploads/*` static.
- Dashboard UI, Image Diff (split/slider/overlay/heatmap), HTML/EML Compare, GIF Compare, Responsive Preview, Brand Check, Reports table, Report Detail.
- Qwen2-VL adapter (lazy, opt-in).
- 23/23 backend tests passing.

### v0.2 — P1 features (2026-04-17)
- **Playwright-based HTML visual rendering** — `html_render.py` renders reference/candidate HTMLs via headless Chromium; server then diffs them with OpenCV + SSIM and paints magenta bounding boxes. Surfaced as `reference_render_url / candidate_render_url / visual_similarity_ssim / visual_pixel_diff_ratio / visual_overlay_url` in the HtmlDiffResult payload, and renders as a 3-pane `RenderPane` in ReportDetail.
- **Batch validation** — `/api/qc/batch` accepts multiple reference/candidate UploadFile lists plus a type + labels. Persists a BatchRun + linked reports. Endpoints: list, get (with embedded reports), `export.csv`, `export.pdf` (aggregated). New `/batch` UI page with dynamic pair rows.
- **Font detection** — `/api/qc/font` uses the loaded VLM to return structured `samples: [{family, weight, usage}]` parsed from the model's response. New `/font` UI page. Graceful "VLM disabled" fallback.
- **Pluggable VLM** — three adapters (Qwen2-VL, Moondream2, SmolVLM) switchable via `QC_VLM_MODEL=qwen|moondream|smolvlm`. Health endpoint reports `vlm_enabled` + `vlm_model`.
- 26/26 new P1 tests passing (49 total green).

## Environment flags (`backend/.env`)
- `QC_ENABLE_VLM=1` — turn on VLM-powered narratives (default 0 in cloud env due to 60s ingress timeout; 30–60s per image on CPU)
- `QC_VLM_MODEL=qwen|moondream|smolvlm` — choose tier
- `PLAYWRIGHT_BROWSERS_PATH=/pw-browsers` — where Chromium is cached

## Backlog
### P1 (remaining)
- [ ] Streaming / async processing for VLM calls (websockets or SSE)
- [ ] Selectable viewport presets for HTML render
### P2
- [ ] Webhook on report completion
- [ ] Report search / filter
- [ ] User annotations on diff regions
- [ ] Side-by-side historical trends per label
- [ ] GitHub Action wrapper around the `qc_engine` SDK

## Next Actions
- Enable VLM locally for font detection narrative: set `QC_ENABLE_VLM=1` + restart backend (first call downloads the chosen model; ~500MB for SmolVLM, ~1.8GB for Moondream, ~4.5GB for Qwen2-VL-2B).
- Ship as a drop-in CI check: import `qc_engine.QCEngine` from any project — no FastAPI needed.
