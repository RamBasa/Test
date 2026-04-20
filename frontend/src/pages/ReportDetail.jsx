import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
    ArrowLeft,
    DownloadSimple,
    ClockCounterClockwise,
    FileText,
} from "@phosphor-icons/react";
import { getReport, reportExportUrl } from "@/lib/api";
import { SeverityBadge, VerdictBadge } from "@/components/StatusBadge";
import MetricCard from "@/components/MetricCard";
import DiffViewer from "@/components/DiffViewer";

export default function ReportDetail() {
    const { id } = useParams();
    const [report, setReport] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        getReport(id)
            .then(setReport)
            .catch((e) => setError(e?.response?.data?.detail || "Not found"));
    }, [id]);

    if (error) {
        return (
            <div className="p-6 border border-[#1f1f1f] rounded-md bg-[#0d0d0d] max-w-lg">
                <div className="font-mono text-[11px] uppercase tracking-wider text-brand-fail">
                    error
                </div>
                <div className="mt-1 text-sm">{error}</div>
                <Link to="/reports" className="mt-3 inline-flex items-center gap-1 text-[#007AFF] text-sm">
                    <ArrowLeft size={12} /> back to reports
                </Link>
            </div>
        );
    }

    if (!report) {
        return (
            <div className="font-mono text-xs text-muted-foreground">loading…</div>
        );
    }

    const payload = report.result_payload || {};
    const ct = report.comparison_type;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-4 flex-wrap">
                <div>
                    <Link
                        to="/reports"
                        data-testid="back-to-reports"
                        className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-muted-foreground hover:text-foreground"
                    >
                        <ArrowLeft size={12} />
                        all reports
                    </Link>
                    <div className="mt-2 flex items-center gap-3 flex-wrap">
                        <h1 className="font-display text-2xl font-semibold tracking-tight">
                            {titleFor(ct)}
                        </h1>
                        <VerdictBadge passed={report.passed} testId="report-verdict" />
                        <span className="font-mono text-xs text-muted-foreground">
                            score{" "}
                            <span className="text-foreground">
                                {report.score.toFixed(1)}
                            </span>
                            /100
                        </span>
                    </div>
                    <div className="mt-1 flex items-center gap-3 font-mono text-[11px] text-muted-foreground">
                        <span className="flex items-center gap-1">
                            <ClockCounterClockwise size={12} />
                            {new Date(report.created_at).toLocaleString()}
                        </span>
                        <span>·</span>
                        <span>{report.duration_ms?.toFixed(0) || 0}ms</span>
                        <span>·</span>
                        <span>{report.id}</span>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <a
                        href={reportExportUrl(report.id, "json")}
                        data-testid="export-json"
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-sm border border-[#1f1f1f] hover:border-[#3f3f46] text-sm"
                    >
                        <DownloadSimple size={14} />
                        JSON
                    </a>
                    <a
                        href={reportExportUrl(report.id, "pdf")}
                        data-testid="export-pdf"
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-sm bg-[#007AFF] hover:bg-[#0056B3] text-white text-sm"
                    >
                        <FileText size={14} />
                        PDF
                    </a>
                </div>
            </div>

            {/* Metrics depending on type */}
            <Metrics ct={ct} payload={payload} />

            {/* Diff viewer (image only) */}
            {ct === "image" && (
                <DiffViewer
                    referenceUrl={report.reference_url}
                    candidateUrl={report.candidate_url}
                    overlayUrl={payload.overlay_url}
                    heatmapUrl={payload.heatmap_url}
                />
            )}

            {ct === "brand" && (
                <BrandPalette
                    payload={payload}
                    referenceUrl={report.reference_url}
                />
            )}

            {(ct === "html" || ct === "eml") && (
                <HtmlDiff payload={payload} />
            )}

            {(ct === "responsive" ||
                ct === "responsive_emailer" ||
                ct === "responsive_html") && <ResponsiveGrid payload={payload} />}

            {ct === "gif" && <GifFrames payload={payload} />}

            {/* Narrative */}
            <section className="rounded-md border border-[#1f1f1f] bg-[#0d0d0d] p-5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    narrative
                </div>
                <pre
                    data-testid="report-narrative"
                    className="mt-2 whitespace-pre-wrap font-mono text-sm leading-relaxed text-foreground"
                >
                    {report.narrative}
                </pre>
            </section>

            {/* Issues */}
            <section className="rounded-md border border-[#1f1f1f] bg-[#0d0d0d] overflow-hidden">
                <div className="px-4 py-2 border-b border-[#1f1f1f] bg-[#0a0a0a] flex items-center justify-between">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        issues · {report.issues.length}
                    </div>
                </div>
                {report.issues.length === 0 ? (
                    <div className="p-6 font-mono text-xs text-muted-foreground">
                        No issues detected.
                    </div>
                ) : (
                    <table className="w-full text-sm" data-testid="issues-table">
                        <thead className="text-muted-foreground font-mono text-[10px] uppercase tracking-wider">
                            <tr>
                                <th className="text-left px-4 py-2 font-medium">Severity</th>
                                <th className="text-left px-4 py-2 font-medium">Code</th>
                                <th className="text-left px-4 py-2 font-medium">Title</th>
                                <th className="text-left px-4 py-2 font-medium">Details</th>
                            </tr>
                        </thead>
                        <tbody>
                            {report.issues.map((i, idx) => (
                                <tr key={idx} className="border-t border-[#1a1a1a] align-top">
                                    <td className="px-4 py-2.5">
                                        <SeverityBadge severity={i.severity} />
                                    </td>
                                    <td className="px-4 py-2.5 font-mono text-xs">
                                        {i.code}
                                    </td>
                                    <td className="px-4 py-2.5">{i.title}</td>
                                    <td className="px-4 py-2.5 text-muted-foreground">
                                        {i.description}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </section>
        </div>
    );
}

function titleFor(ct) {
    switch (ct) {
        case "image":
            return "Image comparison";
        case "html":
            return "HTML comparison";
        case "eml":
            return "EML comparison";
        case "gif":
            return "GIF comparison";
        case "brand":
            return "Brand validation";
        case "responsive":
        case "responsive_html":
            return "Responsive — HTML";
        case "responsive_emailer":
            return "Responsive — Emailer";
        case "animated_banner":
            return "Animated banner QC";
        default:
            return "QC report";
    }
}

function Metrics({ ct, payload }) {
    if (ct === "image") {
        return (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <MetricCard
                    label="SSIM"
                    value={payload.similarity_ssim?.toFixed(4) || "—"}
                    accent={
                        payload.similarity_ssim >= 0.97
                            ? "good"
                            : payload.similarity_ssim >= 0.9
                            ? "warn"
                            : "bad"
                    }
                    testId="metric-ssim"
                />
                <MetricCard
                    label="Pixel drift"
                    value={`${((payload.pixel_diff_ratio || 0) * 100).toFixed(2)}%`}
                    accent={
                        payload.pixel_diff_ratio <= 0.02
                            ? "good"
                            : payload.pixel_diff_ratio <= 0.08
                            ? "warn"
                            : "bad"
                    }
                    testId="metric-pixel"
                />
                <MetricCard
                    label="pHash distance"
                    value={payload.phash_distance ?? "—"}
                    accent={
                        (payload.phash_distance ?? 99) <= 5
                            ? "good"
                            : (payload.phash_distance ?? 99) <= 12
                            ? "warn"
                            : "bad"
                    }
                    testId="metric-phash"
                />
                <MetricCard
                    label="Diff regions"
                    value={payload.diff_regions?.length ?? 0}
                    testId="metric-regions"
                />
            </div>
        );
    }
    if (ct === "html" || ct === "eml") {
        return (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <MetricCard
                    label="Text similarity"
                    value={((payload.text_similarity || 0) * 100).toFixed(2) + "%"}
                    accent={
                        payload.text_similarity >= 0.98
                            ? "good"
                            : payload.text_similarity >= 0.9
                            ? "warn"
                            : "bad"
                    }
                />
                <MetricCard label="Added lines" value={payload.added_lines?.length || 0} />
                <MetricCard
                    label="Removed lines"
                    value={payload.removed_lines?.length || 0}
                />
                <MetricCard
                    label="Tags changed"
                    value={
                        Object.keys(payload.structural_diff?.tag_delta || {}).length
                    }
                />
            </div>
        );
    }
    if (ct === "gif") {
        return (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <MetricCard
                    label="Avg similarity"
                    value={((payload.average_similarity || 0) * 100).toFixed(2) + "%"}
                    accent={
                        payload.average_similarity >= 0.95
                            ? "good"
                            : payload.average_similarity >= 0.85
                            ? "warn"
                            : "bad"
                    }
                />
                <MetricCard
                    label="Frames"
                    value={`${payload.reference_frame_count} / ${payload.candidate_frame_count}`}
                    accent={payload.frame_count_match ? "good" : "bad"}
                />
                <MetricCard
                    label="Ref duration"
                    value={`${payload.reference_duration_ms}ms`}
                />
                <MetricCard
                    label="Cand duration"
                    value={`${payload.candidate_duration_ms}ms`}
                />
            </div>
        );
    }
    if (ct === "brand") {
        return (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <MetricCard label="Dominant" value={payload.dominant_hex || "—"} />
                <MetricCard
                    label="Matches"
                    value={payload.approved_matches?.length || 0}
                    accent="good"
                />
                <MetricCard
                    label="Unapproved"
                    value={payload.unapproved_colors?.length || 0}
                    accent={(payload.unapproved_colors?.length || 0) > 0 ? "bad" : "good"}
                />
                <MetricCard
                    label="Palette size"
                    value={payload.palette?.length || 0}
                />
            </div>
        );
    }
    if (
        ct === "responsive" ||
        ct === "responsive_emailer" ||
        ct === "responsive_html"
    ) {
        return (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <MetricCard
                    label="Devices tested"
                    value={payload.total_devices || 0}
                />
                <MetricCard
                    label="Devices passed"
                    value={payload.devices_passed || 0}
                    accent="good"
                />
                <MetricCard
                    label="Devices failed"
                    value={payload.devices_failed || 0}
                    accent={(payload.devices_failed || 0) > 0 ? "bad" : "good"}
                />
                <MetricCard
                    label="Theme"
                    value={(payload.theme || "").toUpperCase()}
                />
            </div>
        );
    }
    return null;
}

function BrandPalette({ payload, referenceUrl }) {
    const palette = payload.palette || [];
    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-1 rounded-md border border-[#1f1f1f] bg-[#0d0d0d] p-5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    source asset
                </div>
                {referenceUrl ? (
                    <img
                        src={`${process.env.REACT_APP_BACKEND_URL}${referenceUrl}`}
                        alt="asset"
                        className="mt-3 max-w-full rounded-sm border border-[#1f1f1f]"
                    />
                ) : (
                    <div className="mt-3 font-mono text-xs text-muted-foreground">
                        (no preview)
                    </div>
                )}
            </div>
            <div className="lg:col-span-2 rounded-md border border-[#1f1f1f] bg-[#0d0d0d] p-5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    extracted palette
                </div>
                <div className="mt-4 grid grid-cols-2 md:grid-cols-3 gap-3">
                    {palette.map((c, i) => (
                        <div
                            key={i}
                            className="rounded-sm border border-[#1f1f1f] overflow-hidden"
                        >
                            <div
                                className="h-20"
                                style={{ backgroundColor: c.hex }}
                            ></div>
                            <div className="p-3 bg-[#0a0a0a] flex items-center justify-between">
                                <div className="font-mono text-xs">{c.hex}</div>
                                <div className="font-mono text-[10px] text-muted-foreground">
                                    {(c.proportion * 100).toFixed(1)}%
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
                {payload.unapproved_colors?.length > 0 && (
                    <div className="mt-4">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-brand-fail">
                            unapproved
                        </div>
                        <div className="flex flex-wrap gap-2 mt-2">
                            {payload.unapproved_colors.map((c) => (
                                <span
                                    key={c}
                                    className="px-2 py-1 rounded-sm border border-brand-fail/30 bg-brand-fail/10 font-mono text-xs"
                                >
                                    {c}
                                </span>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

function HtmlDiff({ payload }) {
    const added = payload.added_lines || [];
    const removed = payload.removed_lines || [];
    const refRender = payload.reference_render_url;
    const candRender = payload.candidate_render_url;
    const overlay = payload.visual_overlay_url;
    const visualSsim = payload.visual_similarity_ssim;
    const pixelDiff = payload.visual_pixel_diff_ratio;

    return (
        <div className="space-y-5">
            {refRender && candRender && (
                <div className="rounded-md border border-[#1f1f1f] bg-[#0d0d0d] overflow-hidden">
                    <div className="h-10 px-3 flex items-center justify-between border-b border-[#1f1f1f] bg-[#0a0a0a]">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                            rendered visual diff · playwright
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                            ssim{" "}
                            <span className="text-foreground">
                                {(visualSsim || 0).toFixed(4)}
                            </span>
                            {" · "}pixel drift{" "}
                            <span className="text-foreground">
                                {((pixelDiff || 0) * 100).toFixed(2)}%
                            </span>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-[#1f1f1f]">
                        <RenderPane
                            label="reference"
                            src={`${process.env.REACT_APP_BACKEND_URL}${refRender}`}
                        />
                        <RenderPane
                            label="candidate"
                            src={`${process.env.REACT_APP_BACKEND_URL}${candRender}`}
                        />
                        <RenderPane
                            label="diff overlay"
                            src={`${process.env.REACT_APP_BACKEND_URL}${overlay}`}
                        />
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-px rounded-md overflow-hidden bg-[#1f1f1f]">
                <div className="bg-[#0d0d0d]">
                    <div className="px-4 py-2 border-b border-[#1f1f1f] bg-[#0a0a0a] font-mono text-[10px] uppercase tracking-wider text-muted-foreground flex justify-between">
                        <span>removed · reference-only</span>
                        <span>{removed.length}</span>
                    </div>
                    <div className="max-h-[420px] overflow-auto font-mono text-xs p-4">
                        {removed.length === 0 ? (
                            <div className="text-muted-foreground">—</div>
                        ) : (
                            removed.map((l, i) => (
                                <div key={i} className="removed px-2 py-0.5">
                                    − {l}
                                </div>
                            ))
                        )}
                    </div>
                </div>
                <div className="bg-[#0d0d0d]">
                    <div className="px-4 py-2 border-b border-[#1f1f1f] bg-[#0a0a0a] font-mono text-[10px] uppercase tracking-wider text-muted-foreground flex justify-between">
                        <span>added · candidate-only</span>
                        <span>{added.length}</span>
                    </div>
                    <div className="max-h-[420px] overflow-auto font-mono text-xs p-4">
                        {added.length === 0 ? (
                            <div className="text-muted-foreground">—</div>
                        ) : (
                            added.map((l, i) => (
                                <div key={i} className="added px-2 py-0.5">
                                    + {l}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

function RenderPane({ label, src }) {
    return (
        <div className="bg-[#0d0d0d]">
            <div className="px-3 py-2 border-b border-[#1f1f1f] bg-[#0a0a0a] font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                {label}
            </div>
            <div className="p-3 min-h-[280px] max-h-[500px] overflow-auto diff-checker-bg">
                <img
                    src={src}
                    alt={label}
                    loading="lazy"
                    className="w-full h-auto border border-[#1f1f1f] bg-white"
                />
            </div>
        </div>
    );
}

function GifFrames({ payload }) {
    const frames = payload.frame_diffs || [];
    return (
        <div className="rounded-md border border-[#1f1f1f] bg-[#0d0d0d] overflow-hidden">
            <div className="px-4 py-2 border-b border-[#1f1f1f] bg-[#0a0a0a] font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                per-frame similarity · {frames.length} frames
            </div>
            <div className="p-4 max-h-[360px] overflow-y-auto">
                <div className="grid grid-cols-[auto_1fr_auto] gap-x-3 gap-y-1 font-mono text-xs">
                    {frames.map((f, i) => {
                        const pct = f.similarity_ssim * 100;
                        const accent =
                            pct >= 95 ? "bg-brand-pass" : pct >= 85 ? "bg-brand-warn" : "bg-brand-fail";
                        return (
                            <div key={i} className="contents">
                                <div className="text-muted-foreground">#{f.frame_index}</div>
                                <div className="h-2 rounded-sm bg-[#1f1f1f] overflow-hidden">
                                    <div
                                        className={`h-full ${accent}`}
                                        style={{ width: `${pct}%` }}
                                    />
                                </div>
                                <div className="tabular-nums">{pct.toFixed(1)}%</div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

function ResponsiveGrid({ payload }) {
    const devices = payload.devices || [];
    return (
        <section className="rounded-md border border-[#1f1f1f] bg-[#0d0d0d] overflow-hidden">
            <div className="px-4 py-2 border-b border-[#1f1f1f] bg-[#0a0a0a] flex items-center justify-between">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    device renders · {devices.length} · theme ·{" "}
                    <span className="text-foreground">{(payload.theme || "").toUpperCase()}</span>
                </div>
                <div className="font-mono text-[11px] text-muted-foreground">
                    source ·{" "}
                    <span className="text-foreground">
                        {(payload.source_url || "").replace("file://", "local file://")}
                    </span>
                </div>
            </div>
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {devices.map((d, i) => (
                    <ResponsiveDeviceCard key={i} device={d} />
                ))}
            </div>
        </section>
    );
}

function ResponsiveDeviceCard({ device }) {
    const shot = device.screenshot_url
        ? `${process.env.REACT_APP_BACKEND_URL}${device.screenshot_url}`
        : null;
    const badgeColor = device.passed
        ? "text-brand-pass border-brand-pass/30 bg-brand-pass/10"
        : "text-brand-fail border-brand-fail/30 bg-brand-fail/10";
    return (
        <div
            data-testid={`device-${device.device.toLowerCase().replace(/\W+/g, "-")}`}
            className="rounded-md border border-[#1f1f1f] bg-[#0a0a0a] overflow-hidden"
        >
            <div className="px-3 h-10 border-b border-[#1f1f1f] bg-[#0d0d0d] flex items-center justify-between">
                <div>
                    <div className="font-display text-sm font-medium leading-tight">
                        {device.device}
                    </div>
                    <div className="font-mono text-[10px] text-muted-foreground tracking-wider">
                        {device.width} × {device.height} · {device.kind}
                    </div>
                </div>
                <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm font-mono text-[10px] uppercase tracking-wider border ${badgeColor}`}
                >
                    {device.passed ? "pass" : "fail"}
                </span>
            </div>
            <div className="p-3 diff-checker-bg max-h-[500px] overflow-auto">
                {shot ? (
                    <img
                        src={shot}
                        alt={device.device}
                        className="w-full h-auto border border-[#1f1f1f] bg-white"
                    />
                ) : (
                    <div className="h-48 flex items-center justify-center font-mono text-[11px] text-muted-foreground">
                        (no screenshot)
                    </div>
                )}
            </div>
            <div className="grid grid-cols-4 gap-px bg-[#1f1f1f] border-t border-[#1f1f1f]">
                <Stat label="overflow" value={`${device.horizontal_overflow_px}px`} bad={device.horizontal_overflow_px > 0} />
                <Stat label="broken" value={device.broken_image_count} bad={device.broken_image_count > 0} />
                <Stat label="small" value={device.small_text_count} bad={device.small_text_count > 0} />
                <Stat label="clipped" value={device.clipped_count} bad={device.clipped_count > 0} />
            </div>
            {device.issues?.length > 0 && (
                <div className="p-3 text-xs space-y-1 max-h-40 overflow-auto">
                    {device.issues.map((i, idx) => (
                        <div key={idx} className="flex items-start gap-2">
                            <span
                                className={`font-mono text-[10px] uppercase tracking-wider shrink-0 mt-0.5 ${
                                    i.severity === "critical"
                                        ? "text-brand-fail"
                                        : i.severity === "major"
                                        ? "text-brand-warn"
                                        : "text-muted-foreground"
                                }`}
                            >
                                {i.severity}
                            </span>
                            <span className="text-muted-foreground leading-relaxed">{i.message}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

function Stat({ label, value, bad }) {
    return (
        <div className="bg-[#0a0a0a] px-3 py-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                {label}
            </div>
            <div className={`font-mono text-sm tabular-nums ${bad ? "text-brand-fail" : "text-foreground"}`}>
                {value}
            </div>
        </div>
    );
}

