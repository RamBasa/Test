"""Responsive QC — render an HTML / ZIP bundle on multiple device viewports and run layout checks."""
from __future__ import annotations

import asyncio
import concurrent.futures
import logging
import shutil
import tempfile
import time
import zipfile
from pathlib import Path
from typing import Dict, List, Optional, Tuple

logger = logging.getLogger(__name__)


# User-chosen device matrix. All dimensions are CSS px (logical).
DEVICES: List[Dict] = [
    {"name": "iPhone 13", "width": 390, "height": 844, "kind": "mobile"},
    {"name": "iPhone 14", "width": 390, "height": 844, "kind": "mobile"},
    {"name": "iPhone 15 Plus", "width": 430, "height": 932, "kind": "mobile"},
    {"name": "iPhone 16", "width": 393, "height": 852, "kind": "mobile"},
    {"name": "Samsung Galaxy S21", "width": 360, "height": 800, "kind": "mobile"},
    {"name": "Desktop", "width": 1440, "height": 900, "kind": "desktop"},
]


# Injected into the page after full load to gather QC signals.
_QC_JS = r"""
() => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const root = document.documentElement;
  const scrollWidth = Math.max(root.scrollWidth, document.body ? document.body.scrollWidth : 0);
  const scrollHeight = Math.max(root.scrollHeight, document.body ? document.body.scrollHeight : 0);

  const brokenImages = [];
  const allImgs = Array.from(document.images || []);
  for (const img of allImgs) {
    if (!img.complete || img.naturalWidth === 0) {
      brokenImages.push({
        src: img.currentSrc || img.src || "(no src)",
        alt: img.alt || "",
      });
    }
  }

  const smallText = [];
  const clipped = [];
  const all = document.body ? document.body.querySelectorAll("*") : [];
  const seenTextKeys = new Set();
  for (const el of all) {
    const rect = el.getBoundingClientRect();
    // Clipped: visible element whose right edge exceeds viewport by >2px
    const cs = window.getComputedStyle(el);
    const visible =
      cs.display !== "none" &&
      cs.visibility !== "hidden" &&
      parseFloat(cs.opacity || "1") > 0.05 &&
      rect.width > 0 &&
      rect.height > 0;
    if (visible && rect.right > vw + 2 && clipped.length < 20) {
      clipped.push({
        tag: el.tagName.toLowerCase(),
        id: el.id || null,
        classes: (el.className && typeof el.className === "string") ? el.className.slice(0, 60) : null,
        right: Math.round(rect.right),
        width: Math.round(rect.width),
        overflow_px: Math.round(rect.right - vw),
      });
    }
    // Text nodes with computed font-size < 10px
    if (el.childNodes && smallText.length < 20) {
      const fontSize = parseFloat(cs.fontSize || "0");
      if (fontSize > 0 && fontSize < 10) {
        for (const n of el.childNodes) {
          if (n.nodeType === 3) {
            const t = (n.textContent || "").trim();
            if (t.length > 0) {
              const key = t.slice(0, 30) + "@" + fontSize;
              if (!seenTextKeys.has(key)) {
                seenTextKeys.add(key);
                smallText.push({
                  tag: el.tagName.toLowerCase(),
                  font_px: fontSize,
                  sample: t.slice(0, 80),
                });
                break;
              }
            }
          }
        }
      }
    }
  }

  return {
    viewport_width: vw,
    viewport_height: vh,
    scroll_width: scrollWidth,
    scroll_height: scrollHeight,
    horizontal_overflow_px: Math.max(0, scrollWidth - vw),
    broken_images: brokenImages,
    small_text: smallText,
    clipped: clipped,
  };
}
"""


def _find_main_html(root: Path) -> Optional[Path]:
    # Prefer index.html, else any *.htm/*.html in shallowest directory
    for name in ("index.html", "index.htm"):
        direct = root / name
        if direct.exists():
            return direct
    candidates = sorted(
        [p for p in root.rglob("*.html")] + [p for p in root.rglob("*.htm")],
        key=lambda p: (len(p.parts), str(p).lower()),
    )
    return candidates[0] if candidates else None


def prepare_source(
    *,
    uploaded_path: Optional[Path] = None,
    uploaded_filename: Optional[str] = None,
    url: Optional[str] = None,
) -> Tuple[str, Optional[Path]]:
    """Return (target_url, extraction_dir_to_cleanup).

    - If `url` given → returns that URL, nothing to cleanup.
    - If uploaded is .zip → extracts into a temp dir, returns file:// URL to main HTML.
    - If uploaded is .html → returns file:// URL directly.
    """
    if url:
        return url, None
    if not uploaded_path:
        raise ValueError("No source provided. Pass either uploaded_path or url.")

    name = (uploaded_filename or uploaded_path.name).lower()
    if name.endswith(".zip"):
        extract_dir = Path(tempfile.mkdtemp(prefix="qc_responsive_"))
        with zipfile.ZipFile(uploaded_path, "r") as zf:
            zf.extractall(extract_dir)
        main = _find_main_html(extract_dir)
        if not main:
            shutil.rmtree(extract_dir, ignore_errors=True)
            raise ValueError("No .html file found inside the ZIP.")
        return f"file://{main.resolve()}", extract_dir
    if name.endswith(".html") or name.endswith(".htm") or name.endswith(".eml"):
        return f"file://{Path(uploaded_path).resolve()}", None
    raise ValueError(f"Unsupported file type: {name}")


