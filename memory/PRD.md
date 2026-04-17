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

## Implemented 2026-02 — Session 2 (P1 + P2)

### New: multi-team spec sheet generation
- `POST /api/briefs/upload` accepts `teams` CSV (or single `team`) — runs extraction per team in parallel with `asyncio.gather`, returns `{bundle_id, briefs:[...]}` for multi, or a single brief (backward compat).
- `GET /api/bundles/{id}` returns all sibling briefs.
- Workspace shows 3 team checkboxes (all on by default); bundled briefs get a top tab strip to switch between sibling spec sheets.

### New: P1 features
- **Sheet-to-team routing** (Excel only): `POST /api/briefs/preview` returns sheet names/headers/row counts; upload accepts `sheet_selection` JSON like `{digital: [...sheets], print: [...sheets]}`.
- **Field mapping UI**: upload accepts `field_mapping` JSON `{sourceHeader: targetField}` — passed as LLM hint via `build_system_prompt`.
- **Re-run extraction**: source file bytes are base64-stored on each brief (10 MB cap; excluded from all GET responses). `POST /api/briefs/{id}/reextract` re-parses and re-extracts (owner-only).

### New: P2 features
- **Live FX rate**: `GET /api/fx/eur-usd` fetches from https://open.er-api.com (no key); Cost Sheet has "Fetch live" button with source + timestamp display.
- **Template editor**: per-user `user_templates` collection; `GET /api/templates` returns defaults merged with overrides (`is_custom` flag), `PUT /api/templates/{team}`, `DELETE /api/templates/{team}`. `line_id` always pinned. `extract_spec_sheet` accepts `schema_override` so user templates actually drive extractions.
- **Brief sharing**: `POST /api/briefs/{id}/share` (emails + view/edit access), `DELETE /api/briefs/{id}/share/{email}`; `GET /api/briefs` returns owned + shared briefs with `is_owner` flag; PATCH permitted for `edit` access, 403 for `view`; DELETE owner-only. Archive surfaces a "Shared" badge and hides delete for non-owners.

### Tested
- testing_agent_v3 iteration_2: 23/23 backend + 100% frontend passed. All feature flows end-to-end verified.
