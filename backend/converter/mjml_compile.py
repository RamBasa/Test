"""Thin wrapper around the local MJML Node CLI.

Usage:
    compiled_html, errors = compile_mjml(mjml_str)

Returns the compiled HTML (possibly empty on hard failure) and a list of error
objects. MJML emits a `--noStdoutFileComment` comment by default which we strip.
"""
from __future__ import annotations

import subprocess
from pathlib import Path
from typing import List, Tuple

MJML_BIN = Path(__file__).parent.parent / "mjml_tools" / "node_modules" / ".bin" / "mjml"


def compile_mjml(mjml_text: str, timeout_s: int = 20) -> Tuple[str, List[str]]:
    if not MJML_BIN.exists():
        return "", [f"mjml binary not found at {MJML_BIN}"]
    try:
        proc = subprocess.run(
            [str(MJML_BIN), "-i", "-s", "--noStdoutFileComment"],
            input=mjml_text.encode("utf-8"),
            capture_output=True,
            timeout=timeout_s,
            check=False,
        )
    except subprocess.TimeoutExpired:
        return "", ["MJML compilation timed out"]
    except Exception as e:
        return "", [f"MJML subprocess error: {e}"]

    out = proc.stdout.decode("utf-8", errors="replace").strip()
    err = proc.stderr.decode("utf-8", errors="replace").strip()

    # Remove the stray "<!-- FILE: undefined -->" comment that MJML prints for
    # stdin input despite --noStdoutFileComment on some versions.
    if out.startswith("<!-- FILE:"):
        out = out.split("\n", 1)[1] if "\n" in out else ""

    errors: List[str] = []
    if proc.returncode != 0 and not out:
        errors.append(err or f"mjml exited with code {proc.returncode}")
    elif err:
        # Non-fatal warnings — include for visibility
        for line in err.splitlines():
            line = line.strip()
            if line:
                errors.append(line)
    return out, errors
