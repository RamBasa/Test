"""Image vs Image comparison using OpenCV + SSIM + perceptual hash."""
from __future__ import annotations

from pathlib import Path
from typing import List, Tuple

import cv2
import imagehash
import numpy as np
from PIL import Image
from skimage.metrics import structural_similarity as ssim

from .models import ImageDiffResult


def _load_bgr(path: str | Path) -> np.ndarray:
    img = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if img is None:
        # Fallback via PIL (for webp/heic if supported)
        pil = Image.open(path).convert("RGB")
        img = cv2.cvtColor(np.array(pil), cv2.COLOR_RGB2BGR)
    return img


def _resize_to_match(ref: np.ndarray, cand: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
    h = max(ref.shape[0], cand.shape[0])
    w = max(ref.shape[1], cand.shape[1])
    if ref.shape[:2] != (h, w):
        ref = cv2.resize(ref, (w, h), interpolation=cv2.INTER_AREA)
    if cand.shape[:2] != (h, w):
        cand = cv2.resize(cand, (w, h), interpolation=cv2.INTER_AREA)
    return ref, cand


def _bounding_boxes(diff_mask: np.ndarray, min_area: int = 40) -> List[List[int]]:
    contours, _ = cv2.findContours(diff_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    boxes: List[List[int]] = []
    for c in contours:
        x, y, w, h = cv2.boundingRect(c)
        if w * h < min_area:
            continue
        boxes.append([int(x), int(y), int(w), int(h)])
    # Sort by area descending, keep top 50
    boxes.sort(key=lambda b: b[2] * b[3], reverse=True)
    return boxes[:50]


def compare_images(
    reference_path: str | Path,
    candidate_path: str | Path,
    output_dir: str | Path,
    report_id: str,
    diff_threshold: int = 30,
) -> ImageDiffResult:
    """Compute visual diff between two images and write heatmap + overlay artifacts."""
    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    ref_raw = _load_bgr(reference_path)
    cand_raw = _load_bgr(candidate_path)
    ref_size = (ref_raw.shape[1], ref_raw.shape[0])
    cand_size = (cand_raw.shape[1], cand_raw.shape[0])

    ref, cand = _resize_to_match(ref_raw, cand_raw)

    # SSIM on grayscale
    ref_gray = cv2.cvtColor(ref, cv2.COLOR_BGR2GRAY)
    cand_gray = cv2.cvtColor(cand, cv2.COLOR_BGR2GRAY)
    ssim_val, ssim_map = ssim(ref_gray, cand_gray, full=True)
    ssim_val = float(max(0.0, min(1.0, ssim_val)))

    # Absolute diff
    abs_diff = cv2.absdiff(ref, cand)
    diff_gray = cv2.cvtColor(abs_diff, cv2.COLOR_BGR2GRAY)
    _, thresh = cv2.threshold(diff_gray, diff_threshold, 255, cv2.THRESH_BINARY)
    thresh = cv2.dilate(thresh, np.ones((5, 5), np.uint8), iterations=2)

    pixel_diff_ratio = float(np.count_nonzero(thresh)) / float(thresh.size)

    # Perceptual hash
    ref_pil = Image.fromarray(cv2.cvtColor(ref, cv2.COLOR_BGR2RGB))
    cand_pil = Image.fromarray(cv2.cvtColor(cand, cv2.COLOR_BGR2RGB))
    phash_distance = int(imagehash.phash(ref_pil) - imagehash.phash(cand_pil))

    # Bounding boxes
    boxes = _bounding_boxes(thresh)

    # Build heatmap (red tint where different)
    heatmap = cand.copy()
    red_layer = np.zeros_like(cand)
    red_layer[:, :] = (255, 0, 255)  # magenta BGR
    mask_3c = cv2.merge([thresh, thresh, thresh])
    heatmap = np.where(mask_3c > 0, cv2.addWeighted(cand, 0.5, red_layer, 0.5, 0), cand)

    # Overlay with bounding boxes on candidate
    overlay = cand.copy()
    for x, y, w, h in boxes:
        cv2.rectangle(overlay, (x, y), (x + w, y + h), (255, 0, 255), 2)

    heatmap_path = output_dir / f"{report_id}_heatmap.png"
    overlay_path = output_dir / f"{report_id}_overlay.png"
    cv2.imwrite(str(heatmap_path), heatmap)
    cv2.imwrite(str(overlay_path), overlay)

    return ImageDiffResult(
        similarity_ssim=ssim_val,
        pixel_diff_ratio=pixel_diff_ratio,
        phash_distance=phash_distance,
        reference_size=ref_size,
        candidate_size=cand_size,
        diff_regions=boxes,
        heatmap_url=f"/api/uploads/{heatmap_path.name}",
        overlay_url=f"/api/uploads/{overlay_path.name}",
    )
