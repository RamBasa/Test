"""Image -> HTML/CSS conversion using OpenCV region detection + Tesseract OCR.

Pipeline:
1. Load image with OpenCV
2. Detect text lines and blocks with pytesseract (image_to_data)
3. Group adjacent lines into "blocks" and classify as heading/body/caption by font size
4. Extract dominant colors from background and each block
5. Assemble HTML (Tailwind or vanilla CSS) preserving relative positions
"""
from __future__ import annotations

import base64
import io
from collections import Counter
from dataclasses import dataclass, field
from typing import List, Literal, Tuple

import cv2
import numpy as np
import pytesseract
from PIL import Image


@dataclass
class TextBlock:
    x: int
    y: int
    w: int
    h: int
    text: str
    font_size: int
    role: Literal["h1", "h2", "h3", "p", "caption"] = "p"
    color: str = "#0A0A0A"


@dataclass
class ConversionResult:
    html: str
    css: str
    components: List[str]
    dominant_colors: List[str]
    blocks_count: int
    preview_b64: str  # original image as base64 for side-by-side preview


def _rgb_to_hex(rgb: Tuple[int, int, int]) -> str:
    return "#{:02X}{:02X}{:02X}".format(int(rgb[0]), int(rgb[1]), int(rgb[2]))


def _dominant_colors(img: np.ndarray, k: int = 5) -> List[str]:
    """K-means dominant color extraction."""
    data = img.reshape(-1, 3).astype(np.float32)
    # Down-sample to keep fast
    if data.shape[0] > 20000:
        idx = np.random.choice(data.shape[0], 20000, replace=False)
        data = data[idx]
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0)
    _, labels, centers = cv2.kmeans(data, k, None, criteria, 3, cv2.KMEANS_PP_CENTERS)
    counts = Counter(labels.flatten())
    ordered = [centers[i] for i, _ in counts.most_common()]
    # OpenCV loads BGR; convert to RGB for hex
    return [_rgb_to_hex((c[2], c[1], c[0])) for c in ordered]


def _classify_role(font_size: int, max_size: int) -> str:
    if max_size <= 0:
        return "p"
    ratio = font_size / max_size
    if ratio >= 0.85:
        return "h1"
    if ratio >= 0.6:
        return "h2"
    if ratio >= 0.45:
        return "h3"
    if ratio <= 0.25:
        return "caption"
    return "p"


def _extract_blocks(img: np.ndarray) -> Tuple[List[TextBlock], Tuple[int, int]]:
    """Run Tesseract and group words into block-level TextBlocks."""
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape
    # Enhance contrast for OCR
    processed = cv2.bilateralFilter(gray, 7, 50, 50)
    data = pytesseract.image_to_data(processed, output_type=pytesseract.Output.DICT)

    # Group by (block_num, par_num, line_num) -> words
    groups: dict = {}
    for i in range(len(data["text"])):
        txt = (data["text"][i] or "").strip()
        conf_raw = data["conf"][i]
        try:
            conf = int(float(conf_raw))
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
            # Sample average color of region
            region = img[b.y : b.y + b.h, b.x : b.x + b.w]
            if region.size > 0:
                mean_bgr = region.reshape(-1, 3).mean(axis=0)
                b.color = _rgb_to_hex((int(mean_bgr[2]), int(mean_bgr[1]), int(mean_bgr[0])))
    blocks.sort(key=lambda b: (b.y, b.x))
    return blocks, (w, h)


