import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import {
  Copy,
  Download,
  Play,
  Eye,
  Code,
  MediaImage,
  Xmark,
  DragHandGesture,
  Refresh,
  MagicWand,
  Accessibility,
  Undo,
  Redo,
  ArrowSeparateVertical,
  Pin,
} from "iconoir-react";
import Dropzone from "../components/Dropzone";
import { highlightHtml } from "../lib/highlight";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const MODES = { PREVIEW: "preview", CODE: "code", DIFF: "diff" };
const PRESETS = [
  { id: "universal", label: "Universal", hint: "Balanced. Works in most clients." },
  { id: "outlook", label: "Outlook", hint: "MSO conditional + mso-line-height-rule." },
  { id: "gmail", label: "Gmail", hint: "Strips <style>, inline-only." },
  { id: "yahoo", label: "Yahoo", hint: "border-collapse:separate fallback." },
];
const FORMATS = [
  { id: "html", label: "HTML" },
  { id: "mjml", label: "MJML" },
];

/* -------- Filename heuristics -------- */
const HERO_RX = /\b(hero|banner|cover|main|top|masthead)\b/i;
const LOGO_RX = /\b(logo|brand|mark|icon|wordmark)\b/i;
const FOOTER_RX = /\b(footer|bottom|signoff|signature|outro)\b/i;
const NUMBERED_RX =
  /\b(feature|product|card|item|col|column|tile|section)[-_ ]?(\d+)\b/i;

function stemOf(name) {
  return name.replace(/\.[^.]+$/, "").toLowerCase();
}

function autoLabelAssignments(slots, files) {
  /* Returns {slot_id: filename}. Never overwrites — caller merges on top of
     existing assignments. Strategy:
       1. footer* → last slot (bottom)
       2. hero/banner/cover/top → largest slot by area
       3. logo/brand → smallest slot (usually the logo is a small top element)
       4. feature-1|product-1|... → Nth middle slot (skipping hero/logo)
  */
  if (!slots?.length || !files?.length) return {};
  const out = {};
  const usedFiles = new Set();
  const usedSlots = new Set();

  const byArea = [...slots].sort((a, b) => b.w_pct * b.h_pct - a.w_pct * a.h_pct);
  const byY = [...slots].sort((a, b) => a.y_pct - b.y_pct);

  const take = (slotId, filename) => {
    if (!slotId || !filename) return;
    if (usedSlots.has(slotId) || usedFiles.has(filename)) return;
    out[slotId] = filename;
    usedSlots.add(slotId);
    usedFiles.add(filename);
  };

  // 1) footer → last slot
  const footer = files.find((f) => FOOTER_RX.test(stemOf(f.name)));
  if (footer) take(byY[byY.length - 1]?.id, footer.name);

  // 2) hero/banner → largest slot
  const hero = files.find((f) => HERO_RX.test(stemOf(f.name)));
  if (hero) take(byArea[0]?.id, hero.name);

  // 3) logo → smallest slot (if distinct from hero+footer)
  const logo = files.find((f) => LOGO_RX.test(stemOf(f.name)));
  if (logo) {
    const smallest = [...byArea]
      .reverse()
      .find((s) => !usedSlots.has(s.id));
    if (smallest) take(smallest.id, logo.name);
  }

  // 4) Numbered features → Nth remaining slot in Y-order
  const numbered = files
    .filter((f) => NUMBERED_RX.test(stemOf(f.name)))
    .map((f) => {
      const m = stemOf(f.name).match(NUMBERED_RX);
      return { file: f, idx: m ? Number(m[2]) : 0 };
    })
    .sort((a, b) => a.idx - b.idx);
  const remainingYSlots = byY.filter((s) => !usedSlots.has(s.id));
  numbered.forEach((n, i) => {
    const slot = remainingYSlots[i];
    if (slot) take(slot.id, n.file.name);
  });

  return out;
}

