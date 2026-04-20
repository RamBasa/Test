# QC Validation Tool — Product Requirements Document

## Original Problem Statement
Offline validation tool to compare/verify creative assets across formats. Image/HTML/EML/GIF/responsive/brand. Pluggable local Qwen-VL + rule engine. FastAPI + React + MongoDB.

## User Choices
- Hybrid: OpenCV + rule-based + pluggable local VLM (Qwen2-VL / Moondream / SmolVLM)
- Playwright + Chromium for HTML + responsive rendering
- Font detection via VLM prompt
- Batch: CSV + aggregated PDF
- Responsive QC: file/ZIP upload + URL fallback + 6 devices + light/dark theme
- No auth

## Architecture
```
React Dashboard (dark Control-Room theme)
   ↓ axios
FastAPI `/api/qc/*` (server.py)
   ↓ imports
qc_engine/  (SDK-style package)
   ├── image_diff.py         OpenCV + SSIM + pHash
   ├── html_diff.py          BeautifulSoup + difflib (EML-aware)
   ├── html_render.py        Playwright async HTML → PNG
   ├── gif_diff.py           Pillow + SSIM per frame
   ├── brand_validator.py    cv2.kmeans palette extraction
   ├── font_detector.py      VLM-powered typeface ID
   ├── responsive_qc.py      ZIP/HTML/URL → 6 devices × theme → QC rules
   ├── report_generator.py   rule-based verdict + narrative
   ├── vision_model.py       Qwen2-VL / Moondream / SmolVLM adapters
   └── storage.py            Motor async MongoDB (ReportStore + BatchStore)
```

## Implemented

### v0.1 — MVP
Core endpoints (image, html, gif, brand, responsive URL iframe, reports CRUD, pdf/json export), Dashboard, Image/HTML/GIF/Responsive/Brand UI. 23/23 green.

### v0.2 — P1 features
Playwright HTML visual diff, Batch validation (CSV + aggregated PDF), Font detection (VLM), three VLM adapters. 49/49 green.

### v0.3 — Responsive QC + Animated Banners stub (2026-04-20)
- **`/api/qc/responsive-qc`** — multipart endpoint. Accepts `file` (html/htm/eml/zip) OR `url`, plus `theme` (light|dark) and `variant` (emailer|html). ZIPs are extracted to a temp dir and `index.html` auto-discovered; relative CSS/image paths work. Renders on 6 device viewports — iPhone 13 / 14 / 15 Plus / 16, Samsung Galaxy S21, Desktop — using Playwright with `color_scheme=` to drive `prefers-color-scheme`. A JS evaluator inside the page collects overflow, broken images, <10px text, and clipped elements. Returns a QCReport with per-device screenshots + issues + pass/fail.
- **Frontend** — renamed old Responsive tab to "Responsive — Emailer" (upload only) and added "Responsive — HTML" (upload + URL fallback). Shared `ResponsiveQC` component with `variant`, `allowUrl`. New "QC Animated Banners" placeholder tab. Report detail renders a 6-card `ResponsiveGrid` with per-device screenshots, stats, and issue lists.
- 15 new backend tests; **64/64 total green**.

## Environment flags (`backend/.env`)
- `QC_ENABLE_VLM=1` — opt-in VLM narratives (default off in cloud; 30–60 s/image)
- `QC_VLM_MODEL=qwen|moondream|smolvlm` — pick tier
- `PLAYWRIGHT_BROWSERS_PATH=/pw-browsers` — Chromium cache location

## Backlog
### P1 remaining
- [ ] Streaming / SSE for async VLM calls
- [ ] Configurable viewport presets & custom device additions via UI
- [ ] QC rules knobs: font-size threshold, overflow tolerance, critical broken-image toggle

### P2
- [ ] Webhook on report completion
- [ ] Report search / filter
- [ ] User annotations on diff regions
- [ ] Historical trend-lines per batch label
- [ ] GitHub Action wrapper around the `qc_engine` SDK

### QC Animated Banners — awaiting spec
- Expecting ruleset: IAB sizes, file-size caps, max animation duration, loop count, frame-rate ceiling, polite/heavy split, clicktag presence, GWD / Studio detection

## Next Actions
- Await Animated Banners spec from user to implement the new tab
- P1 hardening — custom device presets + rule thresholds as a settings panel
