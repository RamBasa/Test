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
  Save,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import api, { API } from "../lib/api";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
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

const ACCEPT = ".xlsx,.xls,.xlsm,.docx,.pdf,.pptx";

export default function Workspace() {
  const { briefId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const [brief, setBrief] = useState(null);
  const [team, setTeam] = useState(params.get("team") || "digital");
  const [campaign, setCampaign] = useState("");
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);

  const isLoaded = !!brief;

  useEffect(() => {
    if (!briefId) return;
    api.get(`/briefs/${briefId}`).then((r) => {
      setBrief(r.data);
      setTeam(r.data.team);
      setCampaign(r.data.campaign);
    });
  }, [briefId]);

  const handleUpload = useCallback(async () => {
    if (!file) {
      toast.error("Select a file first");
      return;
    }
    const fd = new FormData();
    fd.append("file", file);
    fd.append("team", team);
    fd.append("campaign", campaign);
    setUploading(true);
    try {
      const { data } = await api.post("/briefs/upload", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setBrief(data);
      navigate(`/workspace/${data.id}`, { replace: true });
      toast.success(`Extracted ${data.line_items?.length || 0} line items`);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Upload failed");
    } finally {
      setUploading(false);
    }
  }, [file, team, campaign, navigate]);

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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-full p-6 bg-slate-50/30">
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
            <Label className="overline text-[10px]">Target team</Label>
            <Select value={team} onValueChange={setTeam}>
              <SelectTrigger data-testid="team-select" className="mt-1.5 rounded-sm border-slate-300 h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {teamOptions.map((t) => (
                  <SelectItem key={t.value} value={t.value} data-testid={`team-option-${t.value}`}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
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
            disabled={!file || uploading}
            data-testid="extract-button"
            className="w-full h-10 rounded-sm bg-slate-900 hover:bg-slate-800 text-white"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Extracting…
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                Auto-extract fields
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
