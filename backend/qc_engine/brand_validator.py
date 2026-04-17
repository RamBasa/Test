"""Brand validation: dominant palette, approved/unapproved colors."""
from __future__ import annotations

from pathlib import Path
from typing import List, Optional

import cv2
import numpy as np

from .models import BrandColor, BrandValidationResult


def _rgb_to_hex(rgb):
    return "#{:02X}{:02X}{:02X}".format(*rgb)


def _hex_to_rgb(h: str):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def _color_distance(c1, c2):
    return float(np.sqrt(sum((a - b) ** 2 for a, b in zip(c1, c2))))


def extract_palette(image_path: str | Path, k: int = 6) -> List[BrandColor]:
    img = cv2.imread(str(image_path))
    if img is None:
        return []
    img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    h, w = img.shape[:2]
    # downsample for kmeans speed
    scale = min(1.0, 200.0 / max(h, w))
    small = cv2.resize(img, (int(w * scale), int(h * scale)))
    pixels = small.reshape(-1, 3).astype(np.float32)

    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0)
    _, labels, centers = cv2.kmeans(pixels, k, None, criteria, 3, cv2.KMEANS_PP_CENTERS)
    centers = centers.astype(int)
    labels = labels.flatten()
    counts = np.bincount(labels, minlength=k)
    total = counts.sum()

    palette = []
    for i in range(k):
        rgb = tuple(int(v) for v in centers[i])
        proportion = float(counts[i]) / float(total) if total else 0.0
        palette.append(
            BrandColor(hex=_rgb_to_hex(rgb), rgb=rgb, proportion=proportion)
        )
    palette.sort(key=lambda c: c.proportion, reverse=True)
    return palette


def validate_brand(
    image_path: str | Path,
    approved_hex: Optional[List[str]] = None,
    tolerance: float = 35.0,
) -> BrandValidationResult:
    palette = extract_palette(image_path)
    approved_hex = approved_hex or []
    approved_rgbs = [_hex_to_rgb(h) for h in approved_hex]
    matches: List[str] = []
    unapproved: List[str] = []

    for color in palette:
        if not approved_rgbs:
            continue
        closest = min(_color_distance(color.rgb, a) for a in approved_rgbs)
        if closest <= tolerance:
            matches.append(color.hex)
        elif color.proportion > 0.02:
            unapproved.append(color.hex)

    dominant = palette[0].hex if palette else "#000000"
    return BrandValidationResult(
        palette=palette,
        approved_matches=matches,
        unapproved_colors=unapproved,
        dominant_hex=dominant,
    )
