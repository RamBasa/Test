import { useState } from "react";
import { toast } from "sonner";
import { Play, Spinner, TextAa } from "@phosphor-icons/react";
import UploadZone from "@/components/UploadZone";
import { API, resolveUrl } from "@/lib/api";
import axios from "axios";
import { Header } from "@/pages/ImageCompare";

export default function FontDetect() {
    const [image, setImage] = useState(null);
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState(null);

    const run = async () => {
        if (!image) return toast.error("Upload an image.");
        setBusy(true);
        setResult(null);
        try {
            const fd = new FormData();
            fd.append("image", image);
            const { data } = await axios.post(`${API}/qc/font`, fd);
            setResult(data);
            if (!data.vlm_available) {
                toast.warning(
                    "VLM disabled. Set QC_ENABLE_VLM=1 in backend .env to enable.",
                );
            } else if (data.samples.length === 0) {
                toast.message("VLM returned a free-form description.");
            } else {
                toast.success(`Identified ${data.samples.length} typeface(s).`);
            }
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Font detection failed");
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="max-w-5xl">
            <Header
                title="Font detection"
                subtitle="AI-powered typeface identification using a local vision-language model. Upload a creative and the model will return likely font families, weights, and usage."
            />

            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <UploadZone
                    label="Creative asset"
                    testId="font-image"
                    accept="image/*"
                    file={image}
                    onFile={setImage}
                    hint="png · jpg · webp"
                />
                <div className="rounded-md border border-dashed border-[#262626] bg-[#0a0a0a] p-5 flex flex-col justify-center">
                    <TextAa
                        size={28}
                        weight="duotone"
                        className="text-[#007AFF]"
                    />
                    <div className="mt-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        powered by
                    </div>
                    <div className="mt-1 font-display text-lg">
                        Local VLM — Qwen2-VL / Moondream / SmolVLM
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-muted-foreground">
                        Set <span className="text-foreground">QC_VLM_MODEL</span> env to
                        switch between tiers. Inference is fully offline after first run.
                    </div>
                </div>
            </div>

            <div className="mt-6 flex justify-end">
                <button
                    data-testid="run-font-detect"
                    onClick={run}
                    disabled={busy || !image}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[#007AFF] hover:bg-[#0056B3] disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-sm transition-colors"
                >
                    {busy ? (
                        <Spinner size={14} className="animate-spin" />
                    ) : (
                        <Play size={14} weight="fill" />
                    )}
                    Detect typefaces
                </button>
            </div>

            {result && (
                <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-5" data-testid="font-result">
                    <div className="rounded-md border border-[#1f1f1f] bg-[#0d0d0d] p-4">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                            source asset
                        </div>
                        {result.image_url && (
                            <img
                                src={resolveUrl(result.image_url)}
                                alt="asset"
                                className="mt-3 rounded-sm border border-[#1f1f1f] max-w-full"
                            />
                        )}
                    </div>
                    <div className="rounded-md border border-[#1f1f1f] bg-[#0d0d0d] p-4 space-y-4">
                        <div>
                            <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                                parsed typefaces · {result.samples.length}
                            </div>
                            {result.samples.length === 0 ? (
                                <div className="mt-3 font-mono text-xs text-muted-foreground">
                                    No structured samples parsed.
                                </div>
                            ) : (
                                <div className="mt-3 space-y-2">
                                    {result.samples.map((s, i) => (
                                        <div
                                            key={i}
                                            className="flex items-start gap-3 p-3 rounded-sm border border-[#1f1f1f] bg-[#0a0a0a]"
                                        >
                                            <TextAa
                                                size={18}
                                                weight="duotone"
                                                className="text-[#007AFF] mt-0.5 shrink-0"
                                            />
                                            <div className="flex-1">
                                                <div className="font-display font-medium">
                                                    {s.family}
                                                </div>
                                                <div className="flex items-center gap-2 mt-0.5 font-mono text-[11px] text-muted-foreground">
                                                    {s.weight && <span>weight · {s.weight}</span>}
                                                    {s.usage && <span>· usage · {s.usage}</span>}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        <div>
                            <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                                raw model output
                            </div>
                            <pre className="mt-2 font-mono text-xs text-foreground whitespace-pre-wrap max-h-64 overflow-auto">
                                {result.raw || "(empty)"}
                            </pre>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
