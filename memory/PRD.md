# Image to HTML Automation Studio - PRD

## Original Problem Statement
Build a full-stack web application called "Image to HTML Automation Studio" that converts UI images into HTML using a multi-step AI pipeline: Image → Structured JSON → HTML → QC Validation using Ollama (LLaVA + Gemma models).

## Architecture
- **Backend**: FastAPI (Python) at port 8001, /api prefix
- **Frontend**: React + Tailwind CSS at port 3000
- **AI Pipeline**: Ollama (LLaVA for vision, Gemma for code generation)
- **Storage**: In-memory (session-based)
- **Authentication**: None (open-access)

## User Personas
- Developers wanting to quickly convert UI mockups to HTML
- Designers wanting to prototype from screenshots
- Teams needing rapid HTML scaffolding from visual references

## Core Requirements
1. Image upload with drag-and-drop
2. AI pipeline: Image → JSON (LLaVA) → HTML (Gemma) → QC (BeautifulSoup)
3. Live HTML preview in iframe
4. Code view with copy functionality
5. Export to ZIP (index.html, styles.css, script.js)
6. Processing history
7. QC validation report
8. Error handling for Ollama connectivity

## What's Been Implemented (Feb 2026)
- Full backend with upload, result, download, history endpoints
- Complete pipeline with Ollama LLaVA and Gemma integration
- QC validation using BeautifulSoup
- ZIP export functionality
- Swiss high-contrast dark UI theme
- Split-pane layout (left: upload/status, right: preview/code)
- Drag-and-drop file upload with preview
- Pipeline status with step indicators
- History panel with toggle
- Tabs for Preview (iframe) and Code view
- Copy-to-clipboard for code
- Graceful error handling for missing Ollama

## Prioritized Backlog
### P0 (Critical)
- None remaining for MVP

### P1 (Important)
- Batch image upload support
- Image resize options before processing

### P2 (Nice to Have)
- Dark mode toggle
- Template selection for output styles
- Side-by-side comparison (original vs generated)
- Version history per image
- Collaborative editing

## Next Tasks
1. Test with actual Ollama instance (LLaVA + Gemma models)
2. Add batch upload support
3. Add more detailed QC checks
4. Add template/style customization options
