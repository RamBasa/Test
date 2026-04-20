import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
    GridFour,
    Image,
    Code,
    FilmStrip,
    DeviceMobile,
    DeviceTablet,
    FilmReel,
    Palette,
    TextAa,
    Stack,
    FileText,
    Scan,
    ArrowUpRight,
} from "@phosphor-icons/react";

const NAV = [
    { to: "/", label: "Dashboard", icon: GridFour, end: true },
    { to: "/compare/image", label: "Image Diff", icon: Image },
    { to: "/compare/html", label: "HTML / EML", icon: Code },
    { to: "/compare/gif", label: "GIF / Motion", icon: FilmStrip },
    { to: "/compare/responsive-emailer", label: "Responsive - Emailer", icon: DeviceMobile },
    { to: "/compare/responsive-html", label: "Responsive - HTML", icon: DeviceTablet },
    { to: "/compare/animated-banners", label: "QC Animated Banners", icon: FilmReel },
    { to: "/brand", label: "Brand Check", icon: Palette },
    { to: "/font", label: "Fonts", icon: TextAa },
    { to: "/batch", label: "Batch Runs", icon: Stack },
    { to: "/reports", label: "Reports", icon: FileText },
];

function Breadcrumbs() {
    const loc = useLocation();
    const match = NAV.find((n) =>
        n.end ? loc.pathname === n.to : loc.pathname.startsWith(n.to),
    );
    const label = match ? match.label : "QC";
    return (
        <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground tracking-wider uppercase">
            <span>qc</span>
            <span className="text-[#333]">/</span>
            <span className="text-foreground">{label}</span>
        </div>
    );
}

export default function Layout() {
    return (
        <div className="min-h-screen bg-[#0a0a0a] text-foreground">
            {/* Sidebar */}
            <aside
                data-testid="sidebar"
                className="fixed inset-y-0 left-0 w-56 border-r border-[#1a1a1a] bg-[#070707] flex flex-col z-30"
            >
                <div className="h-14 flex items-center gap-2 px-4 border-b border-[#1a1a1a]">
                    <div className="w-7 h-7 rounded-sm bg-[#007AFF] flex items-center justify-center">
                        <Scan size={16} weight="bold" className="text-white" />
                    </div>
                    <div className="leading-tight">
                        <div className="font-display font-semibold text-sm tracking-tight">
                            QCheck
                        </div>
                        <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                            validation suite
                        </div>
                    </div>
                </div>

                <nav className="flex-1 overflow-y-auto py-3">
                    <div className="px-3 pb-2 pt-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        Workspace
                    </div>
                    {NAV.map((item) => {
                        const Icon = item.icon;
                        return (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                end={item.end}
                                data-testid={`nav-${item.label.toLowerCase().replace(/\W+/g, "-")}`}
                                className={({ isActive }) =>
                                    `group flex items-center gap-2.5 px-3 py-2 mx-1 my-0.5 rounded-sm text-sm transition-colors ${
                                        isActive
                                            ? "bg-[#111] text-foreground border-l-2 border-[#007AFF] pl-[10px]"
                                            : "text-muted-foreground hover:bg-[#0f0f0f] hover:text-foreground border-l-2 border-transparent"
                                    }`
                                }
                            >
                                <Icon size={16} weight="regular" />
                                <span>{item.label}</span>
                            </NavLink>
                        );
                    })}
                </nav>

                <div className="border-t border-[#1a1a1a] p-3 space-y-2">
                    <a
                        href="https://github.com/QwenLM/Qwen2-VL"
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between px-2 py-1.5 rounded-sm text-xs text-muted-foreground hover:bg-[#0f0f0f] hover:text-foreground"
                    >
                        <span className="font-mono">Qwen-VL adapter</span>
                        <ArrowUpRight size={12} />
                    </a>
                    <div className="px-2 flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-pass"></span>
                        engine online
                    </div>
                </div>
            </aside>

            {/* Main */}
            <main className="pl-56 min-h-screen">
                <header className="sticky top-0 z-20 h-14 flex items-center justify-between px-6 bg-[#0a0a0a]/80 backdrop-blur-xl border-b border-[#1a1a1a]">
                    <Breadcrumbs />
                    <div className="flex items-center gap-3">
                        <div className="font-mono text-[10px] tracking-wider uppercase text-muted-foreground">
                            local · offline
                        </div>
                        <div
                            data-testid="engine-status"
                            className="flex items-center gap-2 px-2 py-1 bg-[#0f0f0f] border border-[#1f1f1f] rounded-sm font-mono text-[11px]"
                        >
                            <span className="w-1.5 h-1.5 rounded-full bg-brand-pass animate-pulse"></span>
                            opencv · ssim · phash
                        </div>
                    </div>
                </header>
                <div className="p-6 lg:p-8">
                    <Outlet />
                </div>
            </main>
        </div>
    );
}