async def _render_device(
    browser,
    target_url: str,
    device: Dict,
    theme: str,
    screenshot_path: Path,
) -> Dict:
    from playwright.async_api import Error as PWError

    context = await browser.new_context(
        viewport={"width": device["width"], "height": device["height"]},
        device_scale_factor=1,
        color_scheme=theme if theme in ("dark", "light") else "light",
    )
    page = await context.new_page()
    network_errors: List[Dict] = []
    page.on(
        "requestfailed",
        lambda req: network_errors.append(
            {"url": req.url, "failure": req.failure}
        ),
    )
    try:
        await page.goto(target_url, wait_until="networkidle", timeout=20000)
    except PWError as exc:
        logger.warning("goto failed on %s: %s", device["name"], exc)

    await page.wait_for_timeout(300)
    try:
        metrics = await page.evaluate(_QC_JS)
    except Exception as exc:
        logger.warning("QC JS failed on %s: %s", device["name"], exc)
        metrics = {
            "viewport_width": device["width"],
            "viewport_height": device["height"],
            "scroll_width": device["width"],
            "scroll_height": device["height"],
            "horizontal_overflow_px": 0,
            "broken_images": [],
            "small_text": [],
            "clipped": [],
        }
    try:
        await page.screenshot(path=str(screenshot_path), full_page=True)
    except Exception as exc:
        logger.warning("screenshot failed on %s: %s", device["name"], exc)
    await context.close()

    metrics["network_errors"] = network_errors[:20]
    metrics["network_error_count"] = len(network_errors)
    return metrics


async def _run_all(
    target_url: str,
    devices: List[Dict],
    theme: str,
    output_dir: Path,
    report_id: str,
) -> List[Dict]:
    from playwright.async_api import async_playwright

    results: List[Dict] = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(
            headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )
        try:
            for dev in devices:
                safe = dev["name"].replace(" ", "_").replace("/", "_")
                shot = output_dir / f"{report_id}_{safe}.png"
                metrics = await _render_device(browser, target_url, dev, theme, shot)
                metrics["device"] = dev
                metrics["screenshot_path"] = shot if shot.exists() else None
                results.append(metrics)
        finally:
            await browser.close()
    return results


def _run_in_thread(coro):
    def _runner():
        return asyncio.run(coro)

    try:
        asyncio.get_running_loop()
        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
            return pool.submit(_runner).result()
    except RuntimeError:
        return asyncio.run(coro)


def run_responsive_qc(
    *,
    output_dir: Path,
    report_id: str,
    uploaded_path: Optional[Path] = None,
    uploaded_filename: Optional[str] = None,
    url: Optional[str] = None,
    theme: str = "light",
    devices: Optional[List[Dict]] = None,
) -> Dict:
    """Main sync entry point. Returns a dict that matches ResponsiveQCResult."""
    devices = devices or DEVICES
    target_url, cleanup_dir = prepare_source(
        uploaded_path=uploaded_path,
        uploaded_filename=uploaded_filename,
        url=url,
    )
    start = time.time()
    try:
        raw_results = _run_in_thread(
            _run_all(target_url, devices, theme, output_dir, report_id)
        )
    finally:
        if cleanup_dir and cleanup_dir.exists():
            shutil.rmtree(cleanup_dir, ignore_errors=True)

    # Map to stable schema with per-device issues + pass flag
    per_device: List[Dict] = []
    total_passed = 0
    for r in raw_results:
        dev = r["device"]
        issues: List[Dict] = []
        if r.get("horizontal_overflow_px", 0) > 0:
            issues.append(
                {
                    "code": "RESP_HORIZONTAL_OVERFLOW",
                    "severity": "major",
                    "message": f"Horizontal overflow by {r['horizontal_overflow_px']}px (scroll width {r['scroll_width']} > viewport {r['viewport_width']}).",
                }
            )
        for b in r.get("broken_images", []):
            issues.append(
                {
                    "code": "RESP_BROKEN_IMAGE",
                    "severity": "critical",
                    "message": f"Broken image: {b.get('src')}",
                }
            )
        for c in r.get("clipped", [])[:10]:
            issues.append(
                {
                    "code": "RESP_CLIPPED_ELEMENT",
                    "severity": "major",
                    "message": f"<{c['tag']}> overflows right edge by {c['overflow_px']}px.",
                }
            )
        for t in r.get("small_text", [])[:10]:
            issues.append(
                {
                    "code": "RESP_SMALL_TEXT",
                    "severity": "minor",
                    "message": f"{t['font_px']:.1f}px text on <{t['tag']}>: \"{t['sample'][:60]}\"",
                }
            )

        passed = not any(i["severity"] in ("critical", "major") for i in issues)
        if passed:
            total_passed += 1

        shot = r.get("screenshot_path")
        per_device.append(
            {
                "device": dev["name"],
                "width": dev["width"],
                "height": dev["height"],
                "kind": dev["kind"],
                "passed": passed,
                "screenshot_url": (
                    f"/api/uploads/{Path(shot).name}" if shot else None
                ),
                "viewport_width": r.get("viewport_width"),
                "scroll_width": r.get("scroll_width"),
                "horizontal_overflow_px": r.get("horizontal_overflow_px", 0),
                "broken_image_count": len(r.get("broken_images", [])),
                "small_text_count": len(r.get("small_text", [])),
                "clipped_count": len(r.get("clipped", [])),
                "network_error_count": r.get("network_error_count", 0),
                "issues": issues,
            }
        )

    summary = {
        "total_devices": len(per_device),
        "devices_passed": total_passed,
        "devices_failed": len(per_device) - total_passed,
        "theme": theme,
        "source_url": target_url,
        "duration_ms": (time.time() - start) * 1000,
        "devices": per_device,
    }
    return summary
