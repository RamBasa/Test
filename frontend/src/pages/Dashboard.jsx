import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, FileSpreadsheet, FileText, Film, Plus, Printer } from "lucide-react";
import api from "../lib/api";
import { Button } from "../components/ui/button";

const teamMeta = {
  digital: { label: "Digital Production", icon: FileSpreadsheet, color: "bg-blue-50 text-blue-700 border-blue-200" },
  print: { label: "Print Production", icon: Printer, color: "bg-amber-50 text-amber-700 border-amber-200" },
  video: { label: "Video / Moving Image", icon: Film, color: "bg-purple-50 text-purple-700 border-purple-200" },
};

export default function Dashboard() {
  const [briefs, setBriefs] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/briefs").then((r) => {
      setBriefs(r.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const byTeam = (team) => briefs.filter((b) => b.team === team).length;

  return (
    <div className="p-10 max-w-[1400px] mx-auto">
      <div className="flex items-end justify-between mb-10">
        <div>
          <div className="overline mb-2">Dashboard</div>
          <h1 className="font-display text-4xl font-bold tracking-tight">Studio overview</h1>
          <p className="text-sm text-slate-500 mt-2">
            All briefs, templates and activity across production teams.
          </p>
        </div>
        <Button
          data-testid="dashboard-new-brief"
          onClick={() => navigate("/workspace")}
          className="h-10 rounded-sm bg-slate-900 hover:bg-slate-800 text-white"
        >
          <Plus className="w-4 h-4 mr-2" />
          New brief
        </Button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-10">
        <StatCard label="Total briefs" value={briefs.length} testid="stat-total" />
        <StatCard label="Digital" value={byTeam("digital")} testid="stat-digital" />
        <StatCard label="Print" value={byTeam("print")} testid="stat-print" />
        <StatCard label="Video" value={byTeam("video")} testid="stat-video" />
      </div>

      {/* Team templates */}
      <div className="mb-10">
        <div className="overline mb-3">Quick start by team</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Object.entries(teamMeta).map(([key, meta]) => {
            const Icon = meta.icon;
            return (
              <Link
                key={key}
                to={`/workspace?team=${key}`}
                data-testid={`quick-start-${key}`}
                className="group border border-slate-200 p-5 rounded-sm hover:border-slate-900 transition-colors bg-white"
              >
                <div className={`w-10 h-10 flex items-center justify-center border ${meta.color} mb-4`}>
                  <Icon className="w-5 h-5" strokeWidth={1.8} />
                </div>
                <div className="font-display text-lg font-semibold tracking-tight">{meta.label}</div>
                <div className="text-sm text-slate-500 mt-1">
                  Start a new spec sheet for the {meta.label.toLowerCase()} team.
                </div>
                <div className="mt-4 flex items-center gap-2 text-sm font-medium text-slate-700 group-hover:text-slate-900">
                  Open workspace <ArrowRight className="w-4 h-4" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Recent briefs */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="overline">Recent briefs</div>
          <Link to="/archive" className="text-xs text-blue-600 hover:underline">
            View all
          </Link>
        </div>
        <div className="border border-slate-200 rounded-sm bg-white overflow-hidden">
          {loading ? (
            <div className="p-8 text-sm text-slate-500">Loading…</div>
          ) : briefs.length === 0 ? (
            <div className="p-10 text-center">
              <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" strokeWidth={1.5} />
              <div className="text-sm text-slate-500">No briefs yet. Upload your first media plan.</div>
              <Button
                onClick={() => navigate("/workspace")}
                className="mt-4 rounded-sm bg-slate-900 hover:bg-slate-800 text-white"
                data-testid="empty-state-new-brief"
              >
                <Plus className="w-4 h-4 mr-2" />
                New brief
              </Button>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold">Campaign</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Team</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Source</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Lines</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Updated</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {briefs.slice(0, 10).map((b) => (
                  <tr
                    key={b.id}
                    className="border-t border-slate-100 hover:bg-slate-50 cursor-pointer"
                    onClick={() => navigate(`/workspace/${b.id}`)}
                    data-testid={`brief-row-${b.id}`}
                  >
                    <td className="px-4 py-3 font-medium">{b.campaign}</td>
                    <td className="px-4 py-3">
                      <span className="text-xs uppercase tracking-wider border border-slate-200 px-2 py-0.5 rounded-sm">
                        {b.team}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500 font-mono text-xs">{b.source_filename}</td>
                    <td className="px-4 py-3 font-mono">{b.line_items?.length || 0}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs">
                      {new Date(b.updated_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <ArrowRight className="w-4 h-4 inline text-slate-400" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, testid }) {
  return (
    <div className="border border-slate-200 p-5 rounded-sm bg-white" data-testid={testid}>
      <div className="overline text-[10px]">{label}</div>
      <div className="font-display text-3xl font-bold tracking-tight mt-2 tabular-nums">{value}</div>
    </div>
  );
}
