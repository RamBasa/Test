import React, { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import { Download, Play } from "iconoir-react";
import Dropzone from "../components/Dropzone";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function PdfToImagePage() {
  const [file, setFile] = useState(null);
  const [dpi, setDpi] = useState(120);
  const [loading, setLoading] = useState(false);
  const [pages, setPages] = useState([]);

  async function handleConvert() {
    if (!file) {
      toast.error("Please drop a PDF first.");
      return;
    }
    setLoading(true);
    setPages([]);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("dpi", String(dpi));
      const { data } = await axios.post(`${API}/convert/pdf-to-image`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setPages(data.pages);
      toast.success(`Rasterized ${data.page_count} page(s).`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Conversion failed.");
    } finally {
      setLoading(false);
    }
  }

  function downloadPage(p) {
    const blob = base64ToBlob(p.png_b64, "image/png");
    saveAs(blob, `page-${String(p.index + 1).padStart(2, "0")}.png`);
  }

  async function downloadAllZip() {
    if (!pages.length) return;
    const zip = new JSZip();
    pages.forEach((p) => {
      zip.file(`page-${String(p.index + 1).padStart(2, "0")}.png`, p.png_b64, {
        base64: true,
      });
    });
    const blob = await zip.generateAsync({ type: "blob" });
    saveAs(blob, "pages.zip");
  }

  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-[340px_1fr] min-h-[calc(100vh-64px)]"
      data-testid="pdf-image-page"
    >
      <section className="border-r border-[var(--text-primary)] p-6 bg-[var(--bg-surface)] flex flex-col gap-5">
        <div>
          <div className="overline mb-1">Module 02</div>
          <h1 className="text-2xl font-black tracking-tighter leading-none">
            PDF → IMAGE
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-3">
            Upload a multi-page PDF. Each page is rasterized at the chosen DPI
            and delivered as a downloadable PNG.
          </p>
        </div>

        <Dropzone
          accept={{ "application/pdf": [".pdf"] }}
          maxSize={25 * 1024 * 1024}
          onFile={setFile}
          file={file}
          label="Drop PDF"
          hint="Max 25 MB · up to 50 pages"
          testId="pdf-dropzone"
        />

        <div className="flex flex-col gap-2">
          <label className="overline" htmlFor="dpi-slider">
            Render DPI
          </label>
          <input
            id="dpi-slider"
            type="range"
            min="72"
            max="200"
            step="2"
            value={dpi}
            onChange={(e) => setDpi(Number(e.target.value))}
            className="ck-slider"
            data-testid="dpi-slider"
          />
          <div className="flex items-center justify-between mono text-[11px] text-[var(--text-secondary)]">
            <span>72</span>
            <span data-testid="dpi-value">{dpi} DPI</span>
            <span>200</span>
          </div>
        </div>

        <button
          onClick={handleConvert}
          disabled={!file || loading}
          className="ck-btn accent"
          data-testid="convert-pdf-btn"
        >
          <Play width={14} height={14} strokeWidth={2} />
          {loading ? "RASTERIZING…" : "CONVERT"}
        </button>

        {loading && <div className="ck-progress" data-testid="progress-bar" />}

        {pages.length > 0 && (
          <button
            onClick={downloadAllZip}
            className="ck-btn secondary"
            data-testid="download-all-zip-btn"
          >
            <Download width={13} height={13} strokeWidth={1.8} /> DOWNLOAD ALL (.zip)
          </button>
        )}
      </section>

      <section className="p-6 bg-[var(--bg-main)]" data-testid="pdf-output">
        <div className="flex items-center justify-between mb-4">
          <span className="overline">
            {pages.length ? `${pages.length} Pages Rendered` : "Awaiting PDF"}
          </span>
          {pages.length > 0 && (
            <span className="mono text-xs text-[var(--text-secondary)]">
              {dpi} DPI · PNG
            </span>
          )}
        </div>

        {pages.length === 0 ? (
          <EmptyState loading={loading} message="Drop a PDF to rasterize each page." />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {pages.map((p) => (
              <figure
                key={p.index}
                className="bg-white border border-[var(--text-primary)] flex flex-col"
                data-testid={`pdf-page-${p.index}`}
              >
                <img
                  src={`data:image/png;base64,${p.png_b64}`}
                  alt={`Page ${p.index + 1}`}
                  className="w-full h-auto border-b border-[var(--bg-grid)]"
                />
                <figcaption className="flex items-center justify-between px-3 py-2">
                  <span className="mono text-xs">P.{String(p.index + 1).padStart(2, "0")}</span>
                  <button
                    onClick={() => downloadPage(p)}
                    className="mono text-[11px] font-bold underline underline-offset-2 hover:text-[var(--ck-accent)]"
                    data-testid={`download-page-${p.index}`}
                  >
                    DOWNLOAD
                  </button>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function base64ToBlob(b64, mime) {
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

function EmptyState({ loading, message }) {
  if (loading) {
    return (
      <div className="flex flex-col items-center gap-3 py-24">
        <div className="ck-progress w-64" />
        <span className="overline">Rasterizing…</span>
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
      <p className="text-sm text-[var(--text-secondary)]">{message}</p>
    </div>
  );
}
