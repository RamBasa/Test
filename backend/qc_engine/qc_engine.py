"""Facade orchestrating all QC comparison operations."""
from __future__ import annotations

import time
from pathlib import Path
from typing import List, Optional

import cv2
import numpy as np
from skimage.metrics import structural_similarity as ssim

from .brand_validator import validate_brand
from .font_detector import FontDetectionResult, detect_fonts
from .gif_diff import compare_gifs
from .html_diff import compare_html
from .html_render import render_eml_body, render_html_file
from .image_diff import compare_images
from .models import ComparisonType, QCReport, ResponsiveQCResult
from .report_generator import build_report
from .responsive_qc import run_responsive_qc
from .vision_model import VisionLanguageAdapter, build_adapter


def _visual_render_compare(ref_png: Path, cand_png: Path, overlay_path: Path):
    """Compute SSIM + pixel diff between two rendered PNGs and write a magenta-box overlay."""
    ref = cv2.imread(str(ref_png))
    cand = cv2.imread(str(cand_png))
    if ref is None or cand is None:
        return None
    h = max(ref.shape[0], cand.shape[0])
    w = max(ref.shape[1], cand.shape[1])

    def _pad(img):
        out = np.full((h, w, 3), 255, dtype=np.uint8)
        out[: img.shape[0], : img.shape[1]] = img
        return out

    ref_p = _pad(ref)
    cand_p = _pad(cand)

    g1 = cv2.cvtColor(ref_p, cv2.COLOR_BGR2GRAY)
    g2 = cv2.cvtColor(cand_p, cv2.COLOR_BGR2GRAY)
    s, _ = ssim(g1, g2, full=True)
    abs_diff = cv2.absdiff(ref_p, cand_p)
    gray_diff = cv2.cvtColor(abs_diff, cv2.COLOR_BGR2GRAY)
    _, thresh = cv2.threshold(gray_diff, 30, 255, cv2.THRESH_BINARY)
    thresh = cv2.dilate(thresh, np.ones((5, 5), np.uint8), iterations=2)
    pixel_ratio = float(np.count_nonzero(thresh)) / float(thresh.size)

    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    overlay = cand_p.copy()
    for c in contours:
        x, y, cw, ch = cv2.boundingRect(c)
        if cw * ch < 200:
            continue
        cv2.rectangle(overlay, (x, y), (x + cw, y + ch), (255, 0, 255), 2)
    cv2.imwrite(str(overlay_path), overlay)

    return {
        "ssim": float(max(0.0, min(1.0, s))),
        "pixel_diff_ratio": pixel_ratio,
    }