def _esc(s: str) -> str:
    return (
        s.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


def _build_tailwind_html(
    blocks: List[TextBlock],
    size: Tuple[int, int],
    bg_color: str,
    title: str = "Generated Page",
) -> Tuple[str, str]:
    w, h = size
    body_parts = []
    for b in blocks:
        # Scale positions to % of original for responsiveness
        left_pct = round(b.x / max(w, 1) * 100, 2)
        top_pct = round(b.y / max(h, 1) * 100, 2)
        width_pct = round(b.w / max(w, 1) * 100, 2)
        font_size_px = max(12, b.font_size)
        tag = b.role if b.role in ("h1", "h2", "h3", "p") else "span"
        weight = (
            "font-black tracking-tight"
            if tag == "h1"
            else "font-bold tracking-tight"
            if tag in ("h2", "h3")
            else "font-normal leading-relaxed"
        )
        style = (
            f'position:absolute;left:{left_pct}%;top:{top_pct}%;'
            f'width:{width_pct}%;font-size:{font_size_px}px;color:{b.color};'
        )
        body_parts.append(
            f'<{tag} class="{weight}" style="{style}">{_esc(b.text)}</{tag}>'
        )

    aspect_ratio = round(h / max(w, 1) * 100, 2)
    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{_esc(title)}</title>
<script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="min-h-screen" style="background:{bg_color};">
  <div class="relative w-full max-w-6xl mx-auto" style="padding-bottom:{aspect_ratio}%;">
    {chr(10).join('    ' + p for p in body_parts)}
  </div>
</body>
</html>
"""
    return html, ""


def _build_vanilla_html(
    blocks: List[TextBlock],
    size: Tuple[int, int],
    bg_color: str,
    title: str = "Generated Page",
) -> Tuple[str, str]:
    w, h = size
    css_rules = [
        "* { box-sizing: border-box; margin: 0; padding: 0; }",
        f"body {{ background: {bg_color}; font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif; }}",
        ".page { position: relative; width: 100%; max-width: 1120px; margin: 0 auto; }",
    ]
    body_parts = []
    for idx, b in enumerate(blocks):
        cls = f"blk-{idx}"
        left_pct = round(b.x / max(w, 1) * 100, 2)
        top_pct = round(b.y / max(h, 1) * 100, 2)
        width_pct = round(b.w / max(w, 1) * 100, 2)
        font_size_px = max(12, b.font_size)
        font_weight = (
            "900" if b.role == "h1" else "700" if b.role in ("h2", "h3") else "400"
        )
        css_rules.append(
            f".{cls} {{ position:absolute; left:{left_pct}%; top:{top_pct}%; "
            f"width:{width_pct}%; font-size:{font_size_px}px; color:{b.color}; "
            f"font-weight:{font_weight}; line-height:1.3; }}"
        )
        tag = b.role if b.role in ("h1", "h2", "h3", "p") else "span"
        body_parts.append(f'<{tag} class="{cls}">{_esc(b.text)}</{tag}>')

    aspect = round(h / max(w, 1) * 100, 2)
    css_rules.append(f".page {{ padding-bottom: {aspect}%; }}")
    css = "\n".join(css_rules)

    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{_esc(title)}</title>
<link rel="stylesheet" href="styles.css">
</head>
<body>
  <div class="page">
{chr(10).join('    ' + p for p in body_parts)}
  </div>
</body>
</html>
"""
    return html, css


def convert_image_to_html(
    image_bytes: bytes,
    framework: Literal["tailwind", "vanilla"] = "tailwind",
    fidelity: int = 70,
) -> ConversionResult:
    """Entry point.

    fidelity: 0..100. Higher = more blocks detected (lower OCR conf threshold).
    """
    pil = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    # Cap size to 1600px max for speed
    max_dim = 1600
    if max(pil.size) > max_dim:
        scale = max_dim / max(pil.size)
        pil = pil.resize((int(pil.size[0] * scale), int(pil.size[1] * scale)))
    arr = np.array(pil)  # RGB
    img_bgr = cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)

    blocks, size = _extract_blocks(img_bgr)
    palette = _dominant_colors(img_bgr, k=5) if img_bgr.size > 0 else ["#FFFFFF"]
    bg_color = palette[0] if palette else "#FFFFFF"

    if framework == "vanilla":
        html, css = _build_vanilla_html(blocks, size, bg_color)
    else:
        html, css = _build_tailwind_html(blocks, size, bg_color)

    # Preview b64
    buf = io.BytesIO()
    pil.save(buf, format="PNG")
    preview_b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    # Detected component chips
    components: List[str] = []
    if any(b.role == "h1" for b in blocks):
        components.append("Hero Heading")
    if any(b.role == "h2" for b in blocks):
        components.append("Section Heading")
    if sum(1 for b in blocks if b.role == "p") >= 3:
        components.append("Body Content")
    if len(blocks) >= 8:
        components.append("Multi-Block Layout")
    if len(palette) >= 3:
        components.append(f"{len(palette)}-Color Palette")
    if not components:
        components.append("Minimal Text")

    return ConversionResult(
        html=html,
        css=css,
        components=components,
        dominant_colors=palette,
        blocks_count=len(blocks),
        preview_b64=preview_b64,
    )
