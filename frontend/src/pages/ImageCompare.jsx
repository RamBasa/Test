import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Play, Spinner } from "@phosphor-icons/react";
import UploadZone from "@/components/UploadZone";
import { runImageCompare } from "@/lib/api";

export default function ImageCompare() {
    const nav = useNavigate();
    const [ref, setRef] = useState(null);
    const [cand, setCand] = useState(null);
    const [busy, setBusy] = useState(false);

    const run = async () => {
        if (!ref || !cand) {
            toast.error("Upload both reference and candidate images.");
            return;
        }
        setBusy(true);
        try {
            const r = await runImageCompare(ref, cand);
            toast.success(`Report ${r.passed ? "PASSED" : "FAILED"} · ${r.score.toFixed(1)}/100`);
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
                title="Image diff"
                subtitle="Pixel diff, structural similarity (SSIM), perceptual hash, bounding boxes."
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                <UploadZone
                    label="Reference (truth)"
                    testId="image-ref"
                    accept="image/*"
                    file={ref}
                    onFile={setRef}
                    hint="png · jpg · webp"
                />
                <UploadZone
                    label="Candidate (to validate)"
                    testId="image-cand"
                    accept="image/*"
                    file={cand}
                    onFile={setCand}
                    hint="png · jpg · webp"
                />
            </div>

            <div className="mt-6 flex items-center justify-between">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    threshold · 30 grayscale · min-area 40px · k=ssim+phash
                </div>
                <button
                    data-testid="run-image-compare"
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

export function Header({ title, subtitle }) {
    return (
        <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Validation tool
            </div>
            <h1 className="font-display text-2xl lg:text-3xl font-semibold tracking-tight mt-1">
                {title}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground max-w-2xl">{subtitle}</p>
        </div>
    );
}
