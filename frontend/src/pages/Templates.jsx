import { useEffect, useState } from "react";
import api from "../lib/api";
import { FileSpreadsheet, Film, Printer } from "lucide-react";

const teamMeta = {
  digital: { label: "Digital Production", icon: FileSpreadsheet, accent: "bg-blue-50 text-blue-700 border-blue-200" },
  print: { label: "Print Production", icon: Printer, accent: "bg-amber-50 text-amber-700 border-amber-200" },
  video: { label: "Video / Moving Image", icon: Film, accent: "bg-purple-50 text-purple-700 border-purple-200" },
};

export default function Templates() {
  const [templates, setTemplates] = useState([]);

  useEffect(() => {
    api.get("/templates").then((r) => setTemplates(r.data));
  }, []);

  return (
    <div className="p-10 max-w-[1200px] mx-auto">
      <div className="mb-8">
        <div className="overline">Templates</div>
        <h1 className="font-display text-4xl font-bold tracking-tight">Spec sheet templates</h1>
        <p className="text-sm text-slate-500 mt-2">
          Per-team field schemas used for extraction and exports. Defaults shown below.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {templates.map((t) => {
          const meta = teamMeta[t.team];
          const Icon = meta?.icon || FileSpreadsheet;
          return (
            <div
              key={t.team}
              data-testid={`template-card-${t.team}`}
              className="border border-slate-200 p-5 rounded-sm bg-white"
            >
              <div className={`w-10 h-10 flex items-center justify-center border ${meta?.accent} mb-4`}>
                <Icon className="w-5 h-5" strokeWidth={1.8} />
              </div>
              <div className="font-display text-lg font-semibold tracking-tight">{meta?.label}</div>
              <div className="text-xs text-slate-500 mt-1 font-mono uppercase tracking-wider">
                {t.fields.length} fields
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {t.fields.map((f) => (
                  <span
                    key={f}
                    className="text-[11px] font-mono border border-slate-200 px-1.5 py-0.5 text-slate-700"
                  >
                    {f}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
