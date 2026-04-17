"""Font detection using the loaded Vision-Language model (Qwen-VL / Moondream / SmolVLM)."""
from __future__ import annotations

import logging
import re
from typing import List, Optional

from pydantic import BaseModel

from .vision_model import VisionLanguageAdapter

logger = logging.getLogger(__name__)


FONT_PROMPT = (
    "You are a typography expert examining a marketing creative. Carefully list every "
    "distinct typeface you can identify in this image. For each typeface respond with "
    "one short line in the format:\n"
    "FONT: <likely typeface family or closest match>\n"
    "WEIGHT: <regular|medium|bold|black|light>\n"
    "USAGE: <headline|body|accent|button>\n"
    "---\n"
    "If you cannot identify a specific family, describe the style (e.g. 'humanist sans-serif')."
)


class FontSample(BaseModel):
    family: str
    weight: Optional[str] = None
    usage: Optional[str] = None


class FontDetectionResult(BaseModel):
    raw: str
    samples: List[FontSample]
    vlm_available: bool


def _parse_samples(raw: str) -> List[FontSample]:
    samples: List[FontSample] = []
    # Split on --- separators or double newlines
    blocks = re.split(r"\n\s*(?:-{2,}|={2,})\s*\n|\n\n+", raw.strip())
    for block in blocks:
        family = None
        weight = None
        usage = None
        for line in block.splitlines():
            line = line.strip().lstrip("-•* ").strip()
            m_font = re.match(r"(?i)^(?:font|typeface|family)\s*[:\-]\s*(.+)", line)
            m_weight = re.match(r"(?i)^weight\s*[:\-]\s*(.+)", line)
            m_usage = re.match(r"(?i)^usage\s*[:\-]\s*(.+)", line)
            if m_font:
                family = m_font.group(1).strip().strip('"').strip("'")
            elif m_weight:
                weight = m_weight.group(1).strip().lower()
            elif m_usage:
                usage = m_usage.group(1).strip().lower()
        if family:
            samples.append(FontSample(family=family, weight=weight, usage=usage))
    # If parser didn't catch anything structured but there is text, try single-line pattern
    if not samples and raw.strip():
        for line in raw.splitlines():
            m = re.match(r"(?i)^(?:font|typeface)\s*[:\-]\s*(.+)", line.strip())
            if m:
                samples.append(FontSample(family=m.group(1).strip()))
    return samples


def detect_fonts(image_path: str, vlm: VisionLanguageAdapter) -> FontDetectionResult:
    if not getattr(vlm, "available", False):
        return FontDetectionResult(
            raw="Vision-language model is disabled. Set QC_ENABLE_VLM=1 to enable font detection.",
            samples=[],
            vlm_available=False,
        )
    raw = vlm.analyze(image_path, FONT_PROMPT) or ""
    return FontDetectionResult(
        raw=raw,
        samples=_parse_samples(raw),
        vlm_available=True,
    )
