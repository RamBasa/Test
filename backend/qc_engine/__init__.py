"""
QC Engine - Offline creative-asset validation SDK.

A clean, dependency-isolated Python package providing:
  * Image vs Image pixel + perceptual diff (OpenCV + SSIM + pHash)
  * HTML vs HTML / EML vs EML DOM and text diff
  * GIF / motion frame-by-frame diff
  * Brand validation (dominant colors, basic layout)
  * Rule-based QC report generation (Pass/Fail + structured issues)
  * Optional pluggable Qwen2-VL adapter for AI-powered narrative reports

Designed to be copy-pasted into any Python project and used via a single
QCEngine facade.
"""

from .qc_engine import QCEngine
from .models import (
    QCReport,
    QCIssue,
    Severity,
    ComparisonType,
    ImageDiffResult,
    HtmlDiffResult,
    GifDiffResult,
    BrandValidationResult,
    BatchRun,
)

__all__ = [
    "QCEngine",
    "QCReport",
    "QCIssue",
    "Severity",
    "ComparisonType",
    "ImageDiffResult",
    "HtmlDiffResult",
    "GifDiffResult",
    "BrandValidationResult",
    "BatchRun",
]

__version__ = "0.1.0"