class QCEngine:
    """Single entry-point for all comparison flows.

    Example:
        engine = QCEngine(output_dir="./uploads")
        report = engine.run_image(ref_path, cand_path)
    """

    def __init__(
        self,
        output_dir: str | Path,
        vlm: Optional[VisionLanguageAdapter] = None,
    ):
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.vlm = vlm or build_adapter()

    def _maybe_vlm(self, image_path: str | Path, prompt: str) -> Optional[str]:
        if not self.vlm or not getattr(self.vlm, "available", False):
            return None
        return self.vlm.analyze(str(image_path), prompt)

    # ---------- image ----------
    def run_image(
        self,
        reference_path: str | Path,
        candidate_path: str | Path,
        report_id: Optional[str] = None,
    ) -> QCReport:
        start = time.time()
        report_id = report_id or f"img_{int(time.time()*1000)}"
        payload = compare_images(
            reference_path, candidate_path, self.output_dir, report_id
        )
        overlay_abs = self.output_dir / f"{report_id}_overlay.png"
        narrative = self._maybe_vlm(
            overlay_abs,
            "You are a QC inspector. Describe the visual differences highlighted in "
            "magenta boxes, including layout shifts, color changes, text changes, and "
            "missing or added elements. Be concise and actionable.",
        )
        return build_report(
            ComparisonType.IMAGE,
            payload,
            reference_file=str(reference_path),
            candidate_file=str(candidate_path),
            vlm_narrative=narrative,
            duration_ms=(time.time() - start) * 1000,
        )

    # ---------- html / eml ----------
    def run_html(
        self,
        reference_path: str | Path,
        candidate_path: str | Path,
        mode: str = "html",
        render_visual: bool = True,
    ) -> QCReport:
        start = time.time()
        payload = compare_html(reference_path, candidate_path, mode=mode)
        ct = ComparisonType.EML if mode == "eml" else ComparisonType.HTML

        if render_visual:
            rid = f"html_{int(time.time()*1000)}"
            ref_png = self.output_dir / f"{rid}_ref.png"
            cand_png = self.output_dir / f"{rid}_cand.png"
            overlay_png = self.output_dir / f"{rid}_overlay.png"
            render_fn = render_eml_body if mode == "eml" else render_html_file
            try:
                r1 = render_fn(reference_path, ref_png)
                r2 = render_fn(candidate_path, cand_png)
                if r1 and r2:
                    payload.reference_render_url = f"/api/uploads/{ref_png.name}"
                    payload.candidate_render_url = f"/api/uploads/{cand_png.name}"
                    diff = _visual_render_compare(ref_png, cand_png, overlay_png)
                    if diff:
                        payload.visual_similarity_ssim = diff["ssim"]
                        payload.visual_pixel_diff_ratio = diff["pixel_diff_ratio"]
                        payload.visual_overlay_url = f"/api/uploads/{overlay_png.name}"
            except Exception:
                pass

        return build_report(
            ct,
            payload,
            reference_file=str(reference_path),
            candidate_file=str(candidate_path),
            duration_ms=(time.time() - start) * 1000,
        )

    # ---------- gif ----------
    def run_gif(
        self,
        reference_path: str | Path,
        candidate_path: str | Path,
    ) -> QCReport:
        start = time.time()
        payload = compare_gifs(reference_path, candidate_path)
        return build_report(
            ComparisonType.GIF,
            payload,
            reference_file=str(reference_path),
            candidate_file=str(candidate_path),
            duration_ms=(time.time() - start) * 1000,
        )

    # ---------- brand ----------
    def run_brand(
        self,
        image_path: str | Path,
        approved_hex: Optional[List[str]] = None,
    ) -> QCReport:
        start = time.time()
        payload = validate_brand(image_path, approved_hex=approved_hex)
        return build_report(
            ComparisonType.BRAND,
            payload,
            reference_file=str(image_path),
            duration_ms=(time.time() - start) * 1000,
        )

    # ---------- font detection ----------
    def detect_fonts(self, image_path: str | Path) -> FontDetectionResult:
        return detect_fonts(str(image_path), self.vlm)

    # ---------- responsive QC ----------
    def run_responsive(
        self,
        *,
        uploaded_path: Optional[str | Path] = None,
        uploaded_filename: Optional[str] = None,
        url: Optional[str] = None,
        theme: str = "light",
        variant: str = "html",  # "html" | "emailer"
        report_id: Optional[str] = None,
    ) -> QCReport:
        import time as _time

        start = _time.time()
        report_id = report_id or f"resp_{int(_time.time()*1000)}"
        raw = run_responsive_qc(
            output_dir=self.output_dir,
            report_id=report_id,
            uploaded_path=Path(uploaded_path) if uploaded_path else None,
            uploaded_filename=uploaded_filename,
            url=url,
            theme=theme,
        )
        payload = ResponsiveQCResult(**raw)

        ct = (
            ComparisonType.RESPONSIVE_EMAILER
            if variant == "emailer"
            else ComparisonType.RESPONSIVE_HTML
        )
        return build_report(
            ct,
            payload,
            reference_file=str(uploaded_path) if uploaded_path else None,
            duration_ms=(_time.time() - start) * 1000,
        )
