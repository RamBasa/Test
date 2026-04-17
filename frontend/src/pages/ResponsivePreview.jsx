import { useState } from "react";
import { DeviceMobile, DeviceTablet, Laptop, Monitor, ArrowClockwise } from "@phosphor-icons/react";
import { Header } from "@/pages/ImageCompare";

const DEVICES = [
    { label: "Mobile", width: 375, height: 667, Icon: DeviceMobile },
    { label: "Tablet", width: 768, height: 1024, Icon: DeviceTablet },
    { label: "Laptop", width: 1280, height: 800, Icon: Laptop },
    { label: "Desktop", width: 1920, height: 1080, Icon: Monitor },
];

export default function ResponsivePreview() {
    const [url, setUrl] = useState("https://example.com");
    const [activeUrl, setActiveUrl] = useState("");
    const [key, setKey] = useState(0);

    const go = (e) => {
        e?.preventDefault?.();
        let u = url.trim();
        if (!/^https?:\/\//.test(u)) u = "https://" + u;
        setActiveUrl(u);
        setKey((k) => k + 1);
    };

    return (
        <div>
            <Header
                title="Responsive preview"
                subtitle="Inspect any URL across four standard viewports side by side."
            />

            <form
                onSubmit={go}
                className="mt-6 flex items-center gap-2 max-w-2xl"
                data-testid="responsive-form"
            >
                <input
                    data-testid="responsive-url"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://your-site.com"
                    className="flex-1 h-10 px-3 rounded-sm bg-[#0d0d0d] border border-[#1f1f1f] focus:border-[#007AFF] outline-none text-sm font-mono"
                />
                <button
                    data-testid="responsive-load"
                    className="h-10 px-4 rounded-sm bg-[#007AFF] hover:bg-[#0056B3] text-white font-medium text-sm"
                >
                    Load
                </button>
                <button
                    type="button"
                    data-testid="responsive-refresh"
                    onClick={() => setKey((k) => k + 1)}
                    className="h-10 px-3 rounded-sm border border-[#1f1f1f] hover:border-[#3f3f46] text-sm"
                    title="Refresh"
                >
                    <ArrowClockwise size={14} />
                </button>
            </form>

            {activeUrl ? (
                <div className="mt-8 grid grid-cols-1 xl:grid-cols-2 gap-5">
                    {DEVICES.map(({ label, width, height, Icon }) => (
                        <div
                            key={label}
                            className="rounded-md border border-[#1f1f1f] bg-[#0d0d0d] overflow-hidden"
                        >
                            <div className="px-3 h-10 border-b border-[#1f1f1f] flex items-center justify-between bg-[#0a0a0a]">
                                <div className="flex items-center gap-2">
                                    <Icon size={14} className="text-[#007AFF]" />
                                    <span className="font-mono text-[11px] uppercase tracking-wider">
                                        {label}
                                    </span>
                                </div>
                                <span className="font-mono text-[10px] text-muted-foreground">
                                    {width}×{height}
                                </span>
                            </div>
                            <div className="p-4 flex items-start justify-center overflow-auto">
                                <div
                                    className="bg-white rounded-sm border border-[#1f1f1f]"
                                    style={{
                                        width,
                                        height,
                                        transform: `scale(${Math.min(1, 420 / width)})`,
                                        transformOrigin: "top left",
                                        marginBottom: `-${Math.max(0, height - Math.min(height, 420 * (height / width)))}px`,
                                    }}
                                >
                                    <iframe
                                        key={`${label}-${key}`}
                                        title={label}
                                        src={activeUrl}
                                        sandbox="allow-same-origin allow-scripts"
                                        style={{ width, height, border: 0 }}
                                    />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="mt-10 p-10 rounded-md border border-dashed border-[#262626] bg-[#0a0a0a] text-center">
                    <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                        enter a url above to preview across devices
                    </div>
                </div>
            )}
        </div>
    );
}
