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
} from "iconoir-react";
import Dropzone from "../components/Dropzone";
import { highlightHtml } from "../lib/highlight";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const MODES = { PREVIEW: "preview", CODE: "code" };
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

export default function ImageToEmailerPage() {
  const [file, setFile] = useState(null);
  const [depImages, setDepImages] = useState([]); // File[]
  const [containerWidth, setContainerWidth] = useState(600);
  const [preset, setPreset] = useState("universal");
  const [format, setFormat] = useState("html");

  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState(null); // {slots, preview_b64, image_width, image_height, blocks_count}
  const [assignments, setAssignments] = useState({}); // {slot_id: filename}

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [view, setView] = useState(MODES.PREVIEW);
  const [dragOverSlot, setDragOverSlot] = useState(null);
  const iframeRef = useRef(null);

  /* -------- Re-analyze every time the main file changes -------- */
  useEffect(() => {
    if (!file) {
      setAnalysis(null);
      setAssignments({});
      setResult(null);
      return;
    }
    (async () => {
      setAnalyzing(true);
      setAnalysis(null);
      setAssignments({});
      setResult(null);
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
        // Also drop any slot that pointed to this filename.
        setAssignments((a) => {
          const next = { ...a };
          for (const k of Object.keys(next)) {
            if (next[k] === removed.name) delete next[k];
          }
          return next;
        });
      }
      return prev.filter((_, i) => i !== idx);
    });
  }, []);

  /* -------- Drag & drop: assign file -> slot -------- */
  const handleSlotDrop = (slotId, filename) => {
    if (!filename) return;
    setAssignments((prev) => {
      const next = { ...prev };
      // If filename was assigned to another slot, swap it out.
      for (const k of Object.keys(next)) {
        if (next[k] === filename) delete next[k];
      }
      next[slotId] = filename;
      return next;
    });
    setDragOverSlot(null);
  };

  const clearSlot = (slotId) => {
    setAssignments((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
  };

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
      toast.success(
        `Generated ${data.output_format.toUpperCase()} · ${data.preset} preset · ${data.slots_count} slot(s).`
      );
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Conversion failed.");
    } finally {
      setLoading(false);
    }
  }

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
      // Also include the HTML as a convenience.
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
        "Place this folder on your server. The HTML references the image files by filename in the same folder.\n" +
        (isMjml
          ? "Compile template.mjml with the MJML CLI/API to produce production HTML.\n"
          : "")
    );
    const blob = await zip.generateAsync({ type: "blob" });
    saveAs(blob, "emailer.zip");
  }

  /* -------- Iframe preview srcDoc (swap filename refs with ObjectURLs) -------- */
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

  const codeText = result
    ? format === "mjml"
      ? result.mjml
      : result.html
    : "";
  const highlighted = useMemo(() => (codeText ? highlightHtml(codeText) : ""), [codeText]);

  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-[380px_1fr] min-h-[calc(100vh-64px)]"
      data-testid="image-emailer-page"
    >
      {/* --------------- Control column --------------- */}
      <section className="border-r border-[var(--text-primary)] p-6 bg-[var(--bg-surface)] flex flex-col gap-5 overflow-y-auto">
        <div>
          <div className="overline mb-1">Module 04</div>
          <h1 className="text-2xl font-black tracking-tighter leading-none">
            IMAGE → EMAILER
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-3">
            Table-based, email-client safe HTML. Drag dependent images onto the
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
            {depImages.length > 0 && (
              <span className="mono text-[11px] text-[var(--text-secondary)]">
                {depImages.length} file(s)
              </span>
            )}
          </div>
          <MultiDropzone onFiles={addDepImages} />
          {depImages.length > 0 && (
            <ul className="flex flex-col gap-1.5" data-testid="dep-image-list">
              {depImages.map((f, idx) => {
                const assignedTo = Object.entries(assignments).find(
                  ([, v]) => v === f.name
                )?.[0];
                return (
                  <li
                    key={`${f.name}-${idx}`}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/x-ck-image", f.name);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    className="flex items-center justify-between border border-[var(--text-primary)] bg-white px-3 py-2 cursor-grab active:cursor-grabbing hover:bg-[var(--bg-main)] transition-colors"
                    data-testid={`dep-image-chip-${idx}`}
                    title="Drag onto a slot"
                  >
                    <div className="flex items-center gap-2 min-w-0">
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
                      <span className="mono text-[10px] text-[var(--text-secondary)]">
                        {(f.size / 1024).toFixed(0)}KB
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeDep(idx)}
                      className="text-[var(--text-secondary)] hover:text-[var(--ck-danger)]"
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
        </div>

        {/* Preset */}
        <div className="flex flex-col gap-2">
          <label className="overline">Client Preset</label>
          <div className="grid grid-cols-2 gap-0 border border-[var(--text-primary)]" data-testid="preset-group">
            {PRESETS.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                title={p.hint}
                className={[
                  "text-[11px] font-bold tracking-[0.08em] uppercase py-2 px-2 transition-colors",
                  i % 2 === 0 ? "border-r border-[var(--text-primary)]" : "",
                  i < 2 ? "border-b border-[var(--text-primary)]" : "",
                  preset === p.id
                    ? "bg-[var(--ck-accent)] text-white"
                    : "bg-white text-[var(--text-primary)] hover:bg-[var(--bg-main)]",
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
        {/* Slot-mapping canvas (shown before generation, hidden after to make room for preview) */}
        {analysis && !result && (
          <SlotMappingCanvas
            analysis={analysis}
            assignments={assignments}
            depImages={depImages}
            dragOverSlot={dragOverSlot}
            onDragOverSlot={setDragOverSlot}
            onDropOnSlot={handleSlotDrop}
            onClearSlot={clearSlot}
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

/* -------- Slot mapping canvas (drag target overlay over the uploaded image) -------- */
function SlotMappingCanvas({
  analysis,
  assignments,
  depImages,
  dragOverSlot,
  onDragOverSlot,
  onDropOnSlot,
  onClearSlot,
}) {
  return (
    <div className="flex-1 relative bg-[var(--bg-main)] p-6 overflow-auto" data-testid="slot-canvas">
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <span className="overline">Step 2 · Map Images to Slots</span>
        <span className="mono text-[11px] text-[var(--text-secondary)]">
          Drag a file chip from the left onto any dashed rectangle. Empty slots auto-fill by
          top-to-bottom order when you generate.
        </span>
      </div>

      <div className="relative mx-auto w-full max-w-3xl border border-[var(--text-primary)] bg-white">
        <img
          src={`data:image/png;base64,${analysis.preview_b64}`}
          alt="Uploaded design"
          className="block w-full h-auto select-none pointer-events-none"
          data-testid="slot-canvas-image"
        />
        {/* Slot overlays */}
        {analysis.slots.map((s, i) => {
          const active = dragOverSlot === s.id;
          const filename = assignments[s.id];
          return (
            <div
              key={s.id}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (dragOverSlot !== s.id) onDragOverSlot(s.id);
              }}
              onDragLeave={() => onDragOverSlot(null)}
              onDrop={(e) => {
                e.preventDefault();
                const name = e.dataTransfer.getData("text/x-ck-image");
                if (name && depImages.some((f) => f.name === name)) {
                  onDropOnSlot(s.id, name);
                }
              }}
              className={[
                "absolute border-2 flex items-center justify-center text-center transition-colors",
                active
                  ? "border-[var(--ck-accent)] bg-[rgba(0,47,167,0.15)]"
                  : filename
                  ? "border-solid border-[var(--ck-accent)] bg-[rgba(0,47,167,0.08)]"
                  : "border-dashed border-[var(--text-primary)] bg-[rgba(255,255,255,0.5)] hover:bg-[rgba(0,47,167,0.05)]",
              ].join(" ")}
              style={{
                left: `${s.x_pct}%`,
                top: `${s.y_pct}%`,
                width: `${s.w_pct}%`,
                height: `${s.h_pct}%`,
              }}
              data-testid={`slot-target-${s.id}`}
            >
              <div className="flex flex-col items-center gap-1 px-2 pointer-events-auto">
                <span className="mono text-[11px] font-bold bg-[var(--text-primary)] text-white px-2 py-0.5">
                  {s.id.toUpperCase()}
                </span>
                {filename ? (
                  <div className="flex items-center gap-1 bg-white border border-[var(--text-primary)] px-2 py-0.5">
                    <span
                      className="mono text-[10px] max-w-[140px] truncate"
                      title={filename}
                      data-testid={`slot-filename-${s.id}`}
                    >
                      {filename}
                    </span>
                    <button
                      type="button"
                      onClick={() => onClearSlot(s.id)}
                      className="text-[var(--text-secondary)] hover:text-[var(--ck-danger)]"
                      aria-label={`Clear ${s.id}`}
                      data-testid={`clear-slot-${s.id}`}
                    >
                      <Xmark width={10} height={10} strokeWidth={2.2} />
                    </button>
                  </div>
                ) : (
                  <span className="mono text-[10px] text-[var(--text-primary)] bg-white px-1.5 py-0.5 border border-[var(--text-primary)]">
                    DROP IMAGE
                  </span>
                )}
              </div>
            </div>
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
