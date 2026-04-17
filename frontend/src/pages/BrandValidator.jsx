import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Play, Spinner, Plus, X } from "@phosphor-icons/react";
import UploadZone from "@/components/UploadZone";
import { runBrandValidate } from "@/lib/api";
import { Header } from "@/pages/ImageCompare";

export default function BrandValidator() {
    const nav = useNavigate();
    const [image, setImage] = useState(null);
    const [hex, setHex] = useState("#007AFF");
    const [palette, setPalette] = useState(["#007AFF", "#0A0A0A", "#FFFFFF"]);
    const [busy, setBusy] = useState(false);

    const add = () => {
        const v = hex.trim().toUpperCase();
        if (!/^#[0-9A-F]{6}$/.test(v)) return toast.error("Use #RRGGBB format");
        if (palette.includes(v)) return;
        setPalette([...palette, v]);
        setHex("");
    };

    const remove = (c) => setPalette(palette.filter((x) => x !== c));

    const run = async () => {
        if (!image) return toast.error("Upload an image.");
        setBusy(true);
        try {
            const r = await runBrandValidate(image, palette.join(","));
            toast.success(`Report ${r.passed ? "PASSED" : "FAILED"}`);
            nav(`/reports/${r.id}`);
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Validation failed");
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="max-w-5xl">
            <Header
                title="Brand validation"
                subtitle="Extract the dominant palette from an asset and verify it matches the approved brand colors."
            />

            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <UploadZone
                    label="Asset to validate"
                    testId="brand-image"
                    accept="image/*"
                    file={image}
                    onFile={setImage}
                    hint="png · jpg · webp"
                />
                <div className="rounded-md border border-[#1f1f1f] bg-[#0d0d0d] p-4">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        Approved brand palette
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                        <input
                            data-testid="brand-hex-input"
                            value={hex}
                            onChange={(e) => setHex(e.target.value)}
                            placeholder="#007AFF"
                            className="flex-1 h-9 px-3 rounded-sm bg-[#0a0a0a] border border-[#1f1f1f] focus:border-[#007AFF] outline-none text-sm font-mono"
                        />
                        <button
                            data-testid="brand-hex-add"
                            onClick={add}
                            className="h-9 px-3 rounded-sm border border-[#1f1f1f] hover:border-[#3f3f46] flex items-center gap-1 text-sm"
                        >
                            <Plus size={12} />
                            Add
                        </button>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2" data-testid="brand-palette">
                        {palette.length === 0 && (
                            <div className="font-mono text-[11px] text-muted-foreground">
                                no colors yet
                            </div>
                        )}
                        {palette.map((c) => (
                            <div
                                key={c}
                                className="flex items-center gap-2 px-2 py-1 rounded-sm border border-[#1f1f1f] bg-[#0a0a0a]"
                            >
                                <div
                                    className="w-3.5 h-3.5 rounded-sm border border-[#262626]"
                                    style={{ backgroundColor: c }}
                                />
                                <span className="font-mono text-xs">{c}</span>
                                <button
                                    onClick={() => remove(c)}
                                    className="text-muted-foreground hover:text-foreground"
                                >
                                    <X size={10} />
                                </button>
                            </div>
                        ))}
                    </div>
                    <div className="mt-4 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        tolerance · 35 (rgb euclidean)
                    </div>
                </div>
            </div>

            <div className="mt-6 flex justify-end">
                <button
                    data-testid="run-brand-validate"
                    onClick={run}
                    disabled={busy || !image}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[#007AFF] hover:bg-[#0056B3] disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-sm transition-colors"
                >
                    {busy ? (
                        <Spinner size={14} className="animate-spin" />
                    ) : (
                        <Play size={14} weight="fill" />
                    )}
                    Validate brand
                </button>
            </div>
        </div>
    );
}
