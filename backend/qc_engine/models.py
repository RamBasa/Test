"""Pydantic models shared across the QC engine."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional, Tuple

from pydantic import BaseModel, ConfigDict, Field


class Severity(str, Enum):
    CRITICAL = "critical"
    MAJOR = "major"
    MINOR = "minor"
    INFO = "info"


class ComparisonType(str, Enum):
    IMAGE = "image"
    HTML = "html"
    EML = "eml"
    GIF = "gif"
    RESPONSIVE = "responsive"
    RESPONSIVE_EMAILER = "responsive_emailer"
    RESPONSIVE_HTML = "responsive_html"
    BRAND = "brand"
    ANIMATED_BANNER = "animated_banner"


class QCIssue(BaseModel):
    model_config = ConfigDict(extra="ignore")

    code: str
    title: str
    description: str
    severity: Severity
    region: Optional[List[int]] = None  # [x, y, w, h] if spatial
    meta: Dict[str, Any] = Field(default_factory=dict)


class ImageDiffResult(BaseModel):
    similarity_ssim: float  # 0..1 (1 == identical)
    pixel_diff_ratio: float  # 0..1 (0 == identical)
    phash_distance: int
    reference_size: Tuple[int, int]
    candidate_size: Tuple[int, int]
    diff_regions: List[List[int]]  # bounding boxes [x, y, w, h]
    heatmap_url: Optional[str] = None
    overlay_url: Optional[str] = None


class HtmlDiffResult(BaseModel):
    text_similarity: float
    added_lines: List[str]
    removed_lines: List[str]
    changed_lines: List[Dict[str, str]]
    reference_char_count: int
    candidate_char_count: int
    structural_diff: Dict[str, Any]
    subject_match: Optional[bool] = None  # EML only
    from_match: Optional[bool] = None
    # Optional visual-diff fields populated when Playwright is available
    reference_render_url: Optional[str] = None
    candidate_render_url: Optional[str] = None
    visual_similarity_ssim: Optional[float] = None
    visual_pixel_diff_ratio: Optional[float] = None
    visual_overlay_url: Optional[str] = None


class GifFrameDiff(BaseModel):
    frame_index: int
    similarity_ssim: float
    pixel_diff_ratio: float


class GifDiffResult(BaseModel):
    reference_frame_count: int
    candidate_frame_count: int
    frame_count_match: bool
    average_similarity: float
    frame_diffs: List[GifFrameDiff]
    reference_duration_ms: int
    candidate_duration_ms: int


class BrandColor(BaseModel):
    hex: str
    rgb: Tuple[int, int, int]
    proportion: float


class BrandValidationResult(BaseModel):
    palette: List[BrandColor]
    approved_matches: List[str]
    unapproved_colors: List[str]
    dominant_hex: str


class ResponsiveDeviceIssue(BaseModel):
    code: str
    severity: str
    message: str


class ResponsiveDeviceResult(BaseModel):
    device: str
    width: int
    height: int
    kind: str
    passed: bool
    screenshot_url: Optional[str] = None
    viewport_width: Optional[int] = None
    scroll_width: Optional[int] = None
    horizontal_overflow_px: int = 0
    broken_image_count: int = 0
    small_text_count: int = 0
    clipped_count: int = 0
    network_error_count: int = 0
    issues: List[ResponsiveDeviceIssue] = Field(default_factory=list)


class ResponsiveQCResult(BaseModel):
    total_devices: int
    devices_passed: int
    devices_failed: int
    theme: str
    source_url: str
    duration_ms: float
    devices: List[ResponsiveDeviceResult]


class QCReport(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    comparison_type: ComparisonType
    passed: bool
    score: float  # 0..100
    summary: str
    narrative: str  # Human-readable long-form report
    issues: List[QCIssue] = Field(default_factory=list)
    reference_file: Optional[str] = None
    candidate_file: Optional[str] = None
    reference_url: Optional[str] = None
    candidate_url: Optional[str] = None
    result_payload: Dict[str, Any] = Field(default_factory=dict)
    duration_ms: float = 0.0
    batch_id: Optional[str] = None
    label: Optional[str] = None


class BatchRun(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    comparison_type: ComparisonType
    total: int
    passed: int
    failed: int
    average_score: float
    duration_ms: float
    report_ids: List[str]
