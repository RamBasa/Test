"""EML -> Image rendering using Playwright headless Chromium."""
from __future__ import annotations

import base64
import email
import html as html_mod
import os
from dataclasses import dataclass
from email import policy
from typing import List, Optional

# Set Playwright browsers path before importing playwright
os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", "/pw-browsers")

from playwright.async_api import async_playwright


@dataclass
class EmlResult:
    subject: str
    sender: str
    recipient: str
    date: str
    body_html: str  # sanitized HTML that we render
    png_b64: str
    width: int
    height: int
    attachments: List[str]


def _extract_body(msg) -> str:
    """Return the best HTML representation of the message body."""
    html_part: Optional[str] = None
    text_part: Optional[str] = None
    for part in msg.walk():
        ctype = part.get_content_type()
        if part.is_multipart():
            continue
        disp = str(part.get("Content-Disposition") or "")
        if "attachment" in disp.lower():
            continue
        try:
            payload = part.get_content()
        except Exception:
            try:
                payload = part.get_payload(decode=True)
                if isinstance(payload, bytes):
                    payload = payload.decode(part.get_content_charset() or "utf-8", errors="replace")
            except Exception:
                payload = ""
        if ctype == "text/html" and payload:
            html_part = payload
            break
        if ctype == "text/plain" and payload and not text_part:
            text_part = payload

    if html_part:
        return html_part
    if text_part:
        escaped = html_mod.escape(text_part)
        return (
            "<html><body style=\"font-family:-apple-system,Helvetica,Arial,sans-serif;"
            "padding:24px;white-space:pre-wrap;color:#111;\">"
            f"{escaped}</body></html>"
        )
    return "<html><body><em>(empty body)</em></body></html>"


def _wrap_with_meta(subject: str, sender: str, recipient: str, date: str, body: str) -> str:
    """Compose a pretty envelope + body shell for rendering."""
    return f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>{html_mod.escape(subject)}</title>
<style>
  html,body{{margin:0;padding:0;background:#FAFAFA;font-family:-apple-system,'Helvetica Neue',Arial,sans-serif;color:#0A0A0A;}}
  .envelope{{max-width:760px;margin:0 auto;padding:32px 24px;}}
  .meta{{border:1px solid #0A0A0A;background:#FFFFFF;padding:20px 24px;margin-bottom:0;}}
  .meta .row{{display:flex;gap:12px;font-size:13px;line-height:1.6;}}
  .meta .row .k{{font-family:'JetBrains Mono',monospace;color:#525252;text-transform:uppercase;letter-spacing:.12em;font-size:11px;min-width:72px;padding-top:2px;}}
  .meta .row .v{{flex:1;word-break:break-word;}}
  .subj{{font-size:22px;font-weight:800;margin:0 0 14px 0;letter-spacing:-.01em;}}
  .body-card{{border:1px solid #0A0A0A;border-top:none;background:#FFFFFF;padding:24px;}}
  .body-card img{{max-width:100%;height:auto;}}
</style></head>
<body>
  <div class="envelope">
    <div class="meta">
      <h1 class="subj">{html_mod.escape(subject or "(no subject)")}</h1>
      <div class="row"><div class="k">From</div><div class="v">{html_mod.escape(sender)}</div></div>
      <div class="row"><div class="k">To</div><div class="v">{html_mod.escape(recipient)}</div></div>
      <div class="row"><div class="k">Date</div><div class="v">{html_mod.escape(date)}</div></div>
    </div>
    <div class="body-card">{body}</div>
  </div>
</body></html>"""


async def convert_eml_to_image(eml_bytes: bytes, width: int = 860) -> EmlResult:
    msg = email.message_from_bytes(eml_bytes, policy=policy.default)
    subject = msg.get("Subject", "") or ""
    sender = msg.get("From", "") or ""
    recipient = msg.get("To", "") or ""
    date = msg.get("Date", "") or ""

    body_html = _extract_body(msg)
    full_html = _wrap_with_meta(subject, sender, recipient, date, body_html)

    attachments: List[str] = []
    for part in msg.walk():
        disp = str(part.get("Content-Disposition") or "")
        if "attachment" in disp.lower():
            fname = part.get_filename() or "attachment"
            attachments.append(fname)

    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--no-sandbox"])
        context = await browser.new_context(viewport={"width": width, "height": 900})
        page = await context.new_page()
        await page.set_content(full_html, wait_until="networkidle")
        await page.wait_for_timeout(250)
        # Get full scroll height for full-page screenshot
        dims = await page.evaluate(
            "({w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight})"
        )
        png_bytes = await page.screenshot(full_page=True, type="png")
        await browser.close()

    return EmlResult(
        subject=subject,
        sender=sender,
        recipient=recipient,
        date=date,
        body_html=body_html,
        png_b64=base64.b64encode(png_bytes).decode("ascii"),
        width=int(dims.get("w", width)),
        height=int(dims.get("h", 900)),
        attachments=attachments,
    )
