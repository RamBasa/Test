import { FilmReel, Sparkle } from "@phosphor-icons/react";
import { Header } from "@/pages/ImageCompare";

export default function AnimatedBanners() {
    return (
        <div className="max-w-5xl">
            <Header
                title="QC — Animated Banners"
                subtitle="Validate HTML5 / GIF / video banner packages against brand, size, duration, and animation rules."
            />

            <div className="mt-8 rounded-md border border-dashed border-[#262626] bg-[#0a0a0a] p-10 text-center">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-sm border border-[#1f1f1f] bg-[#0d0d0d] mb-4">
                    <FilmReel size={24} weight="duotone" className="text-[#007AFF]" />
                </div>
                <div className="font-display text-xl font-medium tracking-tight">
                    Coming soon
                </div>
                <div className="mt-2 text-sm text-muted-foreground max-w-xl mx-auto">
                    This tab is reserved for animated-banner QC. Share the exact ruleset
                    (file-size caps, duration limits, IAB sizes, clicktag detection,
                    looping rules, etc.) and I'll wire the engine here.
                </div>

                <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-3 max-w-3xl mx-auto text-left">
                    {[
                        "IAB standard sizes",
                        "File-size caps",
                        "Max animation duration",
                        "Loop count",
                        "Frame-rate ceiling",
                        "Polite/heavy file split",
                        "Clicktag presence",
                        "GWD / Studio detection",
                    ].map((t) => (
                        <div
                            key={t}
                            className="rounded-sm border border-[#1f1f1f] bg-[#0d0d0d] p-3"
                        >
                            <Sparkle
                                size={12}
                                weight="fill"
                                className="text-[#007AFF]"
                            />
                            <div className="mt-1 font-mono text-[11px]">{t}</div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
