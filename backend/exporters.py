"""Export spec sheets to Excel and PDF."""
import io
from typing import Any, Dict, List

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


def _header_keys(line_items: List[Dict[str, Any]]) -> List[str]:
    if not line_items:
        return ["line_id"]
    preferred_order = [
        "line_id", "campaign", "platform", "placement", "format",
        "dimensions", "aspect_ratio", "duration", "resolution",
        "file_type", "max_weight", "frame_rate", "codec", "audio",
        "trim_size", "bleed", "safe_area", "color_profile", "resolution_dpi",
        "language", "market", "start_date", "end_date", "deadline",
        "publication", "notes",
    ]
    all_keys = set()
    for it in line_items:
        for k in it.keys():
            if k != "id":
                all_keys.add(k)
    ordered = [k for k in preferred_order if k in all_keys]
    extras = sorted(all_keys - set(ordered))
    return ordered + extras


def export_excel(brief: Dict[str, Any]) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Spec Sheet"

    ws["A1"] = "SPEC SHEET"
    ws["A1"].font = Font(size=16, bold=True)
    ws["A2"] = f"Campaign: {brief.get('campaign', '')}"
    ws["A2"].font = Font(size=11, bold=True)
    ws["A3"] = f"Team: {brief.get('team', '').upper()}"
    ws["A3"].font = Font(size=10)

    keys = _header_keys(brief.get("line_items", []))
    header_row = 5
    thin = Side(border_style="thin", color="CBD5E1")
    border = Border(top=thin, left=thin, right=thin, bottom=thin)

    for col, key in enumerate(keys, start=1):
        cell = ws.cell(row=header_row, column=col, value=key.replace("_", " ").upper())
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="0F172A")
        cell.alignment = Alignment(horizontal="left", vertical="center")
        cell.border = border

    for r, item in enumerate(brief.get("line_items", []), start=header_row + 1):
        for c, key in enumerate(keys, start=1):
            v = item.get(key)
            cell = ws.cell(row=r, column=c, value="" if v is None else str(v))
            cell.alignment = Alignment(horizontal="left", vertical="top", wrap_text=True)
            cell.border = border

    for col_idx, key in enumerate(keys, start=1):
        ws.column_dimensions[ws.cell(row=header_row, column=col_idx).column_letter].width = max(
            16, min(36, len(key) + 4)
        )

    # Cost sheet
    cost_items = brief.get("cost_items", []) or []
    if cost_items:
        cs = wb.create_sheet("Cost Sheet")
        cs["A1"] = "COST SHEET (EUR → USD)"
        cs["A1"].font = Font(size=14, bold=True)
        cs["A2"] = f"Exchange rate (EUR → USD): {brief.get('fx_rate', 1.0)}"
        cs["A2"].font = Font(bold=True)

        headers = ["Item", "Description", "Qty", "Rate (EUR)", "Total (EUR)", "Total (USD)"]
        for col, h in enumerate(headers, start=1):
            cell = cs.cell(row=4, column=col, value=h)
            cell.font = Font(bold=True, color="FFFFFF")
            cell.fill = PatternFill("solid", fgColor="0F172A")
            cell.border = border

        fx = float(brief.get("fx_rate", 1.0) or 1.0)
        grand_eur = 0.0
        for r, ci in enumerate(cost_items, start=5):
            qty = float(ci.get("qty", 1) or 1)
            rate = float(ci.get("rate_eur", 0) or 0)
            total_eur = qty * rate
            total_usd = total_eur * fx
            grand_eur += total_eur
            cs.cell(row=r, column=1, value=ci.get("item", ""))
            cs.cell(row=r, column=2, value=ci.get("description", ""))
            cs.cell(row=r, column=3, value=qty)
            cs.cell(row=r, column=4, value=rate)
            cs.cell(row=r, column=5, value=total_eur)
            cs.cell(row=r, column=6, value=total_usd)
            for c in range(1, 7):
                cs.cell(row=r, column=c).border = border

        total_row = 5 + len(cost_items) + 1
        cs.cell(row=total_row, column=4, value="TOTAL").font = Font(bold=True)
        cs.cell(row=total_row, column=5, value=grand_eur).font = Font(bold=True)
        cs.cell(row=total_row, column=6, value=grand_eur * fx).font = Font(bold=True)

        for col_idx, w in enumerate([20, 40, 8, 14, 14, 14], start=1):
            cs.column_dimensions[cs.cell(row=4, column=col_idx).column_letter].width = w

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return buf.read()


def export_pdf(brief: Dict[str, Any]) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=landscape(A4), topMargin=30, bottomMargin=30, leftMargin=30, rightMargin=30
    )
    styles = getSampleStyleSheet()
    elements = []

    elements.append(Paragraph(f"<b>SPEC SHEET</b>", styles["Title"]))
    elements.append(Paragraph(f"<b>Campaign:</b> {brief.get('campaign', '')}", styles["Heading3"]))
    elements.append(Paragraph(f"<b>Team:</b> {brief.get('team', '').upper()}", styles["Normal"]))
    elements.append(Spacer(1, 12))

    keys = _header_keys(brief.get("line_items", []))
    data = [[k.replace("_", " ").upper() for k in keys]]
    for it in brief.get("line_items", []):
        data.append(["" if it.get(k) is None else str(it.get(k)) for k in keys])

    tbl = Table(data, repeatRows=1)
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTSIZE", (0, 0), (-1, -1), 7),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#CBD5E1")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
    ]))
    elements.append(tbl)

    cost_items = brief.get("cost_items", []) or []
    if cost_items:
        elements.append(Spacer(1, 18))
        elements.append(Paragraph("<b>COST SHEET (EUR → USD)</b>", styles["Heading2"]))
        elements.append(Paragraph(f"Exchange rate: {brief.get('fx_rate', 1.0)}", styles["Normal"]))
        elements.append(Spacer(1, 6))
        cdata = [["Item", "Description", "Qty", "Rate (EUR)", "Total (EUR)", "Total (USD)"]]
        fx = float(brief.get("fx_rate", 1.0) or 1.0)
        grand_eur = 0.0
        for ci in cost_items:
            qty = float(ci.get("qty", 1) or 1)
            rate = float(ci.get("rate_eur", 0) or 0)
            total_eur = qty * rate
            total_usd = total_eur * fx
            grand_eur += total_eur
            cdata.append([
                ci.get("item", ""), ci.get("description", ""),
                f"{qty:g}", f"{rate:,.2f}", f"{total_eur:,.2f}", f"{total_usd:,.2f}",
            ])
        cdata.append(["", "", "", "TOTAL", f"{grand_eur:,.2f}", f"{grand_eur * fx:,.2f}"])
        ctbl = Table(cdata, repeatRows=1)
        ctbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#CBD5E1")),
            ("FONTNAME", (3, -1), (-1, -1), "Helvetica-Bold"),
        ]))
        elements.append(ctbl)

    doc.build(elements)
    buf.seek(0)
    return buf.read()
