"""Image -> Email-safe HTML generation.

Produces table-based HTML with inline styles compatible with most email clients.
References uploaded dependent images by filename (kept in same folder as index.html).

Pipeline:
1. OCR text blocks (reuse logic).
2. Detect visual "image slots" — large rectangles with low text density.
3. Sort all elements (text blocks + slots) by Y-coordinate.
4. Assign uploaded dependent image filenames to slots in order.
5. Emit <table width="600"> with one <tr><td>…</td></tr> per element.
"""
from __future__ import annotations

import base64
import io
from dataclasses import dataclass
from typing import List, Optional, Tuple

import cv2
import numpy as np
import pytesseract
from PIL import Image

from .image_to_html import (
    TextBlock,
    _classify_role,
    _dominant_colors,
    _esc,
    _rgb_to_hex,
)


@dataclass
class ImageSlot:
    x: int
    y: int
    w: int
    h: int
    bg_color: str = "#EEEEEE"
    filename: Optional[str] = None


@dataclass
class EmailResult:
    html: str
    blocks_count: int
    slots_count: int
    assigned_images: List[str]   # filenames actually placed in the HTML (includes unused ones appended)
    unused_images: List[str]     # uploaded but never assigned (shouldn't happen because we append)
    dominant_colors: List[str]
    components: List[str]
    preview_b64: str


