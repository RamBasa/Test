"""Rule-based QC report generator (offline, deterministic).

Converts structured comparison results into a Pass/Fail verdict, scored
issues list, and a human-readable narrative. Optionally enriches the
narrative with a Qwen2-VL response when the adapter is available.
"""
from __future__ import annotations

from typing import List, Optional

from .models import (
    BrandValidationResult,
    ComparisonType,
    GifDiffResult,
    HtmlDiffResult,
    ImageDiffResult,
    QCIssue,
    QCReport,
    ResponsiveQCResult,
    Severity,
)


# ---------- thresholds ----------
IMG_SSIM_PASS = 0.97
IMG_SSIM_WARN = 0.90
IMG_PIXEL_PASS = 0.02
IMG_PIXEL_WARN = 0.08

HTML_SIM_PASS = 0.98
HTML_SIM_WARN = 0.90

GIF_SIM_PASS = 0.95
GIF_SIM_WARN = 0.85


def _image_issues(result: ImageDiffResult) -> List[QCIssue]:
    issues: List[QCIssue] = []

    if result.reference_size != result.candidate_size:
        issues.append(
            QCIssue(
                code="IMG_SIZE_MISMATCH",
                title="Image dimensions differ",
                description=(
                    f"Reference is {result.reference_size[0]}x{result.reference_size[1]} "
                    f"but candidate is {result.candidate_size[0]}x{result.candidate_size[1]}. "
                    f"Images were resampled before comparison."
                ),
                severity=Severity.MAJOR,
            )
        )

    if result.similarity_ssim < IMG_SSIM_WARN:
        issues.append(
            QCIssue(
                code="IMG_LOW_SSIM",
                title="Structural similarity is low",
                description=f"SSIM score {result.similarity_ssim:.3f} is below the warning threshold ({IMG_SSIM_WARN:.2f}).",
                severity=Severity.CRITICAL,
            )
        )
    elif result.similarity_ssim < IMG_SSIM_PASS:
        issues.append(
            QCIssue(
                code="IMG_SSIM_WARN",
                title="Structural similarity below pass bar",
                description=f"SSIM score {result.similarity_ssim:.3f} is acceptable but not identical.",
                severity=Severity.MINOR,
            )
        )

    if result.pixel_diff_ratio > IMG_PIXEL_WARN:
        issues.append(
            QCIssue(
                code="IMG_HIGH_PIXEL_DRIFT",
                title="Large area of pixel changes",
                description=f"{result.pixel_diff_ratio * 100:.2f}% of pixels differ significantly.",
                severity=Severity.MAJOR,
            )
        )

    if result.phash_distance > 12:
        issues.append(
            QCIssue(
                code="IMG_PHASH_DRIFT",
                title="Perceptual hash drift",
                description=f"pHash hamming distance is {result.phash_distance}.",
                severity=Severity.MINOR,
            )
        )

    for i, box in enumerate(result.diff_regions[:10]):
        issues.append(
            QCIssue(
                code="IMG_DIFF_REGION",
                title=f"Diff region #{i + 1}",
                description=f"Bounding box at x={box[0]}, y={box[1]}, w={box[2]}, h={box[3]}.",
                severity=Severity.INFO,
                region=box,
            )
        )

    return issues


def _html_issues(result: HtmlDiffResult) -> List[QCIssue]:
    issues: List[QCIssue] = []
    if result.text_similarity < HTML_SIM_WARN:
        issues.append(
            QCIssue(
                code="HTML_TEXT_DRIFT",
                title="Visible text diverges significantly",
                description=f"Text similarity is {result.text_similarity:.3f}.",
                severity=Severity.CRITICAL,
            )
        )
    elif result.text_similarity < HTML_SIM_PASS:
        issues.append(
            QCIssue(
                code="HTML_TEXT_MINOR",
                title="Minor text differences detected",
                description=f"Text similarity is {result.text_similarity:.3f}.",
                severity=Severity.MINOR,
            )
        )

    tag_delta = result.structural_diff.get("tag_delta", {})
    if tag_delta:
        issues.append(
            QCIssue(
                code="HTML_STRUCTURE_DRIFT",
                title="DOM structure differs",
                description=f"{len(tag_delta)} HTML tag types have differing counts.",
                severity=Severity.MAJOR,
                meta={"tag_delta": tag_delta},
            )
        )

    if result.subject_match is False:
        issues.append(
            QCIssue(
                code="EML_SUBJECT_MISMATCH",
                title="Email subject differs",
                description="The Subject header does not match between the two emails.",
                severity=Severity.MAJOR,
            )
        )
    if result.from_match is False:
        issues.append(
            QCIssue(
                code="EML_FROM_MISMATCH",
                title="Email From header differs",
                description="The From header does not match between the two emails.",
                severity=Severity.MAJOR,
            )
        )

    if result.added_lines:
        issues.append(
            QCIssue(
                code="HTML_ADDED_TEXT",
                title=f"{len(result.added_lines)} lines added in candidate",
                description=(result.added_lines[0][:160] + "…") if result.added_lines else "",
                severity=Severity.MINOR,
            )
        )
    if result.removed_lines:
        issues.append(
            QCIssue(
                code="HTML_REMOVED_TEXT",
                title=f"{len(result.removed_lines)} lines removed from candidate",
                description=(result.removed_lines[0][:160] + "…") if result.removed_lines else "",
                severity=Severity.MINOR,
            )
        )
    return issues


