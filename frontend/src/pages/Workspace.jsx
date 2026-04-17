import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileDown,
  FileSpreadsheet,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Share2,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import api, { API } from "../lib/api";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import ShareDialog from "../components/ShareDialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";

const teamOptions = [
  { value: "digital", label: "Digital Production" },
  { value: "print", label: "Print Production" },
  { value: "video", label: "Video / Moving Image" },
];

// Superset of target spec-sheet fields across all 3 teams.
const MAPPING_TARGETS = [
  "campaign", "platform", "placement", "format", "dimensions",
  "aspect_ratio", "duration", "resolution", "file_type", "max_weight",
  "frame_rate", "codec", "audio", "trim_size", "bleed", "safe_area",
  "color_profile", "resolution_dpi", "language", "market",
  "start_date", "end_date", "deadline", "publication", "notes",
];

const ACCEPT = ".xlsx,.xls,.xlsm,.docx,.pdf,.pptx";

export default function Workspace() {
  const { briefId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const [brief, setBrief] = useState(null);
  const initialTeams = () => {
    const param = params.get("team");
    if (param) return [param];
    return ["digital", "print", "video"];
  };
  const [selectedTeams, setSelectedTeams] = useState(initialTeams);
  const [campaign, setCampaign] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null); // {type, sheets:[{name,headers,row_count}]}
  const [previewing, setPreviewing] = useState(false);
  const [sheetAssignments, setSheetAssignments] = useState({}); // {sheetName: [teams]}
  const [fieldMap, setFieldMap] = useState({}); // {headerName: targetField}
  const [uploading, setUploading] = useState(false);
  const [reextracting, setReextracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const isLoaded = !!brief;
  const isXlsx = preview?.type === "excel";
  const detectedHeaders = useMemo(() => {
    if (!preview?.sheets?.length) return [];
    const seen = new Set();
    const out = [];
    preview.sheets.forEach((s) =>
      (s.headers || []).forEach((h) => {
        if (h && !seen.has(h)) {
          seen.add(h);
          out.push(h);
        }
      })
    );
    return out;
  }, [preview]);

  useEffect(() => {
    if (!briefId) return;
    api.get(`/briefs/${briefId}`).then((r) => {
      setBrief(r.data);
      setSelectedTeams([r.data.team]);
      setCampaign(r.data.campaign);
    });
  }, [briefId]);

  const toggleTeam = (value) => {
    setSelectedTeams((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]
    );
  };

  // Auto-preview when a file is selected
  useEffect(() => {
    if (!file) {
      setPreview(null);
      setSheetAssignments({});
      setFieldMap({});
      return;
    }
    let cancelled = false;
    const fd = new FormData();
    fd.append("file", file);
    setPreviewing(true);
    api
      .post("/briefs/preview", fd, { headers: { "Content-Type": "multipart/form-data" } })
      .then((r) => {
        if (cancelled) return;
        setPreview(r.data);
        // Initialize sheet assignments: default every sheet to all currently-selected teams
        if (r.data.type === "excel") {
          const init = {};
          (r.data.sheets || []).forEach((s) => {
            init[s.name] = [...selectedTeams];
          });
          setSheetAssignments(init);
        } else {
          setSheetAssignments({});
        }
        setFieldMap({});
      })
      .catch(() => {
        if (!cancelled) setPreview(null);
      })
      .finally(() => {
        if (!cancelled) setPreviewing(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  // When user changes team selection after preview, keep sheet assignments in sync
  // (remove unchecked teams from every sheet)
  useEffect(() => {
    if (!preview || preview.type !== "excel") return;
    setSheetAssignments((prev) => {
      const next = {};
      Object.entries(prev).forEach(([sheet, teams]) => {
        next[sheet] = teams.filter((t) => selectedTeams.includes(t));
      });
      return next;
    });
  }, [selectedTeams, preview]);

  const toggleSheetTeam = (sheetName, teamValue) => {
    setSheetAssignments((prev) => {
      const cur = prev[sheetName] || [];
      return {
        ...prev,
        [sheetName]: cur.includes(teamValue)
          ? cur.filter((t) => t !== teamValue)
          : [...cur, teamValue],
      };
    });
  };

  // Build { team: [sheetNames] } from sheetAssignments
  const buildSheetSelection = useCallback(() => {
    if (!isXlsx) return null;
    const sel = {};
    selectedTeams.forEach((t) => {
      sel[t] = Object.entries(sheetAssignments)
        .filter(([, teams]) => teams.includes(t))
        .map(([sheet]) => sheet);
      if (sel[t].length === 0) delete sel[t];
    });
    return Object.keys(sel).length ? sel : null;
  }, [isXlsx, selectedTeams, sheetAssignments]);

  const buildFieldMapping = useCallback(() => {
    const entries = Object.entries(fieldMap).filter(([, v]) => v && v !== "none");
    return entries.length ? Object.fromEntries(entries) : null;
  }, [fieldMap]);

  const handleUpload = useCallback(async () => {
    if (!file) {
      toast.error("Select a file first");
      return;
    }
    if (selectedTeams.length === 0) {
      toast.error("Select at least one team");
      return;
    }
    const fd = new FormData();
    fd.append("file", file);
    fd.append("teams", selectedTeams.join(","));
    fd.append("campaign", campaign);
    const sel = buildSheetSelection();
    if (sel) fd.append("sheet_selection", JSON.stringify(sel));
    const fm = buildFieldMapping();
    if (fm) fd.append("field_mapping", JSON.stringify(fm));
    setUploading(true);
    try {
      const { data } = await api.post("/briefs/upload", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (data.bundle_id && Array.isArray(data.briefs)) {
        const first = data.briefs[0];
        navigate(`/workspace/${first.id}`, { replace: true });
        toast.success(
          `Generated ${data.briefs.length} spec sheets (${data.briefs
            .map((b) => b.team)
            .join(" · ")})`
        );
      } else {
        setBrief(data);
        navigate(`/workspace/${data.id}`, { replace: true });
        toast.success(`Extracted ${data.line_items?.length || 0} line items`);
      }
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Upload failed");
    } finally {
      setUploading(false);
    }
  }, [file, selectedTeams, campaign, navigate, buildSheetSelection, buildFieldMapping]);

  const handleReExtract = async () => {
    if (!brief?.id) return;
    setReextracting(true);
    try {
      const { data } = await api.post(`/briefs/${brief.id}/reextract`, {});
      setBrief((b) => ({ ...b, ...data }));
      toast.success(`Re-extracted ${data.line_items?.length || 0} line items`);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Re-extraction failed");
    } finally {
      setReextracting(false);
    }
  };

  const patchBrief = async (partial, silent = false) => {
    if (!brief) return;
    setSaving(true);
    try {
      const { data } = await api.patch(`/briefs/${brief.id}`, partial);
      setBrief(data);
      if (!silent) toast.success("Saved");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const updateLine = (idx, field, value) => {
    const items = [...brief.line_items];
    items[idx] = { ...items[idx], [field]: value };
    setBrief({ ...brief, line_items: items });
  };

  const addLine = () => {
    const lineIdNum = (brief.line_items?.length || 0) + 1;
    const newLine = {
      id: crypto.randomUUID(),
      line_id: `LP_${String(lineIdNum).padStart(3, "0")}`,
      platform: "",
      format: "",
      dimensions: "",
    };
    setBrief({ ...brief, line_items: [...(brief.line_items || []), newLine] });
  };

  const removeLine = (idx) => {
    const items = [...brief.line_items];
    items.splice(idx, 1);
    setBrief({ ...brief, line_items: items });
  };

  const columns = useMemo(() => {
    if (!brief?.line_items?.length) return ["line_id", "platform", "format", "dimensions"];
    const preferred = [
      "line_id", "platform", "placement", "format", "dimensions",
      "aspect_ratio", "duration", "resolution", "publication",
      "trim_size", "file_type", "language", "market",
    ];
    const keys = new Set();
    brief.line_items.forEach((it) =>
      Object.keys(it).forEach((k) => {
        if (k !== "id") keys.add(k);
      })
    );
    const ordered = preferred.filter((k) => keys.has(k));
    const extras = [...keys].filter((k) => !ordered.includes(k));
    return [...ordered, ...extras];
  }, [brief]);

  const exportFile = async (fmt) => {
    if (!brief?.id) return;
    try {
      const res = await api.get(`/briefs/${brief.id}/export/${fmt}`, {
        responseType: "blob",
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `spec-sheet-${brief.campaign}.${fmt === "excel" ? "xlsx" : "pdf"}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Export failed");
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer?.files?.[0];
    if (f) setFile(f);
  };

  return (
    <div className="flex flex-col h-full">
      {isLoaded && brief.siblings && brief.siblings.length > 1 && (
        <div
          className="flex items-center gap-0 px-6 pt-4 border-b border-slate-200 bg-white"
          data-testid="bundle-tabs"
        >
          <div className="overline text-[10px] mr-4 pb-2">Bundle</div>
          {brief.siblings
            .slice()
            .sort((a, b) => a.team.localeCompare(b.team))
            .map((sib) => {
              const active = sib.id === brief.id;
              const label =
                teamOptions.find((t) => t.value === sib.team)?.label || sib.team;
              return (
                <button
                  key={sib.id}
                  data-testid={`bundle-tab-${sib.team}`}
                  onClick={() => navigate(`/workspace/${sib.id}`)}
                  className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                    active
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          <div className="ml-auto text-[11px] text-slate-500 pb-2 font-mono">
            {brief.source_filename}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 min-h-0 p-6 bg-slate-50/30 overflow-hidden">
      {/* LEFT — Ingestion + mapping */}
      <section className="lg:col-span-3 space-y-4 overflow-y-auto pr-1">
        <SectionHeader kicker="Ingestion" title="Upload media plan" />
        <div
          data-testid="upload-dropzone"
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`border-2 border-dashed rounded-sm p-6 text-center transition-colors ${
            dragging ? "border-blue-600 bg-blue-50" : "border-slate-300 bg-white"
          }`}
        >
          <UploadCloud className="w-8 h-8 text-slate-400 mx-auto mb-3" strokeWidth={1.5} />
          <div className="text-sm font-medium text-slate-800">Drop file here</div>
          <div className="text-xs text-slate-500 mt-1 font-mono">
            .xlsx .docx .pdf .pptx
          </div>
          <input
            id="file-input"
            data-testid="file-input"
            type="file"
            accept={ACCEPT}
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="hidden"
          />
          <label
            htmlFor="file-input"
            className="inline-block mt-4 px-3 py-1.5 border border-slate-900 text-xs font-medium uppercase tracking-wider cursor-pointer hover:bg-slate-900 hover:text-white transition-colors"
          >
            Choose file
          </label>
          {file && (
            <div className="mt-3 text-xs font-mono text-slate-700 truncate" data-testid="selected-file">
              {file.name}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div>
            <Label className="overline text-[10px]">Generate spec sheets for</Label>
            <div className="mt-2 space-y-2" data-testid="teams-multiselect">
              {teamOptions.map((t) => {
                const checked = selectedTeams.includes(t.value);
                return (
                  <label
                    key={t.value}
                    data-testid={`team-checkbox-${t.value}`}
                    className={`flex items-center gap-2.5 px-3 py-2 border rounded-sm cursor-pointer transition-colors ${
                      checked
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={checked}
                      onChange={() => toggleTeam(t.value)}
                    />
                    <span
                      className={`w-4 h-4 flex items-center justify-center border ${
                        checked ? "border-white bg-white" : "border-slate-400"
                      }`}
                    >
                      {checked && (
                        <svg className="w-3 h-3 text-slate-900" viewBox="0 0 20 20" fill="currentColor">
                          <path
                            fillRule="evenodd"
                            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                            clipRule="evenodd"
                          />
                        </svg>
                      )}
                    </span>
                    <span className="text-sm font-medium">{t.label}</span>
                  </label>
                );
              })}
            </div>
            <div className="mt-1.5 text-[11px] text-slate-500">
              One file → spec sheets for every selected team, in parallel.
            </div>
          </div>

          {/* Sheet → team routing (Excel only, multi-sheet) */}
          {isXlsx && preview.sheets.length > 1 && (
            <div
              className="border border-slate-200 rounded-sm p-3 bg-white"
              data-testid="sheet-mapper"
            >
              <div className="overline text-[10px] mb-2">Route sheets to teams</div>
              <div className="space-y-2">
                {preview.sheets.map((s) => {
                  const assigned = sheetAssignments[s.name] || [];
                  return (
                    <div key={s.name} className="border border-slate-100 rounded-sm p-2">
                      <div className="flex items-center justify-between">
                        <div className="font-mono text-xs text-slate-800 truncate">{s.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {s.row_count} rows
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {selectedTeams.map((tv) => {
                          const on = assigned.includes(tv);
                          const label =
                            teamOptions.find((t) => t.value === tv)?.label.split(" ")[0] || tv;
                          return (
                            <button
                              key={tv}
                              type="button"
                              data-testid={`sheet-${s.name}-team-${tv}`}
                              onClick={() => toggleSheetTeam(s.name, tv)}
                              className={`text-[11px] px-2 py-0.5 border transition-colors ${
                                on
                                  ? "bg-slate-900 text-white border-slate-900"
                                  : "bg-white text-slate-600 border-slate-300 hover:border-slate-500"
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 text-[11px] text-slate-500">
                Each sheet feeds only the teams you tick.
              </div>
            </div>
          )}

          {/* Field mapping (Excel with detected headers) */}
          {isXlsx && detectedHeaders.length > 0 && (
            <div
              className="border border-slate-200 rounded-sm p-3 bg-white"
              data-testid="field-mapper"
            >
              <div className="overline text-[10px] mb-2">Field mapping (optional)</div>
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {detectedHeaders.slice(0, 20).map((h) => (
                  <div key={h} className="flex items-center gap-2">
                    <div
                      className="font-mono text-[11px] text-slate-700 flex-1 truncate"
                      title={h}
                    >
                      {h}
                    </div>
                    <select
                      data-testid={`mapping-${h}`}
                      value={fieldMap[h] || "none"}
                      onChange={(e) =>
                        setFieldMap((m) => ({ ...m, [h]: e.target.value }))
                      }
                      className="text-[11px] font-mono bg-white border border-slate-300 px-1.5 py-0.5 rounded-sm focus:outline focus:outline-1 focus:outline-blue-600"
                    >
                      <option value="none">— auto —</option>
                      {MAPPING_TARGETS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <div className="mt-2 text-[11px] text-slate-500">
                Hints help the LLM pick the right column when names are ambiguous.
              </div>
            </div>
          )}

          <div>
            <Label className="overline text-[10px]">Campaign name (optional)</Label>
            <Input
              data-testid="campaign-input"
              value={campaign}
              onChange={(e) => setCampaign(e.target.value)}
              placeholder="e.g. Project_Phoenix_Q4"
              className="mt-1.5 rounded-sm border-slate-300 h-10 font-mono text-sm"
            />
          </div>
          <Button
            onClick={handleUpload}
            disabled={!file || uploading || selectedTeams.length === 0}
            data-testid="extract-button"
            className="w-full h-10 rounded-sm bg-slate-900 hover:bg-slate-800 text-white"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Extracting {selectedTeams.length > 1 ? `for ${selectedTeams.length} teams` : "…"}
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                {selectedTeams.length > 1
                  ? `Generate ${selectedTeams.length} spec sheets`
                  : "Auto-extract fields"}
              </>
            )}
          </Button>
        </div>

        {/* Info panel */}
        <div className="border border-slate-900 bg-slate-950 text-white p-4 rounded-sm">
          <div className="overline text-[10px] text-slate-400 mb-1">Automated Extraction</div>
          <div className="text-sm leading-relaxed">
            GPT-5.2 reads every sheet, page or slide — combines split cells, filters junk,
            and maps fields to your team template.
          </div>
        </div>

        {brief && brief.sheets_available?.length > 1 && (
          <div className="border border-slate-200 p-4 rounded-sm bg-white">
            <div className="overline text-[10px] mb-2">Sheets detected</div>
            <div className="flex flex-wrap gap-1.5">
              {brief.sheets_available.map((s) => (
                <span key={s} className="text-xs font-mono border border-slate-200 px-2 py-0.5">
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* CENTER — Parsed data */}
      <section className="lg:col-span-6 flex flex-col h-full min-h-0">
        <div className="flex items-end justify-between mb-3">
          <div>
            <div className="overline">Parsed data preview</div>
            <div className="text-sm text-slate-500">Refine extracted line items before generation</div>
          </div>
          <div className="flex items-center gap-2">
            {isLoaded && (
              <span
                className="text-xs font-mono px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-sm"
                data-testid="lines-detected-badge"
              >
                {brief.line_items?.length || 0} lines detected
              </span>
            )}
            {isLoaded && (
              <>
                <Button
                  onClick={handleReExtract}
                  variant="outline"
                  size="sm"
                  data-testid="reextract-button"
                  disabled={reextracting}
                  className="h-8 rounded-sm"
                  title="Re-run LLM extraction on the original source file"
                >
                  {reextracting ? (
                    <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5 mr-1" />
                  )}
                  Re-extract
                </Button>
                <Button
                  onClick={addLine}
                  variant="outline"
                  size="sm"
                  data-testid="add-line-button"
                  className="h-8 rounded-sm"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Row
                </Button>
                <Button
                  onClick={() =>
                    patchBrief({
                      campaign: brief.campaign,
                      line_items: brief.line_items,
                    })
                  }
                  size="sm"
                  data-testid="save-brief-button"
                  disabled={saving}
                  className="h-8 rounded-sm bg-slate-900 hover:bg-slate-800 text-white"
                >
                  <Save className="w-3.5 h-3.5 mr-1" />
                  {saving ? "Saving…" : "Save"}
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 border border-slate-200 rounded-sm bg-white overflow-auto">
          {!isLoaded ? (
            <EmptyTable />
          ) : brief.line_items?.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No line items. Try a different file or add rows manually.
            </div>
          ) : (
            <table className="w-full text-sm" data-testid="parsed-data-table">
              <thead className="bg-slate-50 sticky top-0 z-10">
                <tr>
                  {columns.map((c) => (
                    <th
                      key={c}
                      className="text-left px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200"
                    >
                      {c.replace(/_/g, " ")}
                    </th>
                  ))}
                  <th className="w-10 border-b border-slate-200"></th>
                </tr>
              </thead>
              <tbody>
                {brief.line_items.map((row, idx) => (
                  <tr key={row.id || idx} className="border-b border-slate-100 hover:bg-slate-50">
                    {columns.map((c) => (
                      <td key={c} className="px-2 py-1 border-r border-slate-100 last:border-r-0">
                        <input
                          data-testid={`cell-${idx}-${c}`}
                          className="w-full bg-transparent focus:bg-white focus:outline-blue-600 focus:outline focus:outline-1 px-1 py-1 text-sm font-mono"
                          value={row[c] ?? ""}
                          onChange={(e) => updateLine(idx, c, e.target.value)}
                        />
                      </td>
                    ))}
                    <td className="px-2 py-1">
                      <button
                        onClick={() => removeLine(idx)}
                        data-testid={`delete-row-${idx}`}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* RIGHT — Spec sheet preview + validation */}
      <section className="lg:col-span-3 space-y-4 overflow-y-auto pl-1">
        <SectionHeader kicker="Generated" title="Spec sheet" />

        <div className="border border-slate-200 rounded-sm bg-white overflow-hidden">
          <div className="aspect-[4/3] bg-gradient-to-br from-slate-900 via-slate-800 to-slate-700 flex items-center justify-center relative">
            <FileSpreadsheet className="w-12 h-12 text-white/30" strokeWidth={1.2} />
            <div className="absolute bottom-3 left-3 right-3">
              <div className="text-[10px] uppercase tracking-wider text-white/60">Team</div>
              <div className="text-white font-display text-lg font-semibold">
                {isLoaded ? teamOptions.find((t) => t.value === brief.team)?.label : "—"}
              </div>
            </div>
          </div>
          <div className="p-4 space-y-3 text-sm">
            <KV k="Campaign" v={brief?.campaign || "—"} mono />
            <KV k="Lines" v={brief?.line_items?.length || 0} mono />
            <KV
              k="Source"
              v={brief?.source_filename || "—"}
              mono
            />
            <KV
              k="Validation"
              v={
                brief?.validation_errors?.length
                  ? `${brief.validation_errors.length} issue(s)`
                  : "Clean"
              }
            />
          </div>
        </div>

        <Button
          onClick={() => exportFile("pdf")}
          disabled={!isLoaded}
          data-testid="export-pdf-button"
          className="w-full h-10 rounded-sm bg-slate-900 hover:bg-slate-800 text-white"
        >
          <FileDown className="w-4 h-4 mr-2" />
          Export as PDF
        </Button>
        <Button
          onClick={() => exportFile("excel")}
          disabled={!isLoaded}
          variant="outline"
          data-testid="export-excel-button"
          className="w-full h-10 rounded-sm border-slate-300"
        >
          <Download className="w-4 h-4 mr-2" />
          Export as Excel
        </Button>

        {isLoaded && (
          <Button
            onClick={() => navigate(`/costs/${brief.id}`)}
            variant="outline"
            data-testid="open-cost-sheet"
            className="w-full h-10 rounded-sm border-slate-300"
          >
            Open cost sheet →
          </Button>
        )}

        {isLoaded && brief.is_owner !== false && (
          <Button
            onClick={() => setShareOpen(true)}
            variant="outline"
            data-testid="share-button"
            className="w-full h-10 rounded-sm border-slate-300"
          >
            <Share2 className="w-4 h-4 mr-2" />
            Share brief
            {brief.shared_with?.length > 0 && (
              <span className="ml-2 text-[10px] font-mono bg-slate-900 text-white px-1.5 py-0.5 rounded-sm">
                {brief.shared_with.length}
              </span>
            )}
          </Button>
        )}

        {isLoaded && brief.is_owner === false && (
          <div className="text-[11px] text-slate-500 text-center py-2 border border-slate-200 rounded-sm bg-slate-50">
            Shared with you by the owner
          </div>
        )}

        {/* Validation errors */}
        {isLoaded && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              <div className="overline text-[10px]">Validation errors</div>
            </div>
            {brief.validation_errors?.length ? (
              <div className="space-y-2">
                {brief.validation_errors.map((v, i) => (
                  <div
                    key={i}
                    data-testid={`validation-error-${i}`}
                    className="border-l-2 border-red-500 bg-red-50/40 px-3 py-2 text-xs"
                  >
                    <div className="font-semibold text-red-800 text-[11px]">
                      {v.field?.toUpperCase() || "ISSUE"}
                    </div>
                    <div className="text-slate-700">
                      <span className="font-mono text-[10px]">{v.line_id}</span> — {v.message}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-sm">
                <CheckCircle2 className="w-4 h-4" />
                No issues detected
              </div>
            )}
          </div>
        )}
      </section>
      </div>
      {isLoaded && (
        <ShareDialog
          brief={brief}
          open={shareOpen}
          onOpenChange={setShareOpen}
          onUpdated={(sw) => setBrief((b) => ({ ...b, shared_with: sw }))}
        />
      )}
    </div>
  );
}

function SectionHeader({ kicker, title }) {
  return (
    <div>
      <div className="overline">{kicker}</div>
      <h2 className="font-display text-xl font-bold tracking-tight mt-1">{title}</h2>
    </div>
  );
}

function KV({ k, v, mono }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="text-[10px] uppercase tracking-wider text-slate-500 pt-0.5">{k}</div>
      <div className={`text-right text-slate-900 ${mono ? "font-mono" : ""} text-sm truncate max-w-[60%]`}>{v}</div>
    </div>
  );
}

function EmptyTable() {
  return (
    <div className="h-full flex flex-col items-center justify-center p-10 text-center">
      <div className="w-14 h-14 bg-slate-100 flex items-center justify-center mb-4">
        <FileSpreadsheet className="w-6 h-6 text-slate-400" strokeWidth={1.5} />
      </div>
      <div className="font-display text-lg font-semibold tracking-tight">No data parsed yet</div>
      <div className="text-sm text-slate-500 mt-1 max-w-xs">
        Upload a media plan on the left. Extracted line items will appear here, fully editable.
      </div>
    </div>
  );
}
