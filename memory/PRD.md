# ConvertKit - Product Requirements Document

## Problem Statement
Build a web-based conversion tool for Image → HTML, PDF → Image, EML → Image with drag-drop upload, live preview, code panel, and export (HTML / ZIP / PNGs). Fully LOCAL processing — no paid LLM APIs.

## Architecture
- **Frontend**: React (CRA + CRACO), Tailwind, React Router, react-dropzone, iconoir-react, sonner toasts, Swiss Brutalist design (Chivo, IBM Plex Sans, JetBrains Mono, #002FA7 accent).
- **Backend**: FastAPI + Motor (Mongo) for job logging. Conversions:
  - Image→HTML: OpenCV + pytesseract OCR + heuristic block classification → Tailwind or Vanilla CSS output.
  - PDF→Image: pdf2image + poppler-utils.
  - EML→Image: Python email parser + Playwright Chromium full-page screenshot.

## Endpoints (all /api)
- GET  /api/ · /api/health
- POST /api/convert/image-to-html (multipart: file, framework, fidelity)
- POST /api/convert/pdf-to-image  (multipart: file, dpi)
- POST /api/convert/eml-to-image  (multipart: file, width)
- POST /api/convert/export-zip    (json: html, css, filename)
- GET  /api/jobs/recent

## Status
- 2026-02-10: MVP complete. All three converters working end-to-end. UI has three tabs with dropzone, preview, code, export buttons.
- 2026-02-10: Added **Image → Emailer** (4th tab). Email-safe HTML output (`<table>` only, no `<div>`, `<style>` block + inline styles). Supports multi-file dependent images that get bundled with `index.html` into a ZIP in the same folder. Backend endpoint `/api/convert/image-to-emailer` with Y-ordered slot assignment. 24/24 backend tests pass.
- 2026-02-10: Emailer v2 — (a) **Named slot assignment** via drag-and-drop overlay (`/api/convert/emailer/analyze` returns slot IDs + pct coords; frontend SlotMappingCanvas lets users drag image chips onto rectangles). (b) **Client presets**: universal / outlook (MSO conditionals) / gmail (strips `<style>`) / yahoo (`border-collapse:separate`). (c) **MJML export** alongside HTML. 23/23 backend tests pass.
- 2026-02-10: Emailer v3 — (a) **Live preset-swap** `/api/convert/emailer/restyle` (stateless, reuses baseline `html_universal`). (b) **AUTO-LABEL** button — filename heuristics map `hero|banner|cover|top|masthead` to largest slot, `logo|brand|mark|icon` to smallest, `footer|bottom|signoff` to last, `feature-N|product-N|…` to middle Y-order. Never overwrites explicit choices. (c) **Keyboard-accessible** slot assignment: click-to-arm chips, Tab/Enter/Space on slot targets, Esc to cancel, aria-live announcements. 22/22 backend tests pass.
- 2026-02-10: Emailer v4 — (a) **Server-side MJML compilation** via local Node CLI (`/app/backend/mjml_tools`); response includes `mjml_compiled_html` + `mjml_errors`; ZIP now ships `template.mjml` + `compiled.html` + `index.html` + images. (b) **Slot-to-slot drag** — filled slots are draggable; drop onto another slot swaps (or moves if target empty). (c) **Undo/Redo** — 50-snapshot history, UNDO/REDO buttons + Ctrl/Cmd-Z, Ctrl/Cmd-Shift-Z, Ctrl/Cmd-Y. 16/16 backend tests pass.

## Backlog
- P1: Recent-conversions drawer (endpoint already exists)
- P1: Image→HTML semantic element detection (buttons, cards) via contour analysis
- P2: PDF → extract text layer alongside raster (double output)
- P2: Light vision-transformer captioning (BLIP) as optional boost for Image→HTML
- P2: API key / auth for rate-limited public deploy
