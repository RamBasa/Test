import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Play, Spinner } from "@phosphor-icons/react";
import UploadZone from "@/components/UploadZone";
import { runHtmlCompare } from "@/lib/api";
import { Header } from "@/pages/ImageCompare";

export default function HtmlCompare() {
    const nav = useNavigate();
    const [ref, setRef] = useState(null);
    const [cand, setCand] = useState(null);
    const [mode, setMode] = useState("html");
    const [busy, setBusy] = useState(false);

    const run = async () => {
        if (!ref || !cand) return toast.error("Upload both files.");
        setBusy(true);
        try {
            const r = await runHtmlCompare(ref, cand, mode);
            toast.success(`Report ${r.passed ? "PASSED" : "FAILED"}`);
            nav(`/reports/${r.id}`);
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Compare failed");
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="max-w-5xl">
            <Header
                title="HTML / EML diff"
                subtitle="Parse the DOM, extract visible text, and diff both structure and content. Supports raw HTML files and full .eml emails."
            />

            <div
                role="tablist"
                className="mt-6 inline-flex items-center p-0.5 rounded-sm border border-[#1f1f1f] bg-[#0d0d0d]"
            >
                {[
                    { k: "html", l: ".html" },
                    { k: "eml", l: ".eml" },
                ].map((t) => (
                    <button
                        key={t.k}
                        data-testid={`html-mode-${t.k}`}
                        onClick={() => setMode(t.k)}
                        className={`px-3 py-1 rounded-sm font-mono text-[11px] uppercase tracking-wider transition-colors ${
                            mode === t.k
                                ? "bg-[#151515] text-foreground"
                                : "text-muted-foreground hover:text-foreground"
                        }`}
                    >
                        {t.l}
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <UploadZone
                    label="Reference"
                    testId="html-ref"
                    accept={mode === "eml" ? ".eml,message/rfc822" : ".html,.htm,text/html"}
                    file={ref}
                    onFile={setRef}
                    hint={mode === "eml" ? "rfc-822 message" : "valid html document"}
                />
                <UploadZone
                    label="Candidate"
                    testId="html-cand"
                    accept={mode === "eml" ? ".eml,message/rfc822" : ".html,.htm,text/html"}
                    file={cand}
                    onFile={setCand}
                    hint={mode === "eml" ? "rfc-822 message" : "valid html document"}
                />
            </div>

            <div className="mt-6 flex items-center justify-between">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    bs4 · lxml · difflib sequence matcher
                </div>
                <button
                    data-testid="run-html-compare"
                    onClick={run}
                    disabled={busy || !ref || !cand}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[#007AFF] hover:bg-[#0056B3] disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-sm transition-colors"
                >
                    {busy ? (
                        <Spinner size={14} className="animate-spin" />
                    ) : (
                        <Play size={14} weight="fill" />
                    )}
                    Run comparison
                </button>
            </div>
        </div>
    );
}