def _detect_blocks_and_slots(
    img_bgr: np.ndarray,
) -> Tuple[List[TextBlock], List[ImageSlot], Tuple[int, int]]:
    """Return text blocks + candidate image slots + (w, h)."""
    h, w = img_bgr.shape[:2]
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)

    # 1) OCR blocks
    processed = cv2.bilateralFilter(gray, 7, 50, 50)
    data = pytesseract.image_to_data(processed, output_type=pytesseract.Output.DICT)
    groups: dict = {}
    for i in range(len(data["text"])):
        txt = (data["text"][i] or "").strip()
        try:
            conf = int(float(data["conf"][i]))
        except (TypeError, ValueError):
            conf = -1
        if not txt or conf < 30:
            continue
        key = (data["block_num"][i], data["par_num"][i], data["line_num"][i])
        groups.setdefault(key, []).append(
            {
                "text": txt,
                "x": int(data["left"][i]),
                "y": int(data["top"][i]),
                "w": int(data["width"][i]),
                "h": int(data["height"][i]),
            }
        )
    blocks: List[TextBlock] = []
    for words in groups.values():
        if not words:
            continue
        x0 = min(w_["x"] for w_ in words)
        y0 = min(w_["y"] for w_ in words)
        x1 = max(w_["x"] + w_["w"] for w_ in words)
        y1 = max(w_["y"] + w_["h"] for w_ in words)
        text = " ".join(w_["text"] for w_ in words)
        avg_h = int(np.mean([w_["h"] for w_ in words]))
        blocks.append(
            TextBlock(
                x=x0, y=y0, w=x1 - x0, h=y1 - y0, text=text, font_size=avg_h
            )
        )
    if blocks:
        max_h = max(b.font_size for b in blocks)
        for b in blocks:
            b.role = _classify_role(b.font_size, max_h)
            region = img_bgr[b.y : b.y + b.h, b.x : b.x + b.w]
            if region.size > 0:
                mean_bgr = region.reshape(-1, 3).mean(axis=0)
                b.color = _rgb_to_hex(
                    (int(mean_bgr[2]), int(mean_bgr[1]), int(mean_bgr[0]))
                )

    # 2) Image slots: find large rectangles with low text density.
    # Strategy: create a binary mask of text-occupied regions, then find large
    # connected background regions that are NOT white/plain.
    text_mask = np.zeros((h, w), dtype=np.uint8)
    for b in blocks:
        cv2.rectangle(text_mask, (b.x, b.y), (b.x + b.w, b.y + b.h), 255, -1)

    # Use edges to find visual structure, then dilate into regions.
    edges = cv2.Canny(gray, 40, 120)
    edges[text_mask > 0] = 0  # remove text edges
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (25, 25))
    dilated = cv2.dilate(edges, kernel, iterations=2)

    contours, _ = cv2.findContours(dilated, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    slots: List[ImageSlot] = []
    page_area = w * h
    for c in contours:
        x, y, ww, hh = cv2.boundingRect(c)
        area = ww * hh
        if area < 0.025 * page_area:  # < 2.5% of page -> too small
            continue
        if ww < 0.15 * w or hh < 0.05 * h:
            continue
        # Skip if mostly overlaps with text
        tm_slice = text_mask[y : y + hh, x : x + ww]
        if tm_slice.size and (tm_slice.mean() / 255.0) > 0.35:
            continue
        # Sample region color
        region = img_bgr[y : y + hh, x : x + ww]
        mean_bgr = region.reshape(-1, 3).mean(axis=0)
        bg = _rgb_to_hex((int(mean_bgr[2]), int(mean_bgr[1]), int(mean_bgr[0])))
        slots.append(ImageSlot(x=x, y=y, w=ww, h=hh, bg_color=bg))

    # De-duplicate nested slots (keep outer ones)
    slots.sort(key=lambda s: -(s.w * s.h))
    kept: List[ImageSlot] = []
    for s in slots:
        contained = False
        for k in kept:
            if (
                s.x >= k.x - 5
                and s.y >= k.y - 5
                and s.x + s.w <= k.x + k.w + 5
                and s.y + s.h <= k.y + k.h + 5
            ):
                contained = True
                break
        if not contained:
            kept.append(s)
    kept.sort(key=lambda s: s.y)

    return blocks, kept, (w, h)


def _role_to_tag(role: str) -> str:
    return role if role in ("h1", "h2", "h3") else "p"


def _email_row_text(b: TextBlock, container_width: int, img_width: int) -> str:
    tag = _role_to_tag(b.role)
    if tag == "h1":
        td_style = (
            "padding:16px 24px 8px 24px;"
            f"font-family:Arial,Helvetica,sans-serif;font-size:32px;line-height:1.15;"
            f"font-weight:800;color:{b.color};text-align:left;"
        )
    elif tag == "h2":
        td_style = (
            "padding:12px 24px 6px 24px;"
            f"font-family:Arial,Helvetica,sans-serif;font-size:22px;line-height:1.2;"
            f"font-weight:700;color:{b.color};text-align:left;"
        )
    elif tag == "h3":
        td_style = (
            "padding:10px 24px 4px 24px;"
            f"font-family:Arial,Helvetica,sans-serif;font-size:18px;line-height:1.25;"
            f"font-weight:700;color:{b.color};text-align:left;"
        )
    else:
        td_style = (
            "padding:8px 24px;"
            f"font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;"
            f"font-weight:400;color:{b.color};text-align:left;"
        )
    return (
        '    <tr>\n'
        f'      <td style="{td_style}">{_esc(b.text)}</td>\n'
        '    </tr>\n'
    )


def _email_row_image(
    s: ImageSlot, container_width: int, src_img_width: int
) -> str:
    # Scale slot width to container width
    scale = container_width / max(src_img_width, 1)
    display_w = max(80, min(container_width, int(s.w * scale)))
    display_h = max(40, int(s.h * scale))
    alt = (s.filename or "image").rsplit(".", 1)[0]
    if s.filename:
        img_tag = (
            f'<img src="{_esc(s.filename)}" alt="{_esc(alt)}" '
            f'width="{display_w}" height="{display_h}" '
            'style="display:block;width:100%;max-width:' + str(display_w) + 'px;'
            'height:auto;border:0;outline:none;text-decoration:none;" />'
        )
        td_style = "padding:8px 0;" + f"background:{s.bg_color};"
    else:
        # Placeholder - draw a filled td with dashed border
        img_tag = (
            f'<span style="display:inline-block;width:100%;height:{display_h}px;'
            f'line-height:{display_h}px;color:#737373;'
            'font-family:Arial,sans-serif;font-size:12px;">[image placeholder]</span>'
        )
        td_style = (
            f"padding:8px 0;background:{s.bg_color};"
            "border:1px dashed #A3A3A3;"
        )
    return (
        '    <tr>\n'
        f'      <td align="center" style="{td_style}">{img_tag}</td>\n'
        '    </tr>\n'
    )


def _assemble_html(
    blocks: List[TextBlock],
    slots: List[ImageSlot],
    size: Tuple[int, int],
    bg_color: str,
    title: str = "Email",
    container_width: int = 600,
) -> str:
    w, _h = size
    # Merge text and image rows by Y coordinate
    items = [("text", b.y, b) for b in blocks] + [("slot", s.y, s) for s in slots]
    items.sort(key=lambda x: x[1])

    rows = []
    for kind, _y, obj in items:
        if kind == "text":
            rows.append(_email_row_text(obj, container_width, w))
        else:
            rows.append(_email_row_image(obj, container_width, w))

    html = f"""<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>{_esc(title)}</title>
<style type="text/css">
  /* Client resets (safe for <style>-supporting clients; inline styles remain primary). */
  body, table, td, a {{ -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }}
  table, td {{ mso-table-lspace:0pt; mso-table-rspace:0pt; border-collapse:collapse; }}
  img {{ -ms-interpolation-mode:bicubic; border:0; height:auto; line-height:100%; outline:none; text-decoration:none; }}
  body {{ margin:0 !important; padding:0 !important; width:100% !important; }}
  a {{ color:#002FA7; text-decoration:underline; }}
  @media screen and (max-width:620px) {{
    .container {{ width:100% !important; }}
  }}
</style>
</head>
<body style="margin:0;padding:0;background:{bg_color};">
<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background:{bg_color};">
  <tr>
    <td align="center" style="padding:24px 12px;">
      <table role="presentation" class="container" border="0" cellpadding="0" cellspacing="0" width="{container_width}" style="width:{container_width}px;max-width:{container_width}px;background:#FFFFFF;border:1px solid #E5E5E5;">
{''.join(rows)}      </td>
  </tr>
</table>
</body>
</html>
"""
    # Fix the stray closing td/tr at the wrapper end - replace:
    html = html.replace(
        f"      </td>\n  </tr>\n</table>\n</body>",
        "      </table>\n    </td>\n  </tr>\n</table>\n</body>",
    )
    return html


def convert_image_to_emailer(
    image_bytes: bytes,
    dependent_image_names: List[str],
    container_width: int = 600,
) -> EmailResult:
    pil = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    max_dim = 1600
    if max(pil.size) > max_dim:
        scale = max_dim / max(pil.size)
        pil = pil.resize((int(pil.size[0] * scale), int(pil.size[1] * scale)))
    arr = np.array(pil)
    img_bgr = cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)

    blocks, slots, size = _detect_blocks_and_slots(img_bgr)
    palette = _dominant_colors(img_bgr, k=5) if img_bgr.size > 0 else ["#FFFFFF"]
    bg_color = palette[0] if palette else "#FFFFFF"

    # Assign dependent images to slots in Y-order; append remaining as extra rows.
    assigned: List[str] = []
    img_queue = list(dependent_image_names)
    for s in slots:
        if img_queue:
            s.filename = img_queue.pop(0)
            assigned.append(s.filename)

    # Any leftover images become extra slots at the bottom (full-width).
    trailing_slots: List[ImageSlot] = []
    for fname in img_queue:
        trailing_slots.append(
            ImageSlot(
                x=0,
                y=size[1] + len(trailing_slots),
                w=size[0],
                h=int(size[0] * 0.4),
                bg_color="#FFFFFF",
                filename=fname,
            )
        )
        assigned.append(fname)
    all_slots = slots + trailing_slots

    html = _assemble_html(blocks, all_slots, size, bg_color, container_width=container_width)

    buf = io.BytesIO()
    pil.save(buf, format="PNG")
    preview_b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    components: List[str] = []
    if any(b.role == "h1" for b in blocks):
        components.append("Hero Heading")
    if any(b.role == "h2" for b in blocks):
        components.append("Section Heading")
    if sum(1 for b in blocks if b.role == "p") >= 2:
        components.append("Body Paragraphs")
    if len(all_slots) > 0:
        components.append(f"{len(all_slots)} Image Slot(s)")
    if not components:
        components.append("Minimal Layout")

    return EmailResult(
        html=html,
        blocks_count=len(blocks),
        slots_count=len(all_slots),
        assigned_images=assigned,
        unused_images=[],
        dominant_colors=palette,
        components=components,
        preview_b64=preview_b64,
    )
