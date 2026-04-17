import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Play, Plus, Spinner, X, FileText, Table as TableIcon } from "@phosphor-icons/react";
import { API } from "@/lib/api";
import axios from "axios";
import { Header } from "@/pages/ImageCompare";

const TYPES = [
    { k: "image", l: "Image", accept: "image/*" },
    { k: "html", l: "HTML", accept: ".html,.htm,text/html" },
    { k: "eml", l: "EML", accept: ".eml,message/rfc822" },
    { k: "gif", l: "GIF", accept: ".gif,image/gif" },
];

export default function BatchCompare() {
    const nav = useNavigate();
    const [type, setType] = useState("image");
    const [pairs, setPairs] = useState([
        { ref: null, cand: null, label: "" },
    ]);
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState(null);

    const updatePair = (i, patch) => {
        const next = [...pairs];
        next[i] = { ...next[i], ...patch };
        setPairs(next);
    };
    const addPair = () =>
        setPairs([...pairs, { ref: null, cand: null, label: "" }]);
    const removePair = (i) => setPairs(pairs.filter((_, j) => j !== i));

    const run = async () => {
        const ready = pairs.filter((p) => p.ref && p.cand);
        if (ready.length === 0) {
            toast.error("Add at least one complete pair (reference + candidate).");
            return;
        }
        const fd = new FormData();
        ready.forEach((p) => {
            fd.append("references", p.ref);
            fd.append("candidates", p.cand);
        });
        fd.append("type", type);
        fd.append(
            "labels",
            ready.map((p) => p.label || "").join(","),
        );
        setBusy(true);
        try {
            const { data } = await axios.post(`${API}/qc/batch`, fd, {
                headers: { "Content-Type": "multipart/form-data" },
            });
            setResult(data);
            toast.success(
                `Batch complete: ${data.passed} passed, ${data.failed} failed`,
            );
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Batch failed");
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="max-w-5xl">
            <Header
                title="Batch validation"
                subtitle="Queue multiple reference/candidate pairs in a single run. Export all verdicts as CSV or an aggregated PDF."
            />

            <div
                role="tablist"
                className="mt-6 inline-flex items-center p-0.5 rounded-sm border border-[#1f1f1f] bg-[#0d0d0d]"
            >
                {TYPES.map((t) => (
                    <button
                        key={t.k}
                        data-testid={`batch-type-${t.k}`}
                        onClick={() => setType(t.k)}
                        className={`px-3 py-1 rounded-sm font-mono text-[11px] uppercase tracking-wider transition-colors ${
                            type === t.k
                                ? "bg-[#151515] text-foreground"
                                : "text-muted-foreground hover:text-foreground"
                        }`}
                    >
                        {t.l}
                    </button>
                ))}
            </div>

            <div className="mt-6 space-y-2" data-testid="batch-pairs">
                {pairs.map((p, i) => (
                    <PairRow
                        key={i}
                        index={i}
                        pair={p}
                        accept={TYPES.find((x) => x.k === type).accept}
                        onChange={(patch) => updatePair(i, patch)}
                        onRemove={() => removePair(i)}
                        canRemove={pairs.length > 1}
                    />
                ))}
            </div>

            <div className="mt-4 flex items-center justify-between">
                <button
                    data-testid="batch-add-pair"
                    onClick={addPair}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-sm border border-[#1f1f1f] hover:border-[#3f3f46] text-sm"
                >
                    <Plus size={12} />
                    Add pair
                </button>
                <button
                    data-testid="batch-run"
                    onClick={run}
                    disabled={busy}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[#007AFF] hover:bg-[#0056B3] disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-sm transition-colors"
                >
                    {busy ? (
                        <Spinner size={14} className="animate-spin" />
                    ) : (
                        <Play size={14} weight="fill" />
                    )}
                    Run batch
                </button>
            </div>

            {result && (
                <section
                    data-testid="batch-result"
                    className="mt-8 rounded-md border border-[#1f1f1f] bg-[#0d0d0d] p-5"
                >
                    <div className="flex items-center justify-between flex-wrap gap-4">
                        <div>
                            <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                                batch · {result.id.slice(0, 8)}
                            </div>
                            <div className="mt-1 font-display text-xl font-semibold">
                                {result.total} comparisons ·{" "}
                                <span className="text-brand-pass">{result.passed} pass</span> ·{" "}
                                <span className="text-brand-fail">{result.failed} fail</span>
                            </div>
                            <div className="font-mono text-xs text-muted-foreground mt-1">
                                avg score {result.average_score.toFixed(1)}/100 · total{" "}
                                {result.duration_ms.toFixed(0)}ms
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <a
                                href={`${API}/qc/batches/${result.id}/export.csv`}
                                data-testid="batch-export-csv"
                                className="inline-flex items-center gap-2 px-3 py-2 rounded-sm border border-[#1f1f1f] hover:border-[#3f3f46] text-sm"
                            >
                                <TableIcon size={14} />
                                CSV
                            </a>
                            <a
                                href={`${API}/qc/batches/${result.id}/export.pdf`}
                                data-testid="batch-export-pdf"
                                className="inline-flex items-center gap-2 px-3 py-2 rounded-sm bg-[#007AFF] hover:bg-[#0056B3] text-white text-sm"
                            >
                                <FileText size={14} />
                                Aggregated PDF
                            </a>
                        </div>
                    </div>
                    <div className="mt-5 grid grid-cols-[auto_1fr_auto_auto] gap-x-4 gap-y-2 text-sm">
                        {result.report_ids.map((rid, i) => (
                            <div key={rid} className="contents">
                                <div className="font-mono text-xs text-muted-foreground tabular-nums">
                                    #{i + 1}
                                </div>
                                <button
                                    onClick={() => nav(`/reports/${rid}`)}
                                    className="text-left font-mono text-xs hover:text-[#007AFF] truncate"
                                >
                                    {rid}
                                </button>
                                <a
                                    href={`${API}/qc/reports/${rid}/export.pdf`}
                                    className="font-mono text-[11px] text-muted-foreground hover:text-foreground"
                                >
                                    pdf
                                </a>
                                <a
                                    href={`${API}/qc/reports/${rid}/export.json`}
                                    className="font-mono text-[11px] text-muted-foreground hover:text-foreground"
                                >
                                    json
                                </a>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}

function PairRow({ index, pair, accept, onChange, onRemove, canRemove }) {
    const inputRef1 = useState(null)[0];
    return (
        <div className="rounded-md border border-[#1f1f1f] bg-[#0d0d0d] p-3">
            <div className="grid grid-cols-1 md:grid-cols-[60px_1fr_1fr_1fr_auto] gap-3 items-center">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    #{index + 1}
                </div>
                <input
                    data-testid={`batch-label-${index}`}
                    placeholder="Label (optional)"
                    value={pair.label}
                    onChange={(e) => onChange({ label: e.target.value })}
                    className="h-9 px-3 rounded-sm bg-[#0a0a0a] border border-[#1f1f1f] focus:border-[#007AFF] outline-none text-sm"
                />
                <FilePicker
                    accept={accept}
                    file={pair.ref}
                    onFile={(f) => onChange({ ref: f })}
                    testId={`batch-ref-${index}`}
                    label="reference"
                />
                <FilePicker
                    accept={accept}
                    file={pair.cand}
                    onFile={(f) => onChange({ cand: f })}
                    testId={`batch-cand-${index}`}
                    label="candidate"
                />
                <button
                    onClick={onRemove}
                    disabled={!canRemove}
                    className="p-1.5 rounded-sm text-muted-foreground hover:text-brand-fail disabled:opacity-30"
                    data-testid={`batch-remove-${index}`}
                >
                    <X size={14} />
                </button>
            </div>
        </div>
    );
}

function FilePicker({ accept, file, onFile, testId, label }) {
    return (
        <label
            data-testid={testId}
            className="flex items-center gap-2 h-9 px-3 rounded-sm bg-[#0a0a0a] border border-dashed border-[#262626] hover:border-[#3f3f46] cursor-pointer text-xs font-mono"
        >
            <input
                type="file"
                accept={accept}
                onChange={(e) => onFile(e.target.files?.[0] || null)}
                className="hidden"
            />
            <span className="text-muted-foreground">
                {file ? file.name.slice(0, 22) : label}
            </span>
        </label>
    );
}
