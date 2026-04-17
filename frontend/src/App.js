import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import { GitCommit } from "iconoir-react";
import Sidebar from "@/components/Sidebar";
import ImageToHtmlPage from "@/pages/ImageToHtmlPage";
import ImageToEmailerPage from "@/pages/ImageToEmailerPage";
import PdfToImagePage from "@/pages/PdfToImagePage";
import EmlToImagePage from "@/pages/EmlToImagePage";

function TopBar() {
  return (
    <header
      className="flex items-center justify-between border-b border-[var(--text-primary)] bg-[var(--bg-surface)] px-6 h-16 shrink-0"
      data-testid="topbar"
    >
      <div className="flex items-center gap-4">
        <div className="overline">Workspace</div>
        <span className="mono text-xs">convert-kit/local</span>
      </div>
      <div className="flex items-center gap-4">
        <div className="mono text-[11px] text-[var(--text-secondary)] flex items-center gap-2">
          <span className="inline-block w-1.5 h-1.5 bg-[var(--ck-success)]" />
          ALL MODELS LOCAL · NO KEYS
        </div>
        <a
          href="https://github.com"
          target="_blank"
          rel="noreferrer"
          className="mono text-[11px] border border-[var(--text-primary)] px-2 py-1 flex items-center gap-1.5 hover:bg-[var(--text-primary)] hover:text-white transition-colors"
          data-testid="commit-chip"
        >
          <GitCommit width={11} height={11} strokeWidth={1.8} />
          V1.0.0
        </a>
      </div>
    </header>
  );
}

function Shell({ children }) {
  return (
    <div className="flex min-h-screen" data-testid="app-shell">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Shell>
          <Routes>
            <Route path="/" element={<ImageToHtmlPage />} />
            <Route path="/emailer" element={<ImageToEmailerPage />} />
            <Route path="/pdf" element={<PdfToImagePage />} />
            <Route path="/eml" element={<EmlToImagePage />} />
          </Routes>
        </Shell>
      </BrowserRouter>
      <Toaster
        position="bottom-right"
        theme="light"
        toastOptions={{
          style: {
            fontFamily: "'IBM Plex Sans', sans-serif",
            borderRadius: 0,
            border: "1px solid #0A0A0A",
            background: "#FFFFFF",
            color: "#0A0A0A",
          },
        }}
      />
    </div>
  );
}

export default App;
