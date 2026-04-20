import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    Image as ImageIcon,
    Code,
    FilmStrip,
    DeviceMobile,
    DeviceTablet,
    FilmReel,
    Palette,
    TextAa,
    Stack,
    ArrowUpRight,
    ChartLineUp,
    FileText,
} from "@phosphor-icons/react";
import { listReports } from "@/lib/api";
import MetricCard from "@/components/MetricCard";
import { VerdictBadge } from "@/components/StatusBadge";

const TOOLS = [
    {
        to: "/compare/image",
        title: "Image vs Image",
        desc: "Pixel & SSIM diff with highlighted bounding boxes.",
        icon: ImageIcon,
        accent: "#007AFF",
    },
    {
        to: "/compare/html",
        title: "HTML / EML",
        desc: "Parse, render, and diff structure + visible text.",
        icon: Code,
        accent: "#FF00FF",
    },
    {
        to: "/compare/gif",
        title: "GIF / Motion",
        desc: "Frame-by-frame similarity and duration checks.",
        icon: FilmStrip,
        accent: "#F5A623",
    },
    {
        to: "/compare/responsive-emailer",
        title: "Responsive — Emailer",
        desc: "Render an .html/.zip emailer on 6 devices + light/dark QC.",
        icon: DeviceMobile,
        accent: "#34C759",
    },
    {
        to: "/compare/responsive-html",
        title: "Responsive — HTML",
        desc: "Upload zip, .html, or URL. 6 device viewports with QC verdict.",
        icon: DeviceTablet,
        accent: "#4ADE80",
    },
    {
        to: "/compare/animated-banners",
        title: "QC Animated Banners",
        desc: "HTML5 / GIF / video banner validation. Ruleset TBD.",
        icon: FilmReel,
        accent: "#FACC15",
    },
    {
        to: "/brand",
        title: "Brand Check",
        desc: "Dominant palette vs approved brand colors.",
        icon: Palette,
        accent: "#FF3B30",
    },
    {
        to: "/font",
        title: "Font Detection",
        desc: "Identify typefaces with a local vision-language model.",
        icon: TextAa,
        accent: "#A855F7",
    },
    {
        to: "/batch",
        title: "Batch Validation",
        desc: "Run many pairs at once. Export CSV + aggregated PDF.",
        icon: Stack,
        accent: "#2DD4BF",
    },
];

