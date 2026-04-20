import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
    Play,
    Spinner,
    Upload,
    Link as LinkIcon,
    Sun,
    Moon,
} from "@phosphor-icons/react";
import axios from "axios";
import { API } from "@/lib/api";
import UploadZone from "@/components/UploadZone";
import { Header } from "@/pages/ImageCompare";

const DEVICES = [
    { name: "iPhone 13", w: 390, h: 844 },
    { name: "iPhone 14", w: 390, h: 844 },
    { name: "iPhone 15 Plus", w: 430, h: 932 },
    { name: "iPhone 16", w: 393, h: 852 },
    { name: "Samsung Galaxy S21", w: 360, h: 800 },
    { name: "Desktop", w: 1440, h: 900 },
];

function ResponsiveQC({
    variant = "html", // "html" | "emailer"
    title,
    subtitle,
    allowUrl = false,
}) {
    const nav = useNavigate();
    const [file, setFile] = useState(null);
    const [url, setUrl] = useState("");
    const [sourceMode, setSourceMode] = useState("upload"); // upload | url
    const [theme, setTheme] = useState("light");
    const [busy, setBusy] = useState(false);

    const run = async () => {
        if (sourceMode === "upload" && !file) {
            return toast.error("Upload a .html or .zip file.");
        }
        if (sourceMode === "url" && !url.trim()) {
            return toast.error("Paste a URL to render.");
        }
        const fd = new FormData();
        if (sourceMode === "upload") fd.append("file", file);
        else fd.append("url", /^https?:\/\//.test(url.trim()) ? url.trim() : "https://" + url.trim());
        fd.append("theme", theme);
        fd.append("variant", variant);
        setBusy(true);
        try {
            const { data } = await axios.post(`${API}/qc/responsive-qc`, fd, {
                headers: { "Content-Type": "multipart/form-data" },
                timeout: 60000,
            });
            toast.success(
                `Responsive QC ${data.passed ? "PASSED" : "FAILED"} · ${data.result_payload.devices_passed}/${data.result_payload.total_devices} devices`,
            );
            nav(`/reports/${data.id}`);
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Responsive QC failed");
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="max-w-5xl">
            <Header title={title} subtitle={subtitle} />

            <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Source */}
                <div className="lg:col-span-2 space-y-4">
                    {allowUrl && (
                        <div className="inline-flex items-center p-0.5 rounded-sm border border-[#1f1f1f] bg-[#0d0d0d]">
                            <button
                                data-testid="source-mode-upload"
                                onClick={() => setSourceMode("upload")}
                                className={`px-3 py-1 rounded-sm font-mono text-[11px] uppercase tracking-wider flex items-center gap-1.5 transition-colors ${sourceMode === "upload" ? "bg-[#151515] text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                            >
                                <Upload size={12} />
                                Upload
                            </button>
                            <button
                                data-testid="source-mode-url"
                                onClick={() => setSourceMode("url")}
                                className={`px-3 py-1 rounded-sm font-mono text-[11px] uppercase tracking-wider flex items-center gap-1.5 transition-colors ${sourceMode === "url" ? "bg-[#151515] text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                            >
                                <LinkIcon size={12} />
                                From URL
                            </button>
                        </div>
                    )}

                    {sourceMode === "upload" ? (
                        <UploadZone
                            label=".html or .zip (with images/css)"
                            testId="responsive-file"
                            accept=".html,.htm,.zip,.eml"
                            file={file}
                            onFile={setFile}
                            hint="zip packages with assets are auto-extracted"
                        />
                    ) : (
                        <div>
                            <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mb-2">
                                public url
                            </div>
                            <input
                                data-testid="responsive-url"
                                value={url}
                                onChange={(e) => setUrl(e.target.value)}
                                placeholder="https://your-site.com"
                                className="w-full h-10 px-3 rounded-sm bg-[#0d0d0d] border border-[#1f1f1f] focus:border-[#007AFF] outline-none text-sm font-mono"
                            />
                            <div className="mt-1 font-mono text-[10px] text-muted-foreground">
                                the page must be reachable from the backend
                            </div>
                        </div>
                    )}
                </div>

                {/* Theme toggle */}
                <div className="rounded-md border border-[#1f1f1f] bg-[#0d0d0d] p-4">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        screen mode
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                            data-testid="theme-light"
                            onClick={() => setTheme("light")}
                            className={`flex items-center justify-center gap-2 h-10 rounded-sm border text-sm transition-colors ${theme === "light" ? "border-[#007AFF] bg-[#0a1420] text-foreground" : "border-[#1f1f1f] text-muted-foreground hover:border-[#3f3f46]"}`}
                        >
                            <Sun size={14} weight={theme === "light" ? "fill" : "regular"} />
                            Light
                        </button>
                        <button
                            data-testid="theme-dark"
                            onClick={() => setTheme("dark")}
                            className={`flex items-center justify-center gap-2 h-10 rounded-sm border text-sm transition-colors ${theme === "dark" ? "border-[#007AFF] bg-[#0a1420] text-foreground" : "border-[#1f1f1f] text-muted-foreground hover:border-[#3f3f46]"}`}
                        >
                            <Moon size={14} weight={theme === "dark" ? "fill" : "regular"} />
                            Dark
                        </button>
                    </div>
                    <div className="mt-3 font-mono text-[10px] text-muted-foreground leading-relaxed">
                        Sets <span className="text-foreground">prefers-color-scheme</span> so
                        media queries in the template respond accordingly.
                    </div>
                </div>
            </div>

            {/* Device matrix */}
            <section className="mt-8">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    devices tested · 6
                </div>
                <div className="mt-2 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
                    {DEVICES.map((d) => (
                        <div
                            key={d.name}
                            className="rounded-sm border border-[#1f1f1f] bg-[#0d0d0d] p-3"
                        >
                            <div className="font-display text-sm font-medium truncate">
                                {d.name}
                            </div>
                            <div className="font-mono text-[10px] text-muted-foreground">
                                {d.w} × {d.h}
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            <div className="mt-6 flex items-center justify-between">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    rules · overflow · broken imgs · text &lt; 10px · clipped
                </div>
                <button
                    data-testid="run-responsive-qc"
                    onClick={run}
                    disabled={busy}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[#007AFF] hover:bg-[#0056B3] disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-sm transition-colors"
                >
                    {busy ? (
                        <Spinner size={14} className="animate-spin" />
                    ) : (
                        <Play size={14} weight="fill" />
                    )}
                    Run responsive QC
                </button>
            </div>
        </div>
    );
}

export default ResponsiveQC;

export function ResponsiveEmailerPage() {
    return (
        <ResponsiveQC
            variant="emailer"
            title="Responsive — Emailer"
            subtitle="Upload an emailer (.html or full .zip bundle). It will be rendered on 6 device viewports in light or dark mode, with a pass/fail verdict per device."
            allowUrl={false}
        />
    );
}

export function ResponsiveHtmlPage() {
    return (
        <ResponsiveQC
            variant="html"
            title="Responsive — HTML"
            subtitle="Upload an HTML page (or .zip with assets) or point to a public URL. Renders on 6 devices × light/dark and flags layout issues."
            allowUrl={true}
        />
    );
}
