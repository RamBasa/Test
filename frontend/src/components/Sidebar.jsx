import React from "react";
import { NavLink } from "react-router-dom";
import { Page, MultiplePages, Mail, InfoCircle, SendMail } from "iconoir-react";

const items = [
  { to: "/", label: "Image → HTML", icon: Page, testid: "tab-image-html", end: true },
  { to: "/emailer", label: "Image → Emailer", icon: SendMail, testid: "tab-image-emailer" },
  { to: "/pdf", label: "PDF → Image", icon: MultiplePages, testid: "tab-pdf-image" },
  { to: "/eml", label: "EML → Image", icon: Mail, testid: "tab-eml-image" },
];

export default function Sidebar() {
  return (
    <aside
      className="flex flex-col h-screen w-full md:w-[260px] shrink-0 bg-[var(--bg-surface)] border-r border-[var(--text-primary)]"
      data-testid="sidebar"
    >
      {/* Brand */}
      <div className="border-b border-[var(--text-primary)] px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-[var(--text-primary)] text-white flex items-center justify-center font-black text-sm">
            CK
          </div>
          <div className="flex flex-col leading-tight">
            <span className="font-black tracking-tight text-[17px]">CONVERTKIT</span>
            <span className="mono text-[10px] tracking-[0.25em] text-[var(--text-secondary)]">
              LOCAL · V1.0
            </span>
          </div>
        </div>
      </div>

      {/* Overline */}
      <div className="px-5 pt-6 pb-3">
        <span className="overline">Conversions</span>
      </div>

      {/* Nav */}
      <nav className="flex flex-col" data-testid="sidebar-nav">
        {items.map(({ to, label, icon: Icon, testid, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            data-testid={testid}
            className={({ isActive }) =>
              [
                "flex items-center gap-3 px-5 py-3.5 text-[13px] font-bold border-b border-[var(--bg-grid)] transition-colors",
                isActive
                  ? "bg-[var(--ck-accent)] text-white"
                  : "text-[var(--text-primary)] hover:bg-[var(--bg-main)]",
              ].join(" ")
            }
          >
            <Icon width={16} height={16} strokeWidth={1.6} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Footer info */}
      <div className="mt-auto border-t border-[var(--text-primary)] p-5">
        <div className="flex items-start gap-2 text-xs text-[var(--text-secondary)]">
          <InfoCircle width={14} height={14} strokeWidth={1.6} className="mt-0.5 shrink-0" />
          <span>
            Fully local processing. No cloud LLM calls. Powered by OpenCV, Tesseract, Poppler &amp;
            Chromium.
          </span>
        </div>
      </div>
    </aside>
  );
}
