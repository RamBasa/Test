import { useAuth } from "../contexts/AuthContext";

export default function Settings() {
  const { user } = useAuth();
  return (
    <div className="p-10 max-w-[900px] mx-auto">
      <div className="overline">Settings</div>
      <h1 className="font-display text-4xl font-bold tracking-tight">Profile</h1>
      <div className="mt-8 border border-slate-200 rounded-sm bg-white p-6 space-y-4">
        <KV k="Name" v={user?.name || "—"} />
        <KV k="Email" v={user?.email || "—"} />
        <KV k="User ID" v={user?.id || "—"} mono />
      </div>
      <div className="mt-8 border border-slate-200 rounded-sm bg-white p-6">
        <div className="overline mb-3">About</div>
        <p className="text-sm text-slate-600 leading-relaxed">
          Briefing Architect automates spec-sheet creation from Excel, DOCX, PDF and PPTX
          media plans. Built for Digital Production, Print Production and Video (Moving
          Image) teams. Extraction powered by GPT-5.2 via Emergent Universal Key.
        </p>
      </div>
    </div>
  );
}

function KV({ k, v, mono }) {
  return (
    <div className="grid grid-cols-[160px_1fr] gap-4 items-center">
      <div className="text-[10px] uppercase tracking-wider text-slate-500">{k}</div>
      <div className={`text-sm ${mono ? "font-mono" : ""}`}>{v}</div>
    </div>
  );
}
