"""
Optional Qwen2-VL adapter for AI-powered narrative QC reports.

This module is LAZY-LOADED. The core QC engine works fully offline
without transformers/torch installed. To enable:

    pip install torch transformers accelerate qwen-vl-utils pillow
    export QC_ENABLE_VLM=1
    export QC_VLM_MODEL=Qwen/Qwen2-VL-2B-Instruct  # or a smaller alt

Then QCEngine will use QwenVLAdapter.generate() to enrich reports.
"""
from __future__ import annotations

import logging
import os
from typing import Optional

logger = logging.getLogger(__name__)


class VisionLanguageAdapter:
    """Base interface for any local vision-language model."""

    def __init__(self):
        self.available = False

    def analyze(self, image_path: str, prompt: str) -> Optional[str]:
        return None


class QwenVLAdapter(VisionLanguageAdapter):
    """Qwen2-VL-2B-Instruct adapter. Lazy loads on first use."""

    def __init__(self, model_name: Optional[str] = None, force_cpu: bool = True):
        super().__init__()
        self.model_name = model_name or os.environ.get(
            "QC_VLM_MODEL", "Qwen/Qwen2-VL-2B-Instruct"
        )
        self.force_cpu = force_cpu
        self._model = None
        self._processor = None
        self._torch = None
        try:
            import torch  # type: ignore

            self._torch = torch
            self.available = True
        except ImportError:
            logger.info("torch not available; QwenVLAdapter disabled")
            self.available = False

    def _load(self):
        if self._model is not None:
            return
        from transformers import (  # type: ignore
            AutoProcessor,
            AutoModelForImageTextToText,
        )

        logger.info("Loading Qwen2-VL model %s (this may take a while)", self.model_name)
        dtype = self._torch.float32 if self.force_cpu else self._torch.bfloat16
        self._model = AutoModelForImageTextToText.from_pretrained(
            self.model_name,
            torch_dtype=dtype,
            device_map="cpu" if self.force_cpu else "auto",
            trust_remote_code=True,
        )
        self._model.eval()
        self._processor = AutoProcessor.from_pretrained(
            self.model_name, trust_remote_code=True
        )

    def analyze(self, image_path: str, prompt: str) -> Optional[str]:
        if not self.available:
            return None
        try:
            from PIL import Image

            self._load()
            image = Image.open(image_path).convert("RGB")
            messages = [
                {
                    "role": "user",
                    "content": [
                        {"type": "image", "image": image},
                        {"type": "text", "text": prompt},
                    ],
                }
            ]
            text = self._processor.apply_chat_template(
                messages, tokenize=False, add_generation_prompt=True
            )
            inputs = self._processor(
                text=[text], images=[image], padding=True, return_tensors="pt"
            )
            with self._torch.no_grad():
                gen = self._model.generate(**inputs, max_new_tokens=256)
            trimmed = [out[len(inp):] for inp, out in zip(inputs.input_ids, gen)]
            out = self._processor.batch_decode(
                trimmed, skip_special_tokens=True, clean_up_tokenization_spaces=False
            )
            return out[0] if out else None
        except Exception as exc:
            logger.exception("Qwen VL analysis failed: %s", exc)
            return None


def build_adapter() -> VisionLanguageAdapter:
    """Factory respecting QC_ENABLE_VLM env flag."""
    enabled = os.environ.get("QC_ENABLE_VLM", "0") == "1"
    if not enabled:
        return VisionLanguageAdapter()  # no-op
    return QwenVLAdapter()
