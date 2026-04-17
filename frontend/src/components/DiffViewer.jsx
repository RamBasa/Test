import { useState } from "react";
import { Eye, EyeSlash, ArrowsHorizontal, Stack, Image as ImageIcon } from "@phosphor-icons/react";
import { resolveUrl } from "@/lib/api";

export default function DiffViewer({ referenceUrl, candidateUrl, overlayUrl, heatmapUrl }) {
    const [mode, setMode] = useState("split"); // split | overlay | heatmap | slider
    const [opacity, setOpacity] = useState(0.5);

    const ref = resolveUrl(referenceUrl);
    const cand = resolveUrl(candidateUrl);
    const overlay = resolveUrl(overlayUrl);
    const heat = resolveUrl(heatmapUrl);

    return (
        <div className="rounded-md border border-[#1f1f1f] bg-[#0a0a0a] overflow-hidden">
            <div className="h-10 flex items-center justify-between px-3 border-b border-[#1f1f1f] bg-[#0d0d0d]">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    visual diff
                </div>
                <div className="flex items-center gap-1">
                    {[
                        { k: "split", l: "Split", I: ArrowsHorizontal },
                        { k: "slider", l: "Slider", I: Stack },
                        { k: "overlay", l: "Boxes", I: Eye },
                        { k: "heatmap", l: "Heatmap", I: ImageIcon },
                    ].map(({ k, l, I }) => (
                        <button
                            key={k}
                            data-testid={`diff-mode-${k}`}
                            onClick={() => setMode(k)}
                            className={`flex items-center gap-1.5 px-2 py-1 rounded-sm font-mono text-[11px] transition-colors ${
                                mode === k
                                    ? "bg-[#151515] text-foreground"
                                    : "text-muted-foreground hover:text-foreground hover:bg-[#101010]"
                            }`}
                        >
                            <I size={12} />
                            {l}
                        </button>
                    ))}
                </div>
            </div>

            <div className="p-4 diff-checker-bg">
                {mode === "split" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-[#1f1f1f]">
                        <DiffPane label="REFERENCE" src={ref} />
                        <DiffPane label="CANDIDATE" src={cand} />
                    </div>
                )}

                {mode === "overlay" && (
                    <div className="flex justify-center">
                        <img
                            src={overlay || cand}
                            alt="overlay"
                            className="max-w-full max-h-[70vh] border border-[#1f1f1f]"
                        />
                    </div>
                )}

                {mode === "heatmap" && (
                    <div className="flex justify-center">
                        <img
                            src={heat || cand}
                            alt="heatmap"
                            className="max-w-full max-h-[70vh] border border-[#1f1f1f]"
                        />
                    </div>
                )}

                {mode === "slider" && (
                    <div className="flex flex-col items-center gap-3">
                        <div className="relative border border-[#1f1f1f] max-w-full">
                            <img
                                src={ref}
                                alt="reference"
                                className="block max-w-full max-h-[70vh]"
                            />
                            <img
                                src={cand}
                                alt="candidate"
                                style={{ opacity }}
                                className="absolute inset-0 w-full h-full object-contain"
                            />
                        </div>
                        <div className="w-full max-w-md flex items-center gap-3 font-mono text-[11px]">
                            <EyeSlash size={14} />
                            <input
                                type="range"
                                min={0}
                                max={1}
                                step={0.01}
                                value={opacity}
                                onChange={(e) => setOpacity(parseFloat(e.target.value))}
                                className="flex-1 accent-[#007AFF]"
                                data-testid="diff-slider-range"
                            />
                            <Eye size={14} />
                            <span className="tabular-nums w-8 text-right">
                                {Math.round(opacity * 100)}%
                            </span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

function DiffPane({ label, src }) {
    return (
        <div className="bg-[#0a0a0a]">
            <div className="px-3 py-2 border-b border-[#1f1f1f] flex items-center justify-between bg-[#0d0d0d]">
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {label}
                </span>
            </div>
            <div className="p-4 flex items-center justify-center min-h-[240px]">
                {src ? (
                    <img src={src} alt={label} className="max-w-full max-h-[65vh]" />
                ) : (
                    <div className="font-mono text-[11px] text-muted-foreground">no file</div>
                )}
            </div>
        </div>
    );
}
