import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Trash, FileText, ArrowUpRight } from "@phosphor-icons/react";
import { deleteReport, listReports } from "@/lib/api";
import { VerdictBadge } from "@/components/StatusBadge";
import { Header } from "@/pages/ImageCompare";

export default function Reports() {
    const [reports, setReports] = useState([]);
    const [loading, setLoading] = useState(true);

    const refresh = () =>
        listReports(200)
            .then((d) => setReports(d.reports || []))
            .finally(() => setLoading(false));

    useEffect(() => {
        refresh();
    }, []);

    const onDelete = async (e, id) => {
        e.preventDefault();
        e.stopPropagation();
        try {
            await deleteReport(id);
            toast.success("Report deleted");
            setReports((xs) => xs.filter((r) => r.id !== id));
        } catch {
            toast.error("Delete failed");
        }
    };

    return (
        <div>
            <Header
                title="Reports"
                subtitle="Every QC run is persisted. Open a report to inspect diffs, issues, and export PDF / JSON."
            />

            <div className="mt-6 rounded-md border border-[#1f1f1f] bg-[#0d0d0d] overflow-hidden">
                {loading ? (
                    <div className="p-6 font-mono text-xs text-muted-foreground">
                        loading…
                    </div>
                ) : reports.length === 0 ? (
                    <div className="p-10 text-center">
                        <FileText
                            size={28}
                            weight="duotone"
                            className="mx-auto text-muted-foreground"
                        />
                        <div className="mt-3 text-sm text-muted-foreground">
                            No reports yet.
                        </div>
                    </div>
                ) : (
                    <table className="w-full text-sm" data-testid="reports-table">
                        <thead className="bg-[#0a0a0a] text-muted-foreground font-mono text-[10px] uppercase tracking-wider">
                            <tr>
                                <th className="text-left px-4 py-2 font-medium">ID</th>
                                <th className="text-left px-4 py-2 font-medium">Type</th>
                                <th className="text-left px-4 py-2 font-medium">Verdict</th>
                                <th className="text-left px-4 py-2 font-medium">Score</th>
                                <th className="text-left px-4 py-2 font-medium">Issues</th>
                                <th className="text-left px-4 py-2 font-medium">Duration</th>
                                <th className="text-left px-4 py-2 font-medium">When</th>
                                <th className="px-4 py-2"></th>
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
                                        <VerdictBadge
                                            passed={r.passed}
                                            testId={`verdict-row-${r.id}`}
                                        />
                                    </td>
                                    <td className="px-4 py-2.5 font-mono text-xs">
                                        {r.score?.toFixed(1)}
                                    </td>
                                    <td className="px-4 py-2.5 font-mono text-xs">
                                        {r.issues?.length ?? 0}
                                    </td>
                                    <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                                        {r.duration_ms
                                            ? `${r.duration_ms.toFixed(0)}ms`
                                            : "—"}
                                    </td>
                                    <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                                        {new Date(r.created_at).toLocaleString()}
                                    </td>
                                    <td className="px-4 py-2.5 flex items-center gap-2 justify-end">
                                        <Link
                                            to={`/reports/${r.id}`}
                                            data-testid={`report-open-${r.id}`}
                                            className="p-1 text-muted-foreground hover:text-foreground"
                                        >
                                            <ArrowUpRight size={14} />
                                        </Link>
                                        <button
                                            data-testid={`report-delete-${r.id}`}
                                            onClick={(e) => onDelete(e, r.id)}
                                            className="p-1 text-muted-foreground hover:text-brand-fail"
                                        >
                                            <Trash size={14} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}
