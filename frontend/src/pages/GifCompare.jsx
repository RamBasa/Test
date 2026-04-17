import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Play, Spinner } from "@phosphor-icons/react";
import UploadZone from "@/components/UploadZone";
import { runGifCompare } from "@/lib/api";
import { Header } from "@/pages/ImageCompare";

export default function GifCompare() {
    const nav = useNavigate();
    const [ref, setRef] = useState(null);
    const [cand, setCand] = useState(null);
    const [busy, setBusy] = useState(false);

    const run = async () => {
        if (!ref || !cand) return toast.error("Upload both GIFs.");
        setBusy(true);
        try {
            const r = await runGifCompare(ref, cand);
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
                title="GIF / motion diff"
                subtitle="Frame-by-frame SSIM + pixel delta, duration and frame count validation."
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                <UploadZone
                    label="Reference GIF"
                    testId="gif-ref"
                    accept=".gif,image/gif"
                    file={ref}
                    onFile={setRef}
                    hint="up to 120 frames"
                />
                <UploadZone
                    label="Candidate GIF"
                    testId="gif-cand"
                    accept=".gif,image/gif"
                    file={cand}
                    onFile={setCand}
                    hint="up to 120 frames"
                />
            </div>

            <div className="mt-6 flex items-center justify-between">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    pillow · imagesequence · ssim per frame
                </div>
                <button
                    data-testid="run-gif-compare"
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
