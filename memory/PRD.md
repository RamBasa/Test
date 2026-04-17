# Briefing Architect — PRD

## Original Problem Statement
Automate Spec Sheet creation from multiple input formats (Excel / PDF / PPT / DOCX).
Extract only the relevant fields from messy media plans, support multi-sheet inputs,
combine split cells into single fields, and generate spec sheets for three production
teams: Digital Production, Print Production, Video / Moving Image. Include an editable
cost sheet with EUR → USD conversion at a manually-entered rate. Allow inline edits
and export to Excel & PDF.

## User Choices
- LLM: GPT-5.2 via Emergent Universal Key (local LLM not available in container)
- Auth: JWT-based custom authentication (email + password)
- FX rate: Manual editable in UI
- Spec templates: Default per-team templates (curated in `llm_extractor.py`)
- Export formats: Excel (.xlsx) + PDF

## Architecture
- **Backend**: FastAPI + MongoDB + emergentintegrations (GPT-5.2)
  - Parsers: openpyxl (xlsx), python-docx (docx), pypdf (pdf), python-pptx (pptx)
  - Exporters: openpyxl (xlsx), reportlab (pdf)
  - Auth: bcrypt + pyjwt (Bearer token)
- **Frontend**: React 19 + react-router-dom 7 + Shadcn UI + Tailwind + sonner
  - 3-column Workspace layout mirroring reference screenshot (Ingestion | Parsed Data | Spec Preview)

## Core Requirements (static)
- Upload any of .xlsx/.docx/.pdf/.pptx and auto-extract line items
- Skip summary/total rows; combine split cells; pick only target-team fields
- Editable preview table before export
- Validation errors with inline guidance
- Per-team template schemas (digital, print, video)
- Cost sheet with manual EUR→USD rate, editable line items, live totals
- Exports: Excel (multi-sheet: Spec + Cost) and PDF (landscape A4)

## User Personas
- Media production project managers receiving media plans from clients/agencies
- Digital Production, Print Production and Video/Moving Image team leads

## Implemented (2026-02)
- JWT auth (register / login / me)
- `/api/briefs/upload` multipart → parse → GPT-5.2 normalize → persist
- Briefs CRUD + Excel/PDF exports
- 3 default team templates (15 fields each)
- Frontend pages: Login, Register, Dashboard, Workspace, Templates, Archive, Cost Sheet, Settings
- Cost sheet with live EUR→USD computation and manual rate
- End-to-end testing: 20/21 backend tests pass (1 failure was external LLM budget), 100% frontend tests pass
- Graceful error handling for LLM budget exceeded (402 with friendly message)

## Prioritized Backlog
### P1
- Sheet selector inside the workspace (when source Excel has multiple sheets) so user can pick which sheets to include
- Re-run extraction on a saved brief (when template changes or user uploads a corrected file)
- Field-mapping UI (user-configurable mapping between source columns and template fields)

### P2
- Auto-fetch live EUR→USD rate with manual override
- Brief sharing / collaborators (multi-user on one brief)
- Template editor (add/remove custom fields per team)
- Version history for briefs and cost sheets
