import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import api from "../lib/api";
import { Button } from "../components/ui/button";

export default function Archive() {
  const [briefs, setBriefs] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const load = () => {
    setLoading(true);
    api.get("/briefs").then((r) => {
      setBriefs(r.data);
      setLoading(false);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const remove = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm("Delete this brief?")) return;
    try {
      await api.delete(`/briefs/${id}`);
      toast.success("Deleted");
      load();
    } catch {
      toast.error("Delete failed");
    }
  };

  return (
    <div className="p-10 max-w-[1400px] mx-auto">
      <div className="mb-8">
        <div className="overline">Archive</div>
        <h1 className="font-display text-4xl font-bold tracking-tight">All briefs</h1>
      </div>

      <div className="border border-slate-200 rounded-sm bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Loading…</div>
        ) : briefs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No briefs yet.
            <Button
              onClick={() => navigate("/workspace")}
              className="ml-3 rounded-sm bg-slate-900 hover:bg-slate-800 text-white"
            >
              Create one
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
                <th className="text-left px-4 py-2.5 font-semibold">Created</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {briefs.map((b) => (
                <tr
                  key={b.id}
                  onClick={() => navigate(`/workspace/${b.id}`)}
                  className="border-t border-slate-100 hover:bg-slate-50 cursor-pointer"
                  data-testid={`archive-row-${b.id}`}
                >
                  <td className="px-4 py-3 font-medium">
                    <div className="flex items-center gap-2">
                      {b.campaign}
                      {b.is_owner === false && (
                        <span className="text-[9px] font-mono uppercase tracking-wider bg-blue-100 text-blue-800 px-1.5 py-0.5">
                          Shared
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 uppercase text-xs tracking-wider">{b.team}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{b.source_filename}</td>
                  <td className="px-4 py-3 font-mono">{b.line_items?.length || 0}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs">
                    {new Date(b.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {b.is_owner !== false && (
                      <button
                        onClick={(e) => remove(b.id, e)}
                        data-testid={`delete-brief-${b.id}`}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
