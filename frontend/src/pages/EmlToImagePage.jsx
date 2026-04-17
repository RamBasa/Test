import React, { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { saveAs } from "file-saver";
import { Download, Play, Attachment } from "iconoir-react";
import Dropzone from "../components/Dropzone";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function EmlToImagePage() {
  const [file, setFile] = useState(null);
  const [width, setWidth] = useState(860);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  async function handleConvert() {
    if (!file) {
      toast.error("Please drop an EML first.");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("width", String(width));
      const { data } = await axios.post(`${API}/convert/eml-to-image`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResult(data);
      toast.success("Email rendered.");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Conversion failed.");
    } finally {
      setLoading(false);
    }
  }

  function downloadPng() {
    if (!result) return;
    const bin = atob(result.png_b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const blob = new Blob([arr], { type: "image/png" });
    const safeName = (result.subject || "email").replace(/[^a-z0-9-_]/gi, "_").slice(0, 40);
    saveAs(blob, `${safeName || "email"}.png`);
  }

  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-[340px_1fr] min-h-[calc(100vh-64px)]"
      data-testid="eml-image-page"
    >
      <section className="border-r border-[var(--text-primary)] p-6 bg-[var(--bg-surface)] flex flex-col gap-5">
        <div>
          <div className="overline mb-1">Module 03</div>
          <h1 className="text-2xl font-black tracking-tighter leading-none">
            EML → IMAGE
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-3">
            Upload an .eml file. The HTML body is parsed, wrapped with a
            header envelope and rendered to a full-page PNG using Chromium.
          </p>
        </div>

        <Dropzone
          accept={{
            "message/rfc822": [".eml"],
            "text/plain": [".eml"],
            "application/octet-stream": [".eml"],
          }}
          maxSize={15 * 1024 * 1024}
          onFile={setFile}
          file={file}
          label="Drop .EML"
          hint="Max 15 MB"
          testId="eml-dropzone"
        />

        <div className="flex flex-col gap-2">
          <label className="overline" htmlFor="width-slider">
            Render Width
          </label>
          <input
            id="width-slider"
            type="range"
            min="480"
            max="1400"
            step="20"
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
            className="ck-slider"
            data-testid="width-slider"
          />
          <div className="flex items-center justify-between mono text-[11px] text-[var(--text-secondary)]">
            <span>480</span>
            <span data-testid="width-value">{width}px</span>
            <span>1400</span>
          </div>
        </div>

        <button
          onClick={handleConvert}
          disabled={!file || loading}
          className="ck-btn accent"
          data-testid="convert-eml-btn"
        >
          <Play width={14} height={14} strokeWidth={2} />
          {loading ? "RENDERING…" : "RENDER"}
        </button>

        {loading && <div className="ck-progress" data-testid="progress-bar" />}

        {result && (
          <button
            onClick={downloadPng}
            className="ck-btn"
            data-testid="download-eml-png-btn"
          >
            <Download width={13} height={13} strokeWidth={1.8} /> DOWNLOAD .PNG
          </button>
        )}
      </section>

      <section
        className="p-6 bg-[var(--bg-main)] overflow-auto"
        data-testid="eml-output"
      >
        {!result ? (
          <EmptyState loading={loading} />
        ) : (
          <div className="max-w-4xl mx-auto flex flex-col gap-4">
            {/* Meta card */}
            <div
              className="bg-white border border-[var(--text-primary)] p-5 grid grid-cols-1 md:grid-cols-[100px_1fr] gap-y-2 gap-x-4 text-sm"
              data-testid="eml-meta"
            >
              <span className="overline self-center">Subject</span>
              <span className="font-bold break-words">
                {result.subject || "(no subject)"}
              </span>
              <span className="overline self-center">From</span>
              <span className="break-words">{result.sender || "—"}</span>
              <span className="overline self-center">To</span>
              <span className="break-words">{result.recipient || "—"}</span>
              <span className="overline self-center">Date</span>
              <span>{result.date || "—"}</span>
              {result.attachments?.length > 0 && (
                <>
                  <span className="overline self-start pt-1">Attachments</span>
                  <div className="flex flex-wrap gap-1.5">
                    {result.attachments.map((a, i) => (
                      <span
                        key={i}
                        className="mono text-[11px] border border-[var(--text-primary)] px-2 py-1 bg-white flex items-center gap-1"
                      >
                        <Attachment width={11} height={11} strokeWidth={1.8} />
                        {a}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Rendered image */}
            <figure className="bg-white border border-[var(--text-primary)]">
              <figcaption className="flex items-center justify-between px-4 py-2 border-b border-[var(--bg-grid)]">
                <span className="mono text-[11px] text-[var(--text-secondary)]">
                  rendered.png
                </span>
                <span className="mono text-[11px] text-[var(--text-secondary)]">
                  {result.width} × {result.height}
                </span>
              </figcaption>
              <img
                src={`data:image/png;base64,${result.png_b64}`}
                alt="Rendered email"
                className="w-full h-auto"
                data-testid="eml-render-img"
              />
            </figure>
          </div>
        )}
      </section>
    </div>
  );
}

function EmptyState({ loading }) {
  if (loading) {
    return (
      <div className="flex flex-col items-center gap-3 py-24">
        <div className="ck-progress w-64" />
        <span className="overline">Launching Chromium…</span>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center text-center gap-4 py-24 max-w-sm mx-auto">
      <img
        src="https://static.prod-images.emergentagent.com/jobs/efd2ef98-9e46-4932-bb54-a81ba7c6d975/images/3782d592b77ec47d2d39da9ee6e4dea53b422e915651c85e7718e9ee0403a7bc.png"
        alt=""
        className="w-24 h-24 opacity-60"
      />
      <div className="overline">Awaiting input</div>
      <p className="text-sm text-[var(--text-secondary)]">
        Drop an .eml file to render the email body to a crisp PNG.
      </p>
    </div>
  );
}
