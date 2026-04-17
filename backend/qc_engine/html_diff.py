"""HTML / EML structural + text diff."""
from __future__ import annotations

import difflib
import email
import re
from email import policy
from pathlib import Path
from typing import Any, Dict, List, Tuple

from bs4 import BeautifulSoup

from .models import HtmlDiffResult


def _read_text(path: str | Path) -> str:
    raw = Path(path).read_bytes()
    for enc in ("utf-8", "latin-1", "cp1252"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="ignore")


def _parse_eml(path: str | Path) -> Tuple[str, Dict[str, str]]:
    """Extract HTML body + headers from an EML file."""
    raw = Path(path).read_bytes()
    msg = email.message_from_bytes(raw, policy=policy.default)
    meta = {
        "subject": str(msg.get("subject", "") or ""),
        "from": str(msg.get("from", "") or ""),
        "to": str(msg.get("to", "") or ""),
    }
    html_body = ""
    text_body = ""
    if msg.is_multipart():
        for part in msg.walk():
            ctype = part.get_content_type()
            if ctype == "text/html" and not html_body:
                html_body = part.get_content()
            elif ctype == "text/plain" and not text_body:
                text_body = part.get_content()
    else:
        payload = msg.get_content()
        if msg.get_content_type() == "text/html":
            html_body = payload
        else:
            text_body = payload
    body = html_body if html_body else f"<pre>{text_body}</pre>"
    return body, meta


def _extract_text(html: str) -> str:
    soup = BeautifulSoup(html, "lxml")
    for tag in soup(["script", "style"]):
        tag.decompose()
    text = soup.get_text("\n", strip=True)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text


def _tag_counts(html: str) -> Dict[str, int]:
    soup = BeautifulSoup(html, "lxml")
    counts: Dict[str, int] = {}
    for tag in soup.find_all(True):
        counts[tag.name] = counts.get(tag.name, 0) + 1
    return counts


def compare_html(
    reference_path: str | Path,
    candidate_path: str | Path,
    mode: str = "html",  # "html" or "eml"
) -> HtmlDiffResult:
    if mode == "eml":
        ref_html, ref_meta = _parse_eml(reference_path)
        cand_html, cand_meta = _parse_eml(candidate_path)
    else:
        ref_html = _read_text(reference_path)
        cand_html = _read_text(candidate_path)
        ref_meta = cand_meta = {}

    ref_text = _extract_text(ref_html)
    cand_text = _extract_text(cand_html)

    ratio = difflib.SequenceMatcher(None, ref_text, cand_text).ratio()

    ref_lines = ref_text.splitlines()
    cand_lines = cand_text.splitlines()
    differ = difflib.unified_diff(ref_lines, cand_lines, lineterm="", n=0)

    added: List[str] = []
    removed: List[str] = []
    changed: List[Dict[str, str]] = []
    for line in differ:
        if line.startswith("+") and not line.startswith("+++"):
            added.append(line[1:])
        elif line.startswith("-") and not line.startswith("---"):
            removed.append(line[1:])

    # Pair up adjacent add/remove as "changed"
    pair_count = min(len(added), len(removed))
    for i in range(pair_count):
        changed.append({"before": removed[i], "after": added[i]})

    ref_tags = _tag_counts(ref_html)
    cand_tags = _tag_counts(cand_html)
    all_tags = set(ref_tags) | set(cand_tags)
    tag_delta: Dict[str, Any] = {}
    for t in all_tags:
        r = ref_tags.get(t, 0)
        c = cand_tags.get(t, 0)
        if r != c:
            tag_delta[t] = {"reference": r, "candidate": c}

    subject_match: bool | None = None
    from_match: bool | None = None
    if mode == "eml":
        subject_match = ref_meta.get("subject") == cand_meta.get("subject")
        from_match = ref_meta.get("from") == cand_meta.get("from")

    return HtmlDiffResult(
        text_similarity=float(ratio),
        added_lines=added[:200],
        removed_lines=removed[:200],
        changed_lines=changed[:200],
        reference_char_count=len(ref_text),
        candidate_char_count=len(cand_text),
        structural_diff={
            "tag_delta": tag_delta,
            "reference_meta": ref_meta,
            "candidate_meta": cand_meta,
        },
        subject_match=subject_match,
        from_match=from_match,
    )