def _gif_issues(result: GifDiffResult) -> List[QCIssue]:
    issues: List[QCIssue] = []
    if not result.frame_count_match:
        issues.append(
            QCIssue(
                code="GIF_FRAME_COUNT",
                title="Frame counts differ",
                description=(
                    f"Reference has {result.reference_frame_count} frames, "
                    f"candidate has {result.candidate_frame_count}."
                ),
                severity=Severity.MAJOR,
            )
        )
    if abs(result.reference_duration_ms - result.candidate_duration_ms) > 200:
        issues.append(
            QCIssue(
                code="GIF_DURATION",
                title="Animation duration differs",
                description=(
                    f"Reference runs {result.reference_duration_ms}ms vs candidate "
                    f"{result.candidate_duration_ms}ms."
                ),
                severity=Severity.MINOR,
            )
        )
    if result.average_similarity < GIF_SIM_WARN:
        issues.append(
            QCIssue(
                code="GIF_LOW_SIMILARITY",
                title="Average frame similarity is low",
                description=f"Average SSIM across matched frames is {result.average_similarity:.3f}.",
                severity=Severity.CRITICAL,
            )
        )
    elif result.average_similarity < GIF_SIM_PASS:
        issues.append(
            QCIssue(
                code="GIF_SIMILARITY_WARN",
                title="Frame similarity below pass bar",
                description=f"Average SSIM is {result.average_similarity:.3f}.",
                severity=Severity.MINOR,
            )
        )
    worst = sorted(result.frame_diffs, key=lambda d: d.similarity_ssim)[:3]
    for d in worst:
        if d.similarity_ssim < GIF_SIM_PASS:
            issues.append(
                QCIssue(
                    code="GIF_FRAME_DRIFT",
                    title=f"Frame {d.frame_index} drifted",
                    description=f"SSIM {d.similarity_ssim:.3f}.",
                    severity=Severity.INFO,
                )
            )
    return issues


def _brand_issues(result: BrandValidationResult) -> List[QCIssue]:
    issues: List[QCIssue] = []
    if result.unapproved_colors:
        issues.append(
            QCIssue(
                code="BRAND_UNAPPROVED_COLOR",
                title="Unapproved brand colors detected",
                description=f"Colors outside approved palette: {', '.join(result.unapproved_colors)}.",
                severity=Severity.MAJOR,
                meta={"unapproved": result.unapproved_colors},
            )
        )
    if not result.approved_matches:
        issues.append(
            QCIssue(
                code="BRAND_NO_MATCH",
                title="No approved brand colors detected",
                description="None of the dominant colors matched the approved palette.",
                severity=Severity.CRITICAL,
            )
        )
    return issues


_RESP_SEVERITY = {
    "critical": Severity.CRITICAL,
    "major": Severity.MAJOR,
    "minor": Severity.MINOR,
    "info": Severity.INFO,
}


def _responsive_issues(result: ResponsiveQCResult) -> List[QCIssue]:
    issues: List[QCIssue] = []
    for dev in result.devices:
        for i in dev.issues:
            issues.append(
                QCIssue(
                    code=i.code,
                    title=f"[{dev.device}] {i.code.replace('RESP_', '').replace('_', ' ').title()}",
                    description=f"{dev.device} ({dev.width}×{dev.height}): {i.message}",
                    severity=_RESP_SEVERITY.get(i.severity, Severity.MINOR),
                    meta={"device": dev.device, "width": dev.width, "height": dev.height},
                )
            )
    return issues


def _score(issues: List[QCIssue]) -> float:
    penalty = 0.0
    for i in issues:
        penalty += {
            Severity.CRITICAL: 30.0,
            Severity.MAJOR: 12.0,
            Severity.MINOR: 3.0,
            Severity.INFO: 0.2,
        }[i.severity]
    return max(0.0, min(100.0, 100.0 - penalty))


def _passed(issues: List[QCIssue]) -> bool:
    return not any(i.severity in (Severity.CRITICAL, Severity.MAJOR) for i in issues)


def _severity_counts(issues: List[QCIssue]):
    counts = {s.value: 0 for s in Severity}
    for i in issues:
        counts[i.severity.value] += 1
    return counts


