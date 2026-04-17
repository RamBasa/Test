"""File parsers: extract raw structured text from Excel / DOCX / PDF / PPTX."""
import io
from typing import Any, Dict, List, Optional

import openpyxl
from docx import Document
from pypdf import PdfReader
from pptx import Presentation


def parse_excel(content: bytes, sheet_filter: Optional[List[str]] = None) -> Dict[str, Any]:
    """Return {sheets: [{name, rows: [[cell, ...], ...]}]}.

    If sheet_filter is provided, only sheets with a matching name are included.
    """
    wb = openpyxl.load_workbook(io.BytesIO(content), data_only=True)
    sheets: List[Dict[str, Any]] = []
    for name in wb.sheetnames:
        if sheet_filter is not None and name not in sheet_filter:
            continue
        ws = wb[name]
        rows: List[List[Any]] = []
        for row in ws.iter_rows(values_only=True):
            # Skip fully empty rows
            if all(c is None or (isinstance(c, str) and not c.strip()) for c in row):
                continue
            rows.append([("" if c is None else c) for c in row])
        sheets.append({"name": name, "rows": rows})
    return {"type": "excel", "sheets": sheets}


def excel_preview(content: bytes) -> Dict[str, Any]:
    """Return lightweight preview for an Excel workbook: sheet names, headers, row counts."""
    wb = openpyxl.load_workbook(io.BytesIO(content), data_only=True, read_only=True)
    sheets = []
    for name in wb.sheetnames:
        ws = wb[name]
        rows_iter = ws.iter_rows(values_only=True)
        headers: List[str] = []
        count = 0
        for i, row in enumerate(rows_iter):
            non_empty = [c for c in row if c not in (None, "")]
            if not headers and non_empty:
                headers = [str(c) if c is not None else "" for c in row]
            if non_empty:
                count += 1
        sheets.append({
            "name": name,
            "headers": headers,
            "row_count": max(count - (1 if headers else 0), 0),
        })
    return {"type": "excel", "sheets": sheets}


def parse_docx(content: bytes) -> Dict[str, Any]:
    doc = Document(io.BytesIO(content))
    paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
    tables: List[List[List[str]]] = []
    for t in doc.tables:
        tbl = []
        for row in t.rows:
            tbl.append([cell.text.strip() for cell in row.cells])
        tables.append(tbl)
    return {"type": "docx", "paragraphs": paragraphs, "tables": tables}


def parse_pdf(content: bytes) -> Dict[str, Any]:
    reader = PdfReader(io.BytesIO(content))
    pages = []
    for page in reader.pages:
        try:
            text = page.extract_text() or ""
        except Exception:
            text = ""
        pages.append(text)
    return {"type": "pdf", "pages": pages}


def parse_pptx(content: bytes) -> Dict[str, Any]:
    prs = Presentation(io.BytesIO(content))
    slides = []
    for i, slide in enumerate(prs.slides, start=1):
        texts: List[str] = []
        for shape in slide.shapes:
            if shape.has_text_frame:
                for p in shape.text_frame.paragraphs:
                    run = "".join(r.text for r in p.runs)
                    if run.strip():
                        texts.append(run)
            if shape.has_table:
                for row in shape.table.rows:
                    line = " | ".join(cell.text.strip() for cell in row.cells)
                    if line.strip():
                        texts.append(line)
        slides.append({"slide": i, "texts": texts})
    return {"type": "pptx", "slides": slides}


def parse_file(filename: str, content: bytes, sheet_filter: Optional[List[str]] = None) -> Dict[str, Any]:
    lower = filename.lower()
    if lower.endswith(".xlsx") or lower.endswith(".xlsm") or lower.endswith(".xls"):
        return parse_excel(content, sheet_filter=sheet_filter)
    if lower.endswith(".docx"):
        return parse_docx(content)
    if lower.endswith(".pdf"):
        return parse_pdf(content)
    if lower.endswith(".pptx"):
        return parse_pptx(content)
    raise ValueError(f"Unsupported file type: {filename}")


def to_text_corpus(parsed: Dict[str, Any], max_chars: int = 45000) -> str:
    """Flatten parsed structure into a single text corpus for the LLM."""
    t = parsed.get("type")
    out: List[str] = []
    if t == "excel":
        for sh in parsed["sheets"]:
            out.append(f"### SHEET: {sh['name']}")
            for row in sh["rows"]:
                out.append(" | ".join(str(c) for c in row))
    elif t == "docx":
        out.append("### DOCUMENT PARAGRAPHS")
        out.extend(parsed["paragraphs"])
        for idx, tbl in enumerate(parsed["tables"], start=1):
            out.append(f"### TABLE {idx}")
            for row in tbl:
                out.append(" | ".join(row))
    elif t == "pdf":
        for i, page in enumerate(parsed["pages"], start=1):
            out.append(f"### PAGE {i}")
            out.append(page)
    elif t == "pptx":
        for sl in parsed["slides"]:
            out.append(f"### SLIDE {sl['slide']}")
            out.extend(sl["texts"])
    corpus = "\n".join(out)
    return corpus[:max_chars]
