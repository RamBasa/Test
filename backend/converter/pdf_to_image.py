"""PDF -> Image conversion using poppler (pdf2image)."""
from __future__ import annotations

import base64
import io
from dataclasses import dataclass
from typing import List

from pdf2image import convert_from_bytes
from PIL import Image


@dataclass
class PdfPage:
    index: int
    width: int
    height: int
    png_b64: str


def convert_pdf_to_images(pdf_bytes: bytes, dpi: int = 120, max_pages: int = 50) -> List[PdfPage]:
    pages: List[Image.Image] = convert_from_bytes(pdf_bytes, dpi=dpi, fmt="png", last_page=max_pages)
    result: List[PdfPage] = []
    for i, page in enumerate(pages):
        buf = io.BytesIO()
        page.save(buf, format="PNG", optimize=True)
        result.append(
            PdfPage(
                index=i,
                width=page.size[0],
                height=page.size[1],
                png_b64=base64.b64encode(buf.getvalue()).decode("ascii"),
            )
        )
    return result