export default function Dashboard() {
    const [reports, setReports] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        listReports(8)
            .then((d) => setReports(d.reports || []))
            .finally(() => setLoading(false));
    }, []);

    const total = reports.length;
    const passed = reports.filter((r) => r.passed).length;
    const failed = total - passed;
    const avgScore = total
        ? (reports.reduce((s, r) => s + (r.score || 0), 0) / total).toFixed(1)
        : "—";

    return (
        <div className="space-y-8">
            {/* Hero */}
            <div className="relative overflow-hidden rounded-md border border-[#1f1f1f] bg-[#0a0a0a] grid-bg">
                <div className="p-8 lg:p-10 max-w-4xl">
                    <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-3">
                        v0.1 · offline build · opencv + ssim + phash
                    </div>
                    <h1 className="font-display text-3xl lg:text-5xl font-semibold tracking-tight leading-[1.05]">
                        Creative asset QC —
                        <br />
                        <span className="text-muted-foreground">
                            at{" "}
                            <span className="text-[#007AFF]">pixel precision</span>, everywhere.
                        </span>
                    </h1>
                    <p className="mt-5 text-sm text-muted-foreground max-w-2xl">
                        Diff images, HTML, emails and animated GIFs against a reference in
                        seconds. Verify brand colors and responsive layouts. Export
                        machine-readable or PDF reports. No cloud calls, no internet —
                        pluggable Qwen2-VL adapter for AI narrative when enabled.
                    </p>
                    <div className="mt-7 flex flex-wrap gap-2">
                        <Link
                            data-testid="cta-start-image-compare"
                            to="/compare/image"
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[#007AFF] hover:bg-[#0056B3] text-white font-medium text-sm transition-colors"
                        >
                            Start image diff
                            <ArrowUpRight size={14} weight="bold" />
                        </Link>
                        <Link
                            to="/reports"
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-sm border border-[#262626] hover:border-[#3f3f46] text-sm transition-colors"
                        >
                            <FileText size={14} />
                            Browse reports
                        </Link>
                    </div>
                </div>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricCard
                    label="Total runs"
                    value={total}
                    hint="last 8 reports"
                    testId="metric-total"
                />
                <MetricCard
                    label="Passed"
                    value={passed}
                    accent="good"
                    hint={`${total ? Math.round((passed / total) * 100) : 0}% pass rate`}
                    testId="metric-passed"
                />
                <MetricCard
                    label="Failed"
                    value={failed}
                    accent={failed > 0 ? "bad" : "neutral"}
                    testId="metric-failed"
                />
                <MetricCard
                    label="Avg score"
                    value={avgScore}
                    accent="neutral"
                    hint="0–100, higher is better"
                    testId="metric-avg-score"
                />
            </div>

            {/* Tools */}
            <section>
                <div className="mb-4 flex items-end justify-between">
                    <div>
                        <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                            Workspace
                        </div>
                        <h2 className="font-display text-xl font-medium tracking-tight">
                            Validation tools
                        </h2>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {TOOLS.map((t) => {
                        const Icon = t.icon;
                        return (
                            <Link
                                key={t.to}
                                to={t.to}
                                data-testid={`tool-${t.title.toLowerCase().replace(/\W+/g, "-")}`}
                                className="group block rounded-md border border-[#1f1f1f] bg-[#0d0d0d] hover:border-[#3f3f46] hover:bg-[#111] p-5 transition-colors"
                            >
                                <div className="flex items-start justify-between">
                                    <div
                                        className="w-9 h-9 rounded-sm flex items-center justify-center"
                                        style={{
                                            backgroundColor: `${t.accent}15`,
                                            border: `1px solid ${t.accent}30`,
                                        }}
                                    >
                                        <Icon size={18} weight="duotone" style={{ color: t.accent }} />
                                    </div>
                                    <ArrowUpRight
                                        size={14}
                                        className="text-muted-foreground group-hover:text-foreground transition-colors"
                                    />
                                </div>
                                <div className="mt-5 font-display font-medium">{t.title}</div>
                                <div className="mt-1 text-sm text-muted-foreground">
                                    {t.desc}
                                </div>
                            </Link>
                        );
                    })}
                </div>
            </section>

            {/* Recent */}
            <section>
                <div className="mb-4 flex items-end justify-between">
                    <div>
                        <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                            Activity
                        </div>
                        <h2 className="font-display text-xl font-medium tracking-tight">
                            Recent reports
                        </h2>
                    </div>
                    <Link
                        to="/reports"
                        className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground hover:text-foreground flex items-center gap-1"
                    >
                        View all <ArrowUpRight size={12} />
                    </Link>
                </div>
                <div className="rounded-md border border-[#1f1f1f] bg-[#0d0d0d] overflow-hidden">
                    {loading ? (
                        <div className="p-6 font-mono text-xs text-muted-foreground">
                            loading…
                        </div>
                    ) : reports.length === 0 ? (
                        <div className="p-10 text-center">
                            <ChartLineUp
                                size={28}
                                weight="duotone"
                                className="mx-auto text-muted-foreground"
                            />
                            <div className="mt-3 text-sm text-muted-foreground">
                                No reports yet. Run your first comparison above.
                            </div>
                        </div>
                    ) : (
                        <table className="w-full text-sm">
                            <thead className="bg-[#0a0a0a] text-muted-foreground font-mono text-[10px] uppercase tracking-wider">
                                <tr>
                                    <th className="text-left px-4 py-2 font-medium">ID</th>
                                    <th className="text-left px-4 py-2 font-medium">Type</th>
                                    <th className="text-left px-4 py-2 font-medium">Verdict</th>
                                    <th className="text-left px-4 py-2 font-medium">Score</th>
                                    <th className="text-left px-4 py-2 font-medium">When</th>
                                </tr>
                            </thead>
                            <tbody>
                                {reports.map((r) => (
                                    <tr
                                        key={r.id}
                                        className="border-t border-[#1a1a1a] hover:bg-[#111] cursor-pointer"
                                        onClick={() =>
                                            (window.location.href = `/reports/${r.id}`)
                                        }
                                    >
                                        <td className="px-4 py-2.5 font-mono text-xs">
                                            {r.id.slice(0, 8)}
                                        </td>
                                        <td className="px-4 py-2.5 font-mono text-xs uppercase">
                                            {r.comparison_type}
                                        </td>
                                        <td className="px-4 py-2.5">
                                            <VerdictBadge passed={r.passed} testId={`verdict-${r.id}`} />
                                        </td>
                                        <td className="px-4 py-2.5 font-mono text-xs">
                                            {r.score?.toFixed(1)}
                                        </td>
                                        <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                                            {new Date(r.created_at).toLocaleString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </section>
        </div>
    );
}