export default function ImageToEmailerPage() {
  const [file, setFile] = useState(null);
  const [depImages, setDepImages] = useState([]); // File[]
  const [containerWidth, setContainerWidth] = useState(600);
  const [preset, setPreset] = useState("universal");
  const [format, setFormat] = useState("html");

  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [assignments, setAssignmentsRaw] = useState({}); // {slot_id: filename}
  const [history, setHistory] = useState([{}]); // snapshots of assignments
  const [historyIdx, setHistoryIdx] = useState(0);
  const historyIdxRef = useRef(0);

  const [loading, setLoading] = useState(false);
  const [restyling, setRestyling] = useState(false);
  const [result, setResult] = useState(null);
  const [view, setView] = useState(MODES.PREVIEW);
  const [dragOverSlot, setDragOverSlot] = useState(null);
  const [armedFilename, setArmedFilename] = useState(null);
  const [srMessage, setSrMessage] = useState(""); // aria-live announcement

  // Queue mode: drops onto the raw image before analysis completes.
  const [pendingDrops, setPendingDrops] = useState([]); // [{id, filename, x_pct, y_pct}]

  // Diff view: restyled HTML cached per preset, + current left/right picks.
  const [diffLeft, setDiffLeft] = useState("outlook");
  const [diffRight, setDiffRight] = useState("gmail");
  const [restyleCache, setRestyleCache] = useState({}); // {preset: html}

  const iframeRef = useRef(null);
  const mainImageUrlRef = useRef(null);

  // Keep ref in sync with state
  useEffect(() => {
    historyIdxRef.current = historyIdx;
  }, [historyIdx]);

  // Any write to assignments via this helper gets an undo/redo snapshot.
  const setAssignments = useCallback(
    (updater) => {
      setAssignmentsRaw((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        if (JSON.stringify(prev) === JSON.stringify(next)) return prev;
        const currentIdx = historyIdxRef.current;
        setHistory((h) => {
          const truncated = h.slice(0, currentIdx + 1);
          truncated.push(next);
          const start = Math.max(0, truncated.length - 50);
          return truncated.slice(start);
        });
        setHistoryIdx(currentIdx + 1);
        return next;
      });
    },
    []
  );

  const canUndo = historyIdx > 0;
  const canRedo = historyIdx < history.length - 1;

  const undo = useCallback(() => {
    if (!canUndo) return;
    const nextIdx = historyIdx - 1;
    setHistoryIdx(nextIdx);
    setAssignmentsRaw(history[nextIdx] || {});
    setSrMessage("Undo.");
  }, [canUndo, historyIdx, history]);

  const redo = useCallback(() => {
    if (!canRedo) return;
    const nextIdx = historyIdx + 1;
    setHistoryIdx(nextIdx);
    setAssignmentsRaw(history[nextIdx] || {});
    setSrMessage("Redo.");
  }, [canRedo, historyIdx, history]);

  /* -------- Re-analyze every time the main file changes -------- */
  useEffect(() => {
    // Clean prior object URL
    if (mainImageUrlRef.current) {
      URL.revokeObjectURL(mainImageUrlRef.current);
      mainImageUrlRef.current = null;
    }
    if (!file) {
      setAnalysis(null);
      setAssignmentsRaw({});
      setHistory([{}]);
      setHistoryIdx(0);
      setResult(null);
      setArmedFilename(null);
      setPendingDrops([]);
      setRestyleCache({});
      return;
    }
    mainImageUrlRef.current = URL.createObjectURL(file);
    (async () => {
      setAnalyzing(true);
      setAnalysis(null);
      setAssignmentsRaw({});
      setHistory([{}]);
      setHistoryIdx(0);
      setResult(null);
      setArmedFilename(null);
      setPendingDrops([]);
      setRestyleCache({});
      try {
        const fd = new FormData();
        fd.append("file", file);
        const { data } = await axios.post(`${API}/convert/emailer/analyze`, fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        setAnalysis(data);
      } catch (e) {
        toast.error(e?.response?.data?.detail || "Analysis failed.");
      } finally {
        setAnalyzing(false);
      }
    })();
  }, [file]);

  /* -------- When analysis arrives, resolve any queued pendingDrops -------- */
  useEffect(() => {
    if (!analysis?.slots?.length || !pendingDrops.length) return;
    const slots = analysis.slots;
    const contains = (s, p) =>
      p.x_pct >= s.x_pct &&
      p.x_pct <= s.x_pct + s.w_pct &&
      p.y_pct >= s.y_pct &&
      p.y_pct <= s.y_pct + s.h_pct;
    const centerDist = (s, p) => {
      const cx = s.x_pct + s.w_pct / 2;
      const cy = s.y_pct + s.h_pct / 2;
      return Math.hypot(p.x_pct - cx, p.y_pct - cy);
    };
    const keepers = [];
    const resolvedAssignments = {};
    for (const drop of pendingDrops) {
      const hit =
        slots.find((s) => contains(s, drop)) ||
        slots
          .map((s) => ({ s, d: centerDist(s, drop) }))
          .sort((a, b) => a.d - b.d)
          .find((x) => x.d < 18)?.s;
      if (hit) {
        resolvedAssignments[hit.id] = drop.filename;
      } else {
        keepers.push(drop);
      }
    }
    if (Object.keys(resolvedAssignments).length) {
      setAssignments((prev) => ({ ...prev, ...resolvedAssignments }));
      setSrMessage(
        `Queue resolved: ${Object.keys(resolvedAssignments).length} assignment(s) from pre-analysis drops.`
      );
    }
    setPendingDrops(keepers);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysis]);

  /* -------- Dependent image management -------- */
  const addDepImages = useCallback((files) => {
    if (!files) return;
    const incoming = Array.from(files);
    setDepImages((prev) => {
      const seen = new Set(prev.map((f) => f.name));
      const merged = [...prev];
      for (const f of incoming) {
        if (!seen.has(f.name)) merged.push(f);
      }
      return merged;
    });
  }, []);

  const removeDep = useCallback((idx) => {
    setDepImages((prev) => {
      const removed = prev[idx];
      if (removed) {
        setAssignments((a) => {
          const next = { ...a };
          for (const k of Object.keys(next)) {
            if (next[k] === removed.name) delete next[k];
          }
          return next;
        });
        setArmedFilename((cur) => (cur === removed.name ? null : cur));
      }
      return prev.filter((_, i) => i !== idx);
    });
  }, []);

  /* -------- Auto-label: filename heuristics -------- */
  function handleAutoLabel() {
    if (!analysis?.slots?.length) {
      toast.error("No slots detected in this design.");
      return;
    }
    if (!depImages.length) {
      toast.error("Upload some dependent images first.");
      return;
    }
    const guesses = autoLabelAssignments(analysis.slots, depImages);
    if (!Object.keys(guesses).length) {
      toast.message("No filename patterns matched — drag images onto slots to assign.");
      return;
    }
    setAssignments((prev) => ({ ...guesses, ...prev })); // existing explicit wins
    const msg = `Auto-labeled ${Object.keys(guesses).length} slot(s) from filenames.`;
    toast.success(msg);
    setSrMessage(msg);
  }

  /* -------- Drag & drop: assign file -> slot -------- */
  const assignToSlot = useCallback((slotId, filename) => {
    if (!slotId || !filename) return;
    setAssignments((prev) => {
      const next = { ...prev };
      // If filename was assigned to another slot, swap it out.
      for (const k of Object.keys(next)) {
        if (next[k] === filename) delete next[k];
      }
      next[slotId] = filename;
      return next;
    });
    setSrMessage(`Assigned ${filename} to ${slotId}.`);
  }, []);

  const handleSlotDrop = (slotId, payload) => {
    if (!payload) return;
    if (payload.kind === "slot") {
      swapSlots(payload.value, slotId);
    } else if (payload.kind === "file") {
      assignToSlot(slotId, payload.value);
    }
    setDragOverSlot(null);
  };

  const clearSlot = (slotId) => {
    setAssignments((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
    setSrMessage(`Cleared ${slotId}.`);
  };

  // Click-to-arm: toggle armed state for a file chip
  const toggleArm = useCallback((filename) => {
    setArmedFilename((cur) => {
      const next = cur === filename ? null : filename;
      setSrMessage(
        next
          ? `${filename} armed. Click a slot or press Enter on one to assign.`
          : `Disarmed ${filename}.`
      );
      return next;
    });
  }, []);

  // Slot click/keyboard → if armed, assign; else noop.
  const handleSlotActivate = useCallback(
    (slotId) => {
      if (armedFilename) {
        assignToSlot(slotId, armedFilename);
        setArmedFilename(null);
      } else {
        setSrMessage("Pick up a dependent image first — click or focus a chip, then press Enter.");
      }
    },
    [armedFilename, assignToSlot]
  );

  // Global Escape to disarm + cmd/ctrl-Z undo, shift for redo
  useEffect(() => {
    const h = (e) => {
      if (e.key === "Escape" && armedFilename) {
        setArmedFilename(null);
        setSrMessage("Cancelled.");
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (key === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [armedFilename, undo, redo]);

  // Slot-to-slot swap: move/swap the filename from srcSlot onto destSlot.
  const swapSlots = useCallback(
    (srcSlotId, destSlotId) => {
      if (!srcSlotId || !destSlotId || srcSlotId === destSlotId) return;
      setAssignments((prev) => {
        const next = { ...prev };
        const srcFile = next[srcSlotId];
        if (!srcFile) return prev;
        const destFile = next[destSlotId];
        next[destSlotId] = srcFile;
        if (destFile) {
          next[srcSlotId] = destFile;
        } else {
          delete next[srcSlotId];
        }
        return next;
      });
      setSrMessage(`Moved ${srcSlotId} ↔ ${destSlotId}.`);
    },
    [setAssignments]
  );

  /* -------- Generate -------- */
  async function handleGenerate() {
    if (!file) {
      toast.error("Please drop the main design image first.");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("container_width", String(containerWidth));
      fd.append("preset", preset);
      fd.append("output_format", format);
      fd.append("slot_assignments", JSON.stringify(assignments));
      depImages.forEach((img) => fd.append("images", img, img.name));
      const { data } = await axios.post(
        `${API}/convert/image-to-emailer`,
        fd,
        { headers: { "Content-Type": "multipart/form-data" } }
      );
      setResult(data);
      // Seed the restyle cache with the current preset so the diff view
      // never re-fetches what we already have.
      setRestyleCache({ [data.preset]: data.html });
      toast.success(
        `Generated ${data.output_format.toUpperCase()} · ${data.preset} preset · ${data.slots_count} slot(s).`
      );
      if (data.mjml_errors?.length) {
        toast.warning(
          `MJML compile warnings: ${data.mjml_errors.slice(0, 2).join(" · ")}`
        );
      }
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Conversion failed.");
    } finally {
      setLoading(false);
    }
  }

  /* -------- Live preset swap (no regeneration) -------- */
  const applyPresetLive = useCallback(
    async (nextPreset) => {
      setPreset(nextPreset);
      if (!result?.html_universal) return; // pre-generation, just record the choice
      // Serve from cache when possible.
      if (restyleCache[nextPreset]) {
        setResult((prev) =>
          prev ? { ...prev, html: restyleCache[nextPreset], preset: nextPreset } : prev
        );
        return;
      }
      setRestyling(true);
      try {
        const { data } = await axios.post(`${API}/convert/emailer/restyle`, {
          html_universal: result.html_universal,
          preset: nextPreset,
        });
        setRestyleCache((c) => ({ ...c, [data.preset]: data.html }));
        setResult((prev) => (prev ? { ...prev, html: data.html, preset: data.preset } : prev));
      } catch (e) {
        toast.error(e?.response?.data?.detail || "Restyle failed.");
      } finally {
        setRestyling(false);
      }
    },
    [result, restyleCache]
  );

  /* -------- Diff view: fetch both presets on demand -------- */
  const fetchRestyled = useCallback(
    async (p) => {
      if (!result?.html_universal) return;
      if (restyleCache[p]) return;
      try {
        const { data } = await axios.post(`${API}/convert/emailer/restyle`, {
          html_universal: result.html_universal,
          preset: p,
        });
        setRestyleCache((c) => ({ ...c, [p]: data.html }));
      } catch (e) {
        toast.error(`Failed to restyle for ${p}.`);
      }
    },
    [result, restyleCache]
  );

  useEffect(() => {
    if (view !== MODES.DIFF || !result?.html_universal) return;
    if (!restyleCache[diffLeft]) fetchRestyled(diffLeft);
    if (!restyleCache[diffRight]) fetchRestyled(diffRight);
  }, [view, diffLeft, diffRight, result, restyleCache, fetchRestyled]);

  function handleCopy() {
    const code = result ? (format === "mjml" ? result.mjml : result.html) : "";
    if (!code) return;
    navigator.clipboard.writeText(code);
    toast.success(`${format.toUpperCase()} copied to clipboard.`);
  }

  function handleDownloadFile() {
    if (!result) return;
    const isMjml = format === "mjml";
    const code = isMjml ? result.mjml : result.html;
    const blob = new Blob([code], {
      type: isMjml ? "text/plain;charset=utf-8" : "text/html;charset=utf-8",
    });
    saveAs(blob, isMjml ? "template.mjml" : "index.html");
  }

  async function handleDownloadZip() {
    if (!result) return;
    const zip = new JSZip();
    const isMjml = format === "mjml";
    if (isMjml) {
      zip.file("template.mjml", result.mjml);
      // Pre-compiled HTML from our local MJML Node runtime — ready to send.
      if (result.mjml_compiled_html) {
        zip.file("compiled.html", result.mjml_compiled_html);
      }
      // Keep our direct table-based HTML as a convenience fallback.
      zip.file("index.html", result.html);
    } else {
      zip.file("index.html", result.html);
    }
    depImages.forEach((f) => zip.file(f.name, f));
    zip.file(
      "README.txt",
      "ConvertKit — Email Package\n\n" +
        `Preset:  ${result.preset}\n` +
        `Format:  ${result.output_format.toUpperCase()}\n` +
        `Slots:   ${result.slots_count}\n\n` +
        "Place this folder on your server. The HTML references image files by filename in the same folder.\n" +
        (isMjml
          ? "\nFiles:\n" +
            "  template.mjml  — editable MJML source\n" +
            (result.mjml_compiled_html
              ? "  compiled.html  — production HTML compiled from MJML (ready to send)\n"
              : "") +
            "  index.html     — direct table-based fallback\n"
          : "")
    );
    const blob = await zip.generateAsync({ type: "blob" });
    saveAs(blob, "emailer.zip");
  }

  const srcDoc = useMemo(() => {
    if (!result?.html) return "";
    let out = result.html;
    depImages.forEach((f) => {
      const url = URL.createObjectURL(f);
      const safe = f.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      out = out.replace(new RegExp(`src="${safe}"`, "g"), `src="${url}"`);
    });
    return out;
  }, [result, depImages]);

  const codeText = result ? (format === "mjml" ? result.mjml : result.html) : "";
  const highlighted = useMemo(() => (codeText ? highlightHtml(codeText) : ""), [codeText]);

  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-[380px_1fr] min-h-[calc(100vh-64px)]"
      data-testid="image-emailer-page"
    >
      {/* aria-live announcement for screen-reader users */}
      <div
        className="sr-only"
        aria-live="polite"
        aria-atomic="true"
        data-testid="emailer-aria-live"
      >
        {srMessage}
      </div>

      {/* --------------- Control column --------------- */}
      <section className="border-r border-[var(--text-primary)] p-6 bg-[var(--bg-surface)] flex flex-col gap-5 overflow-y-auto">
        <div>
          <div className="overline mb-1">Module 04</div>
          <h1 className="text-2xl font-black tracking-tighter leading-none">
            IMAGE → EMAILER
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-3">
            Table-based, email-client safe HTML. Drag (or click-to-arm) images onto the
            detected slots for pixel-perfect control. Output as HTML or MJML.
          </p>
        </div>

        {/* Main design */}
        <div className="flex flex-col gap-2">
          <span className="overline">Main Design</span>
          <Dropzone
            accept={{ "image/*": [".png", ".jpg", ".jpeg", ".webp"] }}
            maxSize={12 * 1024 * 1024}
            onFile={setFile}
            file={file}
            label="Drop design PNG / JPG"
            hint="This screenshot drives the layout."
            testId="emailer-dropzone"
          />
          {analyzing && <div className="ck-progress mt-1" data-testid="analyzing-progress" />}
          {analysis && (
            <div className="mono text-[11px] text-[var(--text-secondary)]">
              Detected · {analysis.slots.length} slot(s) · {analysis.blocks_count} text block(s)
            </div>
          )}
        </div>

        {/* Dependent images */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="overline">Dependent Images</span>
            <div className="flex items-center gap-1.5">
              {depImages.length > 0 && (
                <span className="mono text-[11px] text-[var(--text-secondary)]">
                  {depImages.length} file(s)
                </span>
              )}
              <button
                type="button"
                onClick={undo}
                disabled={!canUndo}
                className="mono text-[10px] font-bold flex items-center gap-1 border border-[var(--text-primary)] px-2 py-1 hover:bg-[var(--text-primary)] hover:text-white disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-[var(--text-primary)] transition-colors"
                data-testid="undo-btn"
                title="Undo (Ctrl/Cmd+Z)"
                aria-label="Undo last slot assignment change"
              >
                <Undo width={11} height={11} strokeWidth={1.8} />
                UNDO
              </button>
              <button
                type="button"
                onClick={redo}
                disabled={!canRedo}
                className="mono text-[10px] font-bold flex items-center gap-1 border border-[var(--text-primary)] px-2 py-1 hover:bg-[var(--text-primary)] hover:text-white disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-[var(--text-primary)] transition-colors"
                data-testid="redo-btn"
                title="Redo (Ctrl/Cmd+Shift+Z)"
                aria-label="Redo slot assignment change"
              >
                <Redo width={11} height={11} strokeWidth={1.8} />
                REDO
              </button>
              <button
                type="button"
                onClick={handleAutoLabel}
                disabled={!analysis?.slots?.length || !depImages.length}
                className="mono text-[10px] font-bold flex items-center gap-1 border border-[var(--text-primary)] px-2 py-1 hover:bg-[var(--text-primary)] hover:text-white disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-[var(--text-primary)] transition-colors"
                data-testid="auto-label-btn"
                title="Guess slot mapping from filenames (hero, logo, footer, feature-1, …)"
              >
                <MagicWand width={11} height={11} strokeWidth={1.8} />
                AUTO-LABEL
              </button>
            </div>
          </div>
          <MultiDropzone onFiles={addDepImages} />

          {armedFilename && (
            <div
              className="flex items-center justify-between gap-2 border border-[var(--ck-accent)] bg-[rgba(0,47,167,0.08)] px-3 py-2"
              data-testid="armed-banner"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Accessibility width={14} height={14} strokeWidth={1.8} className="shrink-0" />
                <span className="mono text-[11px] truncate">
                  <b>{armedFilename}</b> armed — click a slot (or focus + Enter) to assign.
                </span>
              </div>
              <button
                type="button"
                onClick={() => toggleArm(armedFilename)}
                className="mono text-[10px] underline underline-offset-2"
                data-testid="disarm-btn"
              >
                CANCEL (Esc)
              </button>
            </div>
          )}

          {depImages.length > 0 && (
            <ul className="flex flex-col gap-1.5" data-testid="dep-image-list">
              {depImages.map((f, idx) => {
                const assignedTo = Object.entries(assignments || {}).find(
                  ([, v]) => v === f.name
                )?.[0];
                const armed = armedFilename === f.name;
                return (
                  <li
                    key={`${f.name}-${idx}`}
                    className={[
                      "flex items-center justify-between border bg-white px-3 py-2 transition-colors",
                      armed
                        ? "border-[var(--ck-accent)] bg-[rgba(0,47,167,0.08)]"
                        : "border-[var(--text-primary)] hover:bg-[var(--bg-main)]",
                    ].join(" ")}
                    data-testid={`dep-image-chip-${idx}`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleArm(f.name)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          toggleArm(f.name);
                        }
                      }}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/x-ck-image", f.name);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      className="flex items-center gap-2 min-w-0 cursor-pointer text-left"
                      data-testid={`arm-chip-${idx}`}
                      aria-pressed={armed}
                      aria-label={`${f.name}, ${
                        armed ? "armed" : "press Enter to arm"
                      }${assignedTo ? `, currently assigned to ${assignedTo}` : ""}`}
                    >
                      <DragHandGesture
                        width={14}
                        height={14}
                        strokeWidth={1.6}
                        className="shrink-0"
                      />
                      <MediaImage width={14} height={14} strokeWidth={1.6} className="shrink-0" />
                      <span
                        className="mono text-xs truncate"
                        title={f.name}
                        data-testid={`dep-image-name-${idx}`}
                      >
                        {f.name}
                      </span>
                      {assignedTo && (
                        <span className="mono text-[10px] border border-[var(--ck-accent)] text-[var(--ck-accent)] px-1.5">
                          {assignedTo.toUpperCase()}
                        </span>
                      )}
                      {armed && (
                        <span className="mono text-[10px] bg-[var(--ck-accent)] text-white px-1.5">
                          ARMED
                        </span>
                      )}
                      <span className="mono text-[10px] text-[var(--text-secondary)]">
                        {(f.size / 1024).toFixed(0)}KB
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeDep(idx)}
                      className="text-[var(--text-secondary)] hover:text-[var(--ck-danger)] shrink-0"
                      data-testid={`remove-dep-${idx}`}
                      aria-label={`Remove ${f.name}`}
                    >
                      <Xmark width={14} height={14} strokeWidth={2} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="text-[11px] text-[var(--text-secondary)] mt-1">
            Two ways to assign: <b>drag</b> a file onto a slot, or <b>click to arm</b> then click a
            slot. Keyboard: Tab to a chip, Enter to arm, Tab to a slot, Enter to drop.
          </p>
        </div>

        {/* Preset */}
        <div className="flex flex-col gap-2">
          <label className="overline">Client Preset {restyling && "· restyling…"}</label>
          <div className="grid grid-cols-2 gap-0 border border-[var(--text-primary)]" data-testid="preset-group">
            {PRESETS.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPresetLive(p.id)}
                disabled={restyling}
                title={p.hint}
                className={[
                  "text-[11px] font-bold tracking-[0.08em] uppercase py-2 px-2 transition-colors",
                  i % 2 === 0 ? "border-r border-[var(--text-primary)]" : "",
                  i < 2 ? "border-b border-[var(--text-primary)]" : "",
                  preset === p.id
                    ? "bg-[var(--ck-accent)] text-white"
                    : "bg-white text-[var(--text-primary)] hover:bg-[var(--bg-main)]",
                  restyling ? "opacity-70 cursor-wait" : "",
                ].join(" ")}
                data-testid={`preset-${p.id}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <span className="mono text-[11px] text-[var(--text-secondary)]">
            {PRESETS.find((p) => p.id === preset)?.hint}
          </span>
        </div>

        {/* Format */}
        <div className="flex flex-col gap-2">
          <label className="overline">Output Format</label>
          <div className="grid grid-cols-2 gap-0 border border-[var(--text-primary)]" data-testid="format-group">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFormat(f.id)}
                className={[
                  "text-[11px] font-bold tracking-[0.08em] uppercase py-2 px-2 transition-colors",
                  f.id === "html" ? "border-r border-[var(--text-primary)]" : "",
                  format === f.id
                    ? "bg-[var(--text-primary)] text-white"
                    : "bg-white text-[var(--text-primary)] hover:bg-[var(--bg-main)]",
                ].join(" ")}
                data-testid={`format-${f.id}`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Width */}
        <div className="flex flex-col gap-2">
          <label className="overline" htmlFor="cwidth-slider">
            Container Width
          </label>
          <input
            id="cwidth-slider"
            type="range"
            min="320"
            max="900"
            step="10"
            value={containerWidth}
            onChange={(e) => setContainerWidth(Number(e.target.value))}
            className="ck-slider"
            data-testid="container-width-slider"
          />
          <div className="flex items-center justify-between mono text-[11px] text-[var(--text-secondary)]">
            <span>320</span>
            <span data-testid="container-width-value">{containerWidth}px</span>
            <span>900</span>
          </div>
        </div>

        <button
          onClick={handleGenerate}
          disabled={!file || loading || analyzing}
          className="ck-btn accent"
          data-testid="generate-emailer-btn"
        >
          <Play width={14} height={14} strokeWidth={2} />
          {loading ? "GENERATING…" : `GENERATE ${format.toUpperCase()}`}
        </button>

        {loading && <div className="ck-progress" data-testid="progress-bar" />}
      </section>

      {/* --------------- Preview / code column --------------- */}
      <section className="flex flex-col h-full min-h-[520px]" data-testid="emailer-output">
        {/* Slot-mapping canvas shown before generation */}
        {analysis && !result && (
          <SlotMappingCanvas
            analysis={analysis}
            assignments={assignments}
            depImages={depImages}
            dragOverSlot={dragOverSlot}
            onDragOverSlot={setDragOverSlot}
            onDropOnSlot={handleSlotDrop}
            onClearSlot={clearSlot}
            onActivateSlot={handleSlotActivate}
            armedFilename={armedFilename}
          />
        )}

        {result && (
          <>
            <div className="flex items-center justify-between border-b border-[var(--text-primary)] bg-[var(--bg-surface)] px-5 py-3 flex-wrap gap-2">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-0 border border-[var(--text-primary)]">
                  <button
                    onClick={() => setView(MODES.PREVIEW)}
                    className={`flex items-center gap-2 px-4 py-1.5 text-xs font-bold transition-colors ${
                      view === MODES.PREVIEW
                        ? "bg-[var(--text-primary)] text-white"
                        : "bg-white text-[var(--text-primary)]"
                    }`}
                    data-testid="emailer-preview-btn"
                  >
                    <Eye width={13} height={13} strokeWidth={1.8} /> PREVIEW
                  </button>
                  <button
                    onClick={() => setView(MODES.CODE)}
                    className={`flex items-center gap-2 px-4 py-1.5 text-xs font-bold transition-colors border-l border-[var(--text-primary)] ${
                      view === MODES.CODE
                        ? "bg-[var(--text-primary)] text-white"
                        : "bg-white text-[var(--text-primary)]"
                    }`}
                    data-testid="emailer-code-btn"
                  >
                    <Code width={13} height={13} strokeWidth={1.8} /> CODE
                  </button>
                </div>
                <div className="mono text-[11px] text-[var(--text-secondary)]">
                  {result.preset.toUpperCase()} · {result.output_format.toUpperCase()} ·{" "}
                  {result.slots_count} slot(s)
                </div>
                <button
                  onClick={() => setResult(null)}
                  className="mono text-[11px] flex items-center gap-1 border border-[var(--text-primary)] px-2 py-1 hover:bg-[var(--bg-main)]"
                  data-testid="back-to-mapping-btn"
                  title="Back to slot mapping"
                >
                  <Refresh width={11} height={11} strokeWidth={1.8} /> REMAP
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={handleCopy}
                  disabled={!result}
                  className="ck-btn secondary"
                  data-testid="emailer-copy-btn"
                >
                  <Copy width={13} height={13} strokeWidth={1.8} /> COPY{" "}
                  {format.toUpperCase()}
                </button>
                <button
                  onClick={handleDownloadFile}
                  disabled={!result}
                  className="ck-btn secondary"
                  data-testid="emailer-download-html-btn"
                >
                  <Download width={13} height={13} strokeWidth={1.8} />{" "}
                  {format === "mjml" ? ".MJML" : ".HTML"}
                </button>
                <button
                  onClick={handleDownloadZip}
                  disabled={!result}
                  className="ck-btn"
                  data-testid="emailer-download-zip-btn"
                >
                  <Download width={13} height={13} strokeWidth={1.8} /> .ZIP + IMAGES
                </button>
              </div>
            </div>

            <div className="flex-1 relative min-h-[420px]">
              {view === MODES.PREVIEW ? (
                <div
                  className="w-full h-full bg-[var(--bg-main)] flex items-center justify-center p-6"
                  data-testid="emailer-preview-frame"
                >
                  <iframe
                    ref={iframeRef}
                    title="email-preview"
                    srcDoc={srcDoc}
                    className="w-full h-full min-h-[420px] bg-white border border-[var(--text-primary)]"
                  />
                </div>
              ) : (
                <div className="w-full h-full bg-[#0A0A0A] overflow-auto">
                  <div className="flex items-center justify-between px-5 py-2 border-b border-[#262626]">
                    <span className="mono text-[11px] text-[#A3A3A3]">
                      {format === "mjml" ? "template.mjml" : "index.html (email-safe)"}
                    </span>
                    <span className="mono text-[11px] text-[#525252]">
                      {codeText.length} chars
                    </span>
                  </div>
                  <pre
                    className="ck-code p-5 whitespace-pre-wrap break-words"
                    data-testid="emailer-code-pane"
                    dangerouslySetInnerHTML={{ __html: highlighted }}
                  />
                </div>
              )}
            </div>
          </>
        )}

        {!analysis && !result && <InitialEmptyState loading={analyzing} />}
      </section>
    </div>
  );
}

/* -------- Slot mapping canvas (drag + keyboard target overlay) -------- */
function SlotMappingCanvas({
  analysis,
  assignments,
  depImages,
  dragOverSlot,
  onDragOverSlot,
  onDropOnSlot,
  onClearSlot,
  onActivateSlot,
  armedFilename,
}) {
  return (
    <div className="flex-1 relative bg-[var(--bg-main)] p-6 overflow-auto" data-testid="slot-canvas">
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <span className="overline">Step 2 · Map Images to Slots</span>
        <span className="mono text-[11px] text-[var(--text-secondary)]">
          Drag a chip onto a slot · drag slot-to-slot to swap · click chip (Enter) to arm, then
          click a slot · Ctrl/Cmd-Z to undo
          {armedFilename ? ` · ${armedFilename} ARMED` : ""}
        </span>
      </div>

      <div className="relative mx-auto w-full max-w-3xl border border-[var(--text-primary)] bg-white">
        <img
          src={`data:image/png;base64,${analysis.preview_b64}`}
          alt="Uploaded design"
          className="block w-full h-auto select-none pointer-events-none"
          data-testid="slot-canvas-image"
        />
        {analysis.slots.map((s) => {
          const active = dragOverSlot === s.id;
          const filename = assignments[s.id];
          return (
            <button
              key={s.id}
              type="button"
              role="button"
              tabIndex={0}
              draggable={!!filename}
              aria-label={
                filename
                  ? `${s.id}, currently ${filename}, drag to another slot to swap, or press Enter to replace with armed image`
                  : `${s.id}, empty, press Enter to drop armed image`
              }
              onClick={() => onActivateSlot(s.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onActivateSlot(s.id);
                }
              }}
              onDragStart={(e) => {
                if (!filename) {
                  e.preventDefault();
                  return;
                }
                e.dataTransfer.setData("text/x-ck-slot", s.id);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (dragOverSlot !== s.id) onDragOverSlot(s.id);
              }}
              onDragLeave={() => onDragOverSlot(null)}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const slotId = e.dataTransfer.getData("text/x-ck-slot");
                const fileName = e.dataTransfer.getData("text/x-ck-image");
                if (slotId) {
                  onDropOnSlot(s.id, { kind: "slot", value: slotId });
                } else if (fileName && depImages.some((f) => f.name === fileName)) {
                  onDropOnSlot(s.id, { kind: "file", value: fileName });
                }
              }}
              className={[
                "absolute border-2 flex items-center justify-center text-center transition-colors cursor-pointer",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ck-accent)] focus-visible:ring-offset-0",
                active
                  ? "border-[var(--ck-accent)] bg-[rgba(0,47,167,0.15)]"
                  : filename
                  ? "border-solid border-[var(--ck-accent)] bg-[rgba(0,47,167,0.08)]"
                  : armedFilename
                  ? "border-dashed border-[var(--ck-accent)] bg-[rgba(0,47,167,0.04)] hover:bg-[rgba(0,47,167,0.12)]"
                  : "border-dashed border-[var(--text-primary)] bg-[rgba(255,255,255,0.5)] hover:bg-[rgba(0,47,167,0.05)]",
              ].join(" ")}
              style={{
                left: `${s.x_pct}%`,
                top: `${s.y_pct}%`,
                width: `${s.w_pct}%`,
                height: `${s.h_pct}%`,
                padding: 0,
              }}
              data-testid={`slot-target-${s.id}`}
            >
              <span className="flex flex-col items-center gap-1 px-2">
                <span className="mono text-[11px] font-bold bg-[var(--text-primary)] text-white px-2 py-0.5">
                  {s.id.toUpperCase()}
                </span>
                {filename ? (
                  <span className="flex items-center gap-1 bg-white border border-[var(--text-primary)] px-2 py-0.5">
                    <span
                      className="mono text-[10px] max-w-[140px] truncate"
                      title={filename}
                      data-testid={`slot-filename-${s.id}`}
                    >
                      {filename}
                    </span>
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onClearSlot(s.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          e.stopPropagation();
                          onClearSlot(s.id);
                        }
                      }}
                      className="text-[var(--text-secondary)] hover:text-[var(--ck-danger)] inline-flex items-center cursor-pointer focus:outline-none focus-visible:text-[var(--ck-danger)]"
                      aria-label={`Clear ${s.id}`}
                      data-testid={`clear-slot-${s.id}`}
                    >
                      <Xmark width={10} height={10} strokeWidth={2.2} />
                    </span>
                  </span>
                ) : (
                  <span className="mono text-[10px] text-[var(--text-primary)] bg-white px-1.5 py-0.5 border border-[var(--text-primary)]">
                    {armedFilename ? "DROP HERE" : "DROP IMAGE"}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {analysis.slots.length === 0 && (
        <div className="mt-4 mono text-[11px] text-[var(--text-secondary)]">
          No image slots detected in this design. Upload dependent images anyway — they will be
          appended as full-width trailing rows.
        </div>
      )}
    </div>
  );
}

function MultiDropzone({ onFiles }) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);

  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files).filter((f) =>
      f.type.startsWith("image/")
    );
    if (files.length) onFiles(files);
  }

  return (
    <div
      className={`ck-dropzone py-6 ${dragging ? "active" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      onClick={() => inputRef.current?.click()}
      data-testid="dep-images-dropzone"
    >
      <div className="flex flex-col items-center gap-2">
        <MediaImage width={22} height={22} strokeWidth={1.5} />
        <div className="overline">Drop image(s)</div>
        <div className="text-xs text-[var(--text-secondary)]">
          PNG / JPG · multiple allowed · referenced by filename
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        data-testid="dep-images-input"
        onChange={(e) => onFiles(e.target.files)}
      />
    </div>
  );
}

function InitialEmptyState({ loading }) {
  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6">
        <div className="ck-progress w-64" />
        <span className="overline">Detecting slots…</span>
      </div>
    );
  }
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 p-6 max-w-md mx-auto">
      <img
        src="https://static.prod-images.emergentagent.com/jobs/efd2ef98-9e46-4932-bb54-a81ba7c6d975/images/3782d592b77ec47d2d39da9ee6e4dea53b422e915651c85e7718e9ee0403a7bc.png"
        alt=""
        className="w-24 h-24 opacity-60"
      />
      <div className="overline">Awaiting input</div>
      <p className="text-sm text-[var(--text-secondary)]">
        Drop a design mock and the images that belong inside it. We&apos;ll analyze the layout,
        show draggable slot targets, and emit email-client safe HTML or MJML.
      </p>
    </div>
  );
}
