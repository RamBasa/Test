"""
Pluggable Vision-Language Model adapters.

Three small models are supported out of the box:

    * Qwen/Qwen2-VL-2B-Instruct   (default, ~4.5GB, 30-60s/img on CPU)
    * vikhyatk/moondream2          (~1.8GB, 3-5s/img)
    * HuggingFaceTB/SmolVLM-256M-Instruct  (~500MB, <2s/img)

Enable via environment variables:

    export QC_ENABLE_VLM=1
    export QC_VLM_MODEL=qwen | moondream | smolvlm
    # or pass an explicit HF id
    export QC_VLM_MODEL=Qwen/Qwen2-VL-2B-Instruct
"""
from __future__ import annotations

import logging
import os
from typing import Optional

logger = logging.getLogger(__name__)


MODEL_ALIASES = {
    "qwen": "Qwen/Qwen2-VL-2B-Instruct",
    "qwen2-vl": "Qwen/Qwen2-VL-2B-Instruct",
    "moondream": "vikhyatk/moondream2",
    "moondream2": "vikhyatk/moondream2",
    "smolvlm": "HuggingFaceTB/SmolVLM-256M-Instruct",
    "smolvlm-256m": "HuggingFaceTB/SmolVLM-256M-Instruct",
}


def _resolve_model(name: str) -> str:
    return MODEL_ALIASES.get(name.lower(), name)


class VisionLanguageAdapter:
    """Base interface for any local vision-language model."""

    name = "noop"

    def __init__(self):
        self.available = False

    def analyze(self, image_path: str, prompt: str) -> Optional[str]:
        return None


# ---------- helpers ----------
def _import_torch():
    try:
        import torch
        return torch
    except ImportError:
        return None


# ---------- adapters ----------
class HFTextImageAdapter(VisionLanguageAdapter):
    """Generic HuggingFace adapter using AutoModelForImageTextToText + AutoProcessor.

    Works for Qwen2-VL, SmolVLM, and most new chat-style VLMs that accept the
    standard messages API via processor.apply_chat_template.
    """

    name = "hf-generic"

    def __init__(self, model_name: str, force_cpu: bool = True, max_new_tokens: int = 320):
        super().__init__()
        self.model_name = _resolve_model(model_name)
        self.force_cpu = force_cpu
        self.max_new_tokens = max_new_tokens
        self._model = None
        self._processor = None
        self._torch = _import_torch()
        self.available = self._torch is not None

    def _load(self):
        if self._model is not None:
            return
        from transformers import AutoProcessor, AutoModelForImageTextToText

        logger.info("Loading VLM %s (this may take a while)…", self.model_name)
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
        logger.info("VLM %s loaded.", self.model_name)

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
                gen = self._model.generate(**inputs, max_new_tokens=self.max_new_tokens)
            trimmed = [out[len(inp):] for inp, out in zip(inputs.input_ids, gen)]
            out = self._processor.batch_decode(
                trimmed, skip_special_tokens=True, clean_up_tokenization_spaces=False
            )
            return (out[0] or "").strip() if out else None
        except Exception as exc:
            logger.exception("VLM %s analysis failed: %s", self.model_name, exc)
            return None


class MoondreamAdapter(VisionLanguageAdapter):
    """Lightweight adapter for vikhyatk/moondream2 (uses its custom API)."""

    name = "moondream"

    def __init__(self, model_name: str = "vikhyatk/moondream2"):
        super().__init__()
        self.model_name = _resolve_model(model_name)
        self._model = None
        self._torch = _import_torch()
        self.available = self._torch is not None

    def _load(self):
        if self._model is not None:
            return
        from transformers import AutoModelForCausalLM, AutoTokenizer

        logger.info("Loading Moondream %s…", self.model_name)
        self._model = AutoModelForCausalLM.from_pretrained(
            self.model_name, trust_remote_code=True, device_map="cpu"
        )
        self._tokenizer = AutoTokenizer.from_pretrained(self.model_name)
        logger.info("Moondream loaded.")

    def analyze(self, image_path: str, prompt: str) -> Optional[str]:
        if not self.available:
            return None
        try:
            from PIL import Image

            self._load()
            image = Image.open(image_path).convert("RGB")
            # Newer moondream exposes .query() directly; older uses encode_image+answer_question
            if hasattr(self._model, "query"):
                result = self._model.query(image, prompt)
                if isinstance(result, dict):
                    return str(result.get("answer", "")).strip()
                return str(result).strip()
            enc = self._model.encode_image(image)
            return self._model.answer_question(enc, prompt, self._tokenizer).strip()
        except Exception as exc:
            logger.exception("Moondream analysis failed: %s", exc)
            return None


def build_adapter() -> VisionLanguageAdapter:
    """Factory respecting QC_ENABLE_VLM + QC_VLM_MODEL env vars."""
    enabled = os.environ.get("QC_ENABLE_VLM", "0") == "1"
    if not enabled:
        return VisionLanguageAdapter()

    requested = os.environ.get("QC_VLM_MODEL", "qwen")
    resolved = _resolve_model(requested)

    if "moondream" in resolved.lower():
        return MoondreamAdapter(resolved)
    return HFTextImageAdapter(resolved)


# Backwards-compatible alias
QwenVLAdapter = HFTextImageAdapter
