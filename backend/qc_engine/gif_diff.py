"""GIF / animated motion comparison."""
from __future__ import annotations

from pathlib import Path
from typing import List

import cv2
import numpy as np
from PIL import Image, ImageSequence
from skimage.metrics import structural_similarity as ssim

from .models import GifDiffResult, GifFrameDiff


def _gif_frames(path: str | Path, max_frames: int = 120):
    img = Image.open(path)
    frames: List[np.ndarray] = []
    durations: List[int] = []
    for i, frame in enumerate(ImageSequence.Iterator(img)):
        if i >= max_frames:
            break
        rgb = frame.convert("RGB")
        frames.append(cv2.cvtColor(np.array(rgb), cv2.COLOR_RGB2BGR))
        durations.append(int(frame.info.get("duration", 0)))
    total_duration = sum(durations)
    return frames, total_duration


def compare_gifs(
    reference_path: str | Path,
    candidate_path: str | Path,
) -> GifDiffResult:
    ref_frames, ref_dur = _gif_frames(reference_path)
    cand_frames, cand_dur = _gif_frames(candidate_path)

    pair_count = min(len(ref_frames), len(cand_frames))
    diffs: List[GifFrameDiff] = []
    for i in range(pair_count):
        r = ref_frames[i]
        c = cand_frames[i]
        if r.shape != c.shape:
            c = cv2.resize(c, (r.shape[1], r.shape[0]))
        rg = cv2.cvtColor(r, cv2.COLOR_BGR2GRAY)
        cg = cv2.cvtColor(c, cv2.COLOR_BGR2GRAY)
        s, _ = ssim(rg, cg, full=True)
        abs_diff = cv2.absdiff(r, c)
        ratio = float(np.count_nonzero(abs_diff)) / float(abs_diff.size)
        diffs.append(
            GifFrameDiff(
                frame_index=i,
                similarity_ssim=float(max(0.0, min(1.0, s))),
                pixel_diff_ratio=ratio,
            )
        )

    avg_sim = float(np.mean([d.similarity_ssim for d in diffs])) if diffs else 0.0

    return GifDiffResult(
        reference_frame_count=len(ref_frames),
        candidate_frame_count=len(cand_frames),
        frame_count_match=len(ref_frames) == len(cand_frames),
        average_similarity=avg_sim,
        frame_diffs=diffs,
        reference_duration_ms=ref_dur,
        candidate_duration_ms=cand_dur,
    )
