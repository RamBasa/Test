"""Facade orchestrating all QC comparison operations."""
from __future__ import annotations

import time
from pathlib import Path
from typing import List, Optional

from .brand_validator import validate_brand
from .gif_diff import compare_gifs
from .html_diff import compare_html
from .image_diff import compare_images
from .models import ComparisonType, QCReport
from .report_generator import build_report
from .vision_model import VisionLanguageAdapter, build_adapter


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
            "You are a QC inspector. Describe the visual differences highlighted in magenta, "
            "including layout shifts, color changes, and missing elements.",
        )
        report = build_report(
            ComparisonType.IMAGE,
            payload,
            reference_file=str(reference_path),
            candidate_file=str(candidate_path),
            vlm_narrative=narrative,
            duration_ms=(time.time() - start) * 1000,
        )
        return report

    def run_html(
        self,
        reference_path: str | Path,
        candidate_path: str | Path,
        mode: str = "html",
    ) -> QCReport:
        start = time.time()
        payload = compare_html(reference_path, candidate_path, mode=mode)
        ct = ComparisonType.EML if mode == "eml" else ComparisonType.HTML
        return build_report(
            ct,
            payload,
            reference_file=str(reference_path),
            candidate_file=str(candidate_path),
            duration_ms=(time.time() - start) * 1000,
        )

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