def _narrative(ct: ComparisonType, passed: bool, score: float, issues: List[QCIssue], payload) -> str:
    verdict = "PASSED" if passed else "FAILED"
    counts = _severity_counts(issues)
    header = f"QC {verdict} — score {score:.1f}/100. "
    header += (
        f"Detected {counts['critical']} critical, {counts['major']} major, "
        f"{counts['minor']} minor, {counts['info']} informational items."
    )

    body_lines: List[str] = []
    if ct == ComparisonType.IMAGE and isinstance(payload, ImageDiffResult):
        body_lines.append(
            f"Structural similarity (SSIM): {payload.similarity_ssim:.3f}. "
            f"Pixel drift: {payload.pixel_diff_ratio * 100:.2f}%. "
            f"Perceptual hash distance: {payload.phash_distance}."
        )
        if payload.diff_regions:
            body_lines.append(
                f"Identified {len(payload.diff_regions)} distinct regions of visual change."
            )
    elif ct in (ComparisonType.HTML, ComparisonType.EML) and isinstance(payload, HtmlDiffResult):
        body_lines.append(
            f"Text similarity: {payload.text_similarity:.3f}. "
            f"{len(payload.added_lines)} lines added, {len(payload.removed_lines)} lines removed."
        )
        tag_delta = payload.structural_diff.get("tag_delta", {})
        if tag_delta:
            body_lines.append(
                f"DOM structure differs in {len(tag_delta)} tag types: "
                f"{', '.join(list(tag_delta.keys())[:8])}."
            )
    elif ct == ComparisonType.GIF and isinstance(payload, GifDiffResult):
        body_lines.append(
            f"Frames: {payload.reference_frame_count} vs {payload.candidate_frame_count}. "
            f"Average similarity: {payload.average_similarity:.3f}. "
            f"Duration: {payload.reference_duration_ms}ms vs {payload.candidate_duration_ms}ms."
        )
    elif ct == ComparisonType.BRAND and isinstance(payload, BrandValidationResult):
        body_lines.append(
            f"Dominant color: {payload.dominant_hex}. "
            f"{len(payload.approved_matches)} approved colors matched, "
            f"{len(payload.unapproved_colors)} unapproved colors observed."
        )
    elif ct in (
        ComparisonType.RESPONSIVE,
        ComparisonType.RESPONSIVE_EMAILER,
        ComparisonType.RESPONSIVE_HTML,
    ) and isinstance(payload, ResponsiveQCResult):
        body_lines.append(
            f"Rendered on {payload.total_devices} device viewports ({payload.theme} mode). "
            f"{payload.devices_passed} passed · {payload.devices_failed} failed."
        )
        for d in payload.devices:
            body_lines.append(
                f"  · {d.device} ({d.width}×{d.height}): "
                f"{'PASS' if d.passed else 'FAIL'}"
                f" — {len(d.issues)} issue(s), overflow {d.horizontal_overflow_px}px"
            )


    if issues:
        top = sorted(
            issues,
            key=lambda i: (
                [Severity.CRITICAL, Severity.MAJOR, Severity.MINOR, Severity.INFO].index(i.severity)
            ),
        )[:5]
        body_lines.append("Top findings:")
        for t in top:
            body_lines.append(f"  • [{t.severity.value.upper()}] {t.title} — {t.description}")
    else:
        body_lines.append("No issues detected. The candidate asset matches the reference.")

    return header + "\n\n" + "\n".join(body_lines)


def build_report(
    comparison_type: ComparisonType,
    payload,
    reference_file: Optional[str] = None,
    candidate_file: Optional[str] = None,
    vlm_narrative: Optional[str] = None,
    duration_ms: float = 0.0,
) -> QCReport:
    if comparison_type == ComparisonType.IMAGE:
        issues = _image_issues(payload)
    elif comparison_type in (ComparisonType.HTML, ComparisonType.EML):
        issues = _html_issues(payload)
    elif comparison_type == ComparisonType.GIF:
        issues = _gif_issues(payload)
    elif comparison_type == ComparisonType.BRAND:
        issues = _brand_issues(payload)
    elif comparison_type in (
        ComparisonType.RESPONSIVE,
        ComparisonType.RESPONSIVE_EMAILER,
        ComparisonType.RESPONSIVE_HTML,
    ):
        issues = _responsive_issues(payload)
    else:
        issues = []

    score = _score(issues)
    passed = _passed(issues)
    summary = f"{'PASS' if passed else 'FAIL'} · score {score:.1f} · {len(issues)} issue(s)"
    narrative = _narrative(comparison_type, passed, score, issues, payload)
    if vlm_narrative:
        narrative += "\n\n—— AI analysis ——\n" + vlm_narrative

    return QCReport(
        comparison_type=comparison_type,
        passed=passed,
        score=score,
        summary=summary,
        narrative=narrative,
        issues=issues,
        reference_file=reference_file,
        candidate_file=candidate_file,
        result_payload=payload.model_dump() if hasattr(payload, "model_dump") else {},
        duration_ms=duration_ms,
    )
