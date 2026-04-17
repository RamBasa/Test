import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FileSpreadsheet, Film, Pencil, Plus, Printer, RotateCcw, Save, Trash2, X } from "lucide-react";
import api from "../lib/api";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";

const teamMeta = {
  digital: { label: "Digital Production", icon: FileSpreadsheet, accent: "bg-blue-50 text-blue-700 border-blue-200" },
  print: { label: "Print Production", icon: Printer, accent: "bg-amber-50 text-amber-700 border-amber-200" },
  video: { label: "Video / Moving Image", icon: Film, accent: "bg-purple-50 text-purple-700 border-purple-200" },
};

export default function Templates() {
  const [templates, setTemplates] = useState([]);
  const [editing, setEditing] = useState(null); // team name
  const [draft, setDraft] = useState([]);
  const [newField, setNewField] = useState("");

  const load = () => {
    api.get("/templates").then((r) => setTemplates(r.data));
  };
  useEffect(load, []);

  const startEdit = (t) => {
    setEditing(t.team);
    setDraft(t.fields.filter((f) => f !== "line_id"));
    setNewField("");
  };

  const cancelEdit = () => {
    setEditing(null);
    setDraft([]);
    setNewField("");
  };

  const addField = () => {
    const clean = newField.trim().toLowerCase().replace(/\s+/g, "_");
    if (!clean) return;
    if (draft.includes(clean)) {
      toast.error("Field already exists");
      return;
    }
    setDraft([...draft, clean]);
    setNewField("");
  };

  const removeField = (idx) => {
    const copy = [...draft];
    copy.splice(idx, 1);
    setDraft(copy);
  };

  const save = async (team) => {
    try {
      await api.put(`/templates/${team}`, { fields: draft });
      toast.success("Template saved");
      cancelEdit();
      load();
    } catch {
      toast.error("Save failed");
    }
  };

  const reset = async (team) => {
    if (!window.confirm("Reset this template to default fields?")) return;
    try {
      await api.delete(`/templates/${team}`);
      toast.success("Reset to default");
      load();
    } catch {
      toast.error("Reset failed");
    }
  };

  return (
    <div className="p-10 max-w-[1200px] mx-auto">
      <div className="mb-8">
        <div className="overline">Templates</div>
        <h1 className="font-display text-4xl font-bold tracking-tight">Spec sheet templates</h1>
        <p className="text-sm text-slate-500 mt-2">
          Customize the fields each team cares about. Your templates drive LLM extraction and exports.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {templates.map((t) => {
          const meta = teamMeta[t.team];
          const Icon = meta?.icon || FileSpreadsheet;
          const isEditing = editing === t.team;
          return (
            <div
              key={t.team}
              data-testid={`template-card-${t.team}`}
              className="border border-slate-200 p-5 rounded-sm bg-white flex flex-col"
            >
              <div className="flex items-start justify-between mb-3">
                <div className={`w-10 h-10 flex items-center justify-center border ${meta?.accent}`}>
                  <Icon className="w-5 h-5" strokeWidth={1.8} />
                </div>
                {t.is_custom && (
                  <span className="text-[9px] font-mono uppercase tracking-wider bg-amber-100 text-amber-800 px-1.5 py-0.5">
                    Custom
                  </span>
                )}
              </div>
              <div className="font-display text-lg font-semibold tracking-tight">{meta?.label}</div>
              <div className="text-xs text-slate-500 mt-1 font-mono uppercase tracking-wider">
                {(isEditing ? draft.length : t.fields.length)} fields
              </div>

              {!isEditing ? (
                <>
                  <div className="mt-4 flex flex-wrap gap-1.5 flex-1">
                    {t.fields.map((f) => (
                      <span
                        key={f}
                        className="text-[11px] font-mono border border-slate-200 px-1.5 py-0.5 text-slate-700"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button
                      onClick={() => startEdit(t)}
                      variant="outline"
                      size="sm"
                      data-testid={`edit-template-${t.team}`}
                      className="rounded-sm flex-1"
                    >
                      <Pencil className="w-3.5 h-3.5 mr-1.5" /> Edit
                    </Button>
                    {t.is_custom && (
                      <Button
                        onClick={() => reset(t.team)}
                        variant="outline"
                        size="sm"
                        data-testid={`reset-template-${t.team}`}
                        className="rounded-sm"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-4 space-y-1 flex-1">
                    <div className="flex flex-wrap gap-1.5">
                      <span className="text-[11px] font-mono border border-slate-900 bg-slate-900 text-white px-1.5 py-0.5">
                        line_id
                      </span>
                      {draft.map((f, i) => (
                        <span
                          key={f}
                          className="text-[11px] font-mono border border-slate-300 px-1.5 py-0.5 text-slate-700 flex items-center gap-1"
                        >
                          {f}
                          <button
                            type="button"
                            onClick={() => removeField(i)}
                            data-testid={`remove-field-${t.team}-${f}`}
                            className="text-slate-400 hover:text-red-600"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-1 pt-2">
                      <Input
                        value={newField}
                        onChange={(e) => setNewField(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addField();
                          }
                        }}
                        data-testid={`new-field-input-${t.team}`}
                        placeholder="field_name"
                        className="h-8 text-xs rounded-sm font-mono"
                      />
                      <Button
                        type="button"
                        onClick={addField}
                        size="sm"
                        data-testid={`add-field-${t.team}`}
                        className="h-8 rounded-sm bg-slate-900 hover:bg-slate-800"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button
                      onClick={() => save(t.team)}
                      size="sm"
                      data-testid={`save-template-${t.team}`}
                      className="rounded-sm flex-1 bg-slate-900 hover:bg-slate-800 text-white"
                    >
                      <Save className="w-3.5 h-3.5 mr-1.5" /> Save
                    </Button>
                    <Button
                      onClick={cancelEdit}
                      variant="outline"
                      size="sm"
                      className="rounded-sm"
                    >
                      Cancel
                    </Button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
