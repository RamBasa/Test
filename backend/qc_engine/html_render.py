"""Headless HTML → PNG rendering via Playwright (async, offline once browser cached)."""
from __future__ import annotations

import asyncio
import logging
import os
from pathlib import Path
from typing import Optional, Tuple

# Use system-installed Chromium cache if present
if not os.environ.get("PLAYWRIGHT_BROWSERS_PATH"):
    for candidate in ("/pw-browsers", "/root/.cache/ms-playwright"):
        if os.path.isdir(candidate):
            os.environ["PLAYWRIGHT_BROWSERS_PATH"] = candidate
            break

logger = logging.getLogger(__name__)


def _is_available() -> bool:
    try:
        from playwright.async_api import async_playwright  # noqa: F401
        return True
    except ImportError:
        return False


async def _render_async(
    html_path: Path,
    output_path: Path,
    viewport: Tuple[int, int],
    full_page: bool,
) -> Optional[Path]:
    from playwright.async_api import async_playwright

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(
                headless=True,
                args=["--no-sandbox", "--disable-dev-shm-usage"],
            )
            context = await browser.new_context(
                viewport={"width": viewport[0], "height": viewport[1]},
                device_scale_factor=1,
            )
            page = await context.new_page()
            await page.goto(
                f"file://{html_path}",
                wait_until="networkidle",
                timeout=20000,
            )
            await page.screenshot(path=str(output_path), full_page=full_page)
            await browser.close()
        return output_path
    except Exception as exc:
        logger.warning("HTML render failed: %s", exc)
        return None


def _run(coro):
    try:
        asyncio.get_running_loop()
        # We're in an async context — run in a separate thread
        import concurrent.futures

        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
            return pool.submit(asyncio.run, coro).result()
    except RuntimeError:
        return asyncio.run(coro)


def render_html_file(
    html_path: str | Path,
    output_path: str | Path,
    viewport: Tuple[int, int] = (1280, 800),
    full_page: bool = True,
) -> Optional[Path]:
    """
    Render an HTML document to a PNG screenshot. Returns the output path on
    success, None if Playwright is unavailable or rendering failed.
    Safe to call from both sync and async contexts.
    """
    if not _is_available():
        logger.info("playwright not installed; skipping render")
        return None
    html_path = Path(html_path).resolve()
    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    return _run(_render_async(html_path, output_path, viewport, full_page))


def render_eml_body(
    eml_path: str | Path,
    output_path: str | Path,
    viewport: Tuple[int, int] = (1280, 800),
) -> Optional[Path]:
    """Extract HTML body from an EML and render it."""
    import email
    from email import policy
    import tempfile

    raw = Path(eml_path).read_bytes()
    msg = email.message_from_bytes(raw, policy=policy.default)
    html_body = ""
    text_body = ""
    if msg.is_multipart():
        for part in msg.walk():
            if part.get_content_type() == "text/html" and not html_body:
                html_body = part.get_content()
            elif part.get_content_type() == "text/plain" and not text_body:
                text_body = part.get_content()
    else:
        payload = msg.get_content()
        if msg.get_content_type() == "text/html":
            html_body = payload
        else:
            text_body = payload
    if not html_body:
        html_body = f"<html><body><pre>{text_body}</pre></body></html>"

    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False) as f:
        f.write(html_body)
        tmp = f.name

    return render_html_file(tmp, output_path, viewport=viewport)
