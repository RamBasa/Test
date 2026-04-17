import React, { useMemo, useRef, useState } from "react";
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
} from "iconoir-react";
import Dropzone from "../components/Dropzone";
import { highlightHtml } from "../lib/highlight";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const MODES = { PREVIEW: "preview", CODE: "code" };

export default function ImageToEmailerPage() {
  const [file, setFile] = useState(null);
  const [depImages, setDepImages] = useState([]); // File[]
  const [containerWidth, setContainerWidth] = useState(600);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [view, setView] = useState(MODES.PREVIEW);
  const iframeRef = useRef(null);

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
      depImages.forEach((img) => fd.append("images", img, img.name));
      const { data } = await axios.post(
        `${API}/convert/image-to-emailer`,
        fd,
        { headers: { "Content-Type": "multipart/form-data" } }
      );
      setResult(data);
      toast.success(
        `Generated. ${data.blocks_count} text block(s), ${data.slots_count} image slot(s).`
      );
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Conversion failed.");
    } finally {
      setLoading(false);
    }
  }

  function handleCopy() {
    if (!result?.html) return;
    navigator.clipboard.writeText(result.html);
    toast.success("HTML copied to clipboard.");
  }

  function handleDownloadHtml() {
    if (!result?.html) return;
    const blob = new Blob([result.html], { type: "text/html;charset=utf-8" });
    saveAs(blob, "index.html");
  }

  async function handleDownloadZip() {
    if (!result?.html) return;
    const zip = new JSZip();
    zip.file("index.html", result.html);
    // Bundle the exact image files the user uploaded (same filenames).
    depImages.forEach((f) => zip.file(f.name, f));
    zip.file(
      "README.txt",
      "ConvertKit — Email HTML\n" +
        "Place this folder on your server. index.html references images by filename in the same folder.\n" +
        "Compatible with most email clients (table-based layout, inline CSS + <style> fallback).\n"
    );
    const blob = await zip.generateAsync({ type: "blob" });
    saveAs(blob, "emailer.zip");
  }

  function addDepImages(files) {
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
  }

  function removeDep(idx) {
    setDepImages((prev) => prev.filter((_, i) => i !== idx));
  }

  const srcDoc = useMemo(() => {
    if (!result?.html) return "";
    // Replace every <img src="NAME" with an ObjectURL from depImages so the
    // iframe preview shows the images without needing a server.
    let out = result.html;
    depImages.forEach((f) => {
      const url = URL.createObjectURL(f);
      const safe = f.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      out = out.replace(
        new RegExp(`src="${safe}"`, "g"),
        `src="${url}"`
      );
    });
    return out;
  }, [result, depImages]);

  const highlighted = useMemo(
    () => (result ? highlightHtml(result.html || "") : ""),
    [result]
  );

  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-[360px_1fr] min-h-[calc(100vh-64px)]"
      data-testid="image-emailer-page"
    >
      {/* Control column */}
      <section className="border-r border-[var(--text-primary)] p-6 bg-[var(--bg-surface)] flex flex-col gap-5">
        <div>
          <div className="overline mb-1">Module 04</div>
          <h1 className="text-2xl font-black tracking-tighter leading-none">
            IMAGE → EMAILER
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-3">
            Convert a design mock into an email-client safe HTML: table layout,
            inline styles, plain tags only. Images stay as separate files in the
            same folder so any ESP or client can load them.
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
              {depImages.map((f, idx) => (
                <li
                  key={`${f.name}-${idx}`}
                  className="flex items-center justify-between border border-[var(--text-primary)] bg-white px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MediaImage width={14} height={14} strokeWidth={1.6} />
                    <span
                      className="mono text-xs truncate"
                      title={f.name}
                      data-testid={`dep-image-name-${idx}`}
                    >
                      {f.name}
                    </span>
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
              ))}
            </ul>
          )}
          <p className="text-[11px] text-[var(--text-secondary)] mt-1">
            Images are assigned to detected image slots in top-to-bottom order.
            Extra images are appended as full-width rows at the bottom.
          </p>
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
          disabled={!file || loading}
          className="ck-btn accent"
          data-testid="generate-emailer-btn"
        >
          <Play width={14} height={14} strokeWidth={2} />
          {loading ? "GENERATING…" : "GENERATE EMAIL HTML"}
        </button>

        {loading && <div className="ck-progress" data-testid="progress-bar" />}

        {result && (
          <div className="flex flex-col gap-3">
            <div className="overline">Detected</div>
            <div className="flex flex-wrap gap-1.5" data-testid="emailer-chips">
              {result.components.map((c, i) => (
                <span
                  key={i}
                  className="mono text-[11px] border border-[var(--text-primary)] px-2 py-1 bg-white"
                >
                  {c}
                </span>
              ))}
            </div>
            {result.assigned_images?.length > 0 && (
              <div className="text-[11px] mono text-[var(--text-secondary)]">
                Linked: {result.assigned_images.join(", ")}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Preview/code */}
      <section className="flex flex-col h-full min-h-[520px]" data-testid="emailer-output">
        <div className="flex items-center justify-between border-b border-[var(--text-primary)] bg-[var(--bg-surface)] px-5 py-3">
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

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              disabled={!result}
              className="ck-btn secondary"
              data-testid="emailer-copy-btn"
            >
              <Copy width={13} height={13} strokeWidth={1.8} /> COPY HTML
            </button>
            <button
              onClick={handleDownloadHtml}
              disabled={!result}
              className="ck-btn secondary"
              data-testid="emailer-download-html-btn"
            >
              <Download width={13} height={13} strokeWidth={1.8} /> .HTML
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
              {result ? (
                <iframe
                  ref={iframeRef}
                  title="email-preview"
                  srcDoc={srcDoc}
                  className="w-full h-full min-h-[420px] bg-white border border-[var(--text-primary)]"
                />
              ) : (
                <EmptyState loading={loading} />
              )}
            </div>
          ) : (
            <div className="w-full h-full bg-[#0A0A0A] overflow-auto">
              <div className="flex items-center justify-between px-5 py-2 border-b border-[#262626]">
                <span className="mono text-[11px] text-[#A3A3A3]">
                  index.html (email-safe · tables only)
                </span>
                <span className="mono text-[11px] text-[#525252]">
                  {result ? `${result.html.length} chars` : "—"}
                </span>
              </div>
              <pre
                className="ck-code p-5 whitespace-pre-wrap break-words"
                data-testid="emailer-code-pane"
                dangerouslySetInnerHTML={{
                  __html: result ? highlighted : "",
                }}
              />
            </div>
          )}
        </div>
      </section>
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
    <>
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
    </>
  );
}

function EmptyState({ loading }) {
  if (loading) {
    return (
      <div className="flex flex-col items-center gap-4">
        <div className="ck-progress w-64" />
        <span className="overline">Assembling email HTML…</span>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center text-center gap-4 max-w-sm">
      <img
        src="https://static.prod-images.emergentagent.com/jobs/efd2ef98-9e46-4932-bb54-a81ba7c6d975/images/3782d592b77ec47d2d39da9ee6e4dea53b422e915651c85e7718e9ee0403a7bc.png"
        alt=""
        className="w-24 h-24 opacity-60"
      />
      <div className="overline">Awaiting input</div>
      <p className="text-sm text-[var(--text-secondary)]">
        Drop a design mock and the images that belong inside it. We&apos;ll wire
        them into a table-based email HTML.
      </p>
    </div>
  );
}
