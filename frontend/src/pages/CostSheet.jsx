import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import api from "../lib/api";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";

export default function CostSheet() {
  const { briefId } = useParams();
  const navigate = useNavigate();
  const [brief, setBrief] = useState(null);
  const [rate, setRate] = useState(1.08);
  const [items, setItems] = useState([]);
  const [saving, setSaving] = useState(false);
  const [fetchingRate, setFetchingRate] = useState(false);
  const [fxMeta, setFxMeta] = useState(null);

  useEffect(() => {
    api.get(`/briefs/${briefId}`).then((r) => {
      setBrief(r.data);
      setRate(r.data.fx_rate || 1.08);
      setItems(r.data.cost_items?.length ? r.data.cost_items : defaultItems());
    });
  }, [briefId]);

  const addItem = () =>
    setItems([
      ...items,
      { id: crypto.randomUUID(), item: "", description: "", qty: 1, rate_eur: 0 },
    ]);

  const removeItem = (idx) => {
    const copy = [...items];
    copy.splice(idx, 1);
    setItems(copy);
  };

  const update = (idx, field, value) => {
    const copy = [...items];
    copy[idx] = { ...copy[idx], [field]: value };
    setItems(copy);
  };

  const totals = useMemo(() => {
    const eur = items.reduce(
      (a, b) => a + (parseFloat(b.qty) || 0) * (parseFloat(b.rate_eur) || 0),
      0
    );
    return { eur, usd: eur * (parseFloat(rate) || 0) };
  }, [items, rate]);

  const save = async () => {
    setSaving(true);
    try {
      const { data } = await api.patch(`/briefs/${briefId}`, {
        cost_items: items,
        fx_rate: parseFloat(rate) || 1,
      });
      setBrief(data);
      toast.success("Cost sheet saved");
    } catch {
      toast.error("Save failed");
    } finally {
      setSaving(false);
    }
  };

  if (!brief) return <div className="p-10 text-sm text-slate-500">Loading…</div>;

  return (
    <div className="p-10 max-w-[1200px] mx-auto">
      <button
        onClick={() => navigate(`/workspace/${briefId}`)}
        data-testid="back-to-workspace"
        className="flex items-center gap-2 text-xs text-slate-500 hover:text-slate-900 mb-3"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to workspace
      </button>

      <div className="flex items-end justify-between mb-8">
        <div>
          <div className="overline">Cost sheet</div>
          <h1 className="font-display text-4xl font-bold tracking-tight">{brief.campaign}</h1>
          <div className="text-sm text-slate-500 mt-2">EUR → USD conversion. Rates editable below.</div>
        </div>
        <Button
          onClick={save}
          disabled={saving}
          data-testid="save-cost-sheet"
          className="h-10 rounded-sm bg-slate-900 hover:bg-slate-800 text-white"
        >
          <Save className="w-4 h-4 mr-2" />
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="border border-slate-200 p-5 rounded-sm bg-white">
          <div className="flex items-center justify-between">
            <div className="overline text-[10px]">Exchange rate (EUR → USD)</div>
            <button
              type="button"
              data-testid="fetch-live-fx"
              disabled={fetchingRate}
              onClick={async () => {
                setFetchingRate(true);
                try {
                  const { data } = await api.get("/fx/eur-usd");
                  setRate(data.rate.toFixed(4));
                  setFxMeta(data);
                  toast.success(`Live rate: 1 EUR = $${data.rate.toFixed(4)}`);
                } catch {
                  toast.error("Could not fetch live rate");
                } finally {
                  setFetchingRate(false);
                }
              }}
              className="flex items-center gap-1 text-[11px] text-blue-600 hover:underline disabled:opacity-50"
            >
              {fetchingRate ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RefreshCw className="w-3 h-3" />
              )}
              Fetch live
            </button>
          </div>
          <Input
            type="number"
            step="0.0001"
            data-testid="fx-rate-input"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            className="mt-2 h-11 rounded-sm border-slate-300 font-mono text-lg"
          />
          {fxMeta && (
            <div className="mt-1 text-[10px] font-mono text-slate-400 truncate">
              {fxMeta.source} · {new Date(fxMeta.fetched_at).toLocaleString()}
            </div>
          )}
        </div>
        <div className="border border-slate-200 p-5 rounded-sm bg-white">
          <div className="overline text-[10px]">Total (EUR)</div>
          <div className="mt-2 font-mono text-3xl font-bold tabular-nums" data-testid="total-eur">
            €{totals.eur.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </div>
        </div>
        <div className="border border-slate-900 bg-slate-950 text-white p-5 rounded-sm">
          <div className="overline text-[10px] text-slate-400">Total (USD)</div>
          <div className="mt-2 font-mono text-3xl font-bold tabular-nums" data-testid="total-usd">
            ${totals.usd.toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </div>
        </div>
      </div>

      <div className="border border-slate-200 rounded-sm bg-white overflow-hidden">
        <table className="w-full text-sm" data-testid="cost-sheet-table">
          <thead className="bg-slate-50">
            <tr className="text-left text-[10px] uppercase tracking-wider text-slate-500">
              <th className="px-3 py-2">Item</th>
              <th className="px-3 py-2">Description</th>
              <th className="px-3 py-2 w-20">Qty</th>
              <th className="px-3 py-2 w-32">Rate (EUR)</th>
              <th className="px-3 py-2 w-32">Total (EUR)</th>
              <th className="px-3 py-2 w-32">Total (USD)</th>
              <th className="w-10"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((it, idx) => {
              const lineEur = (parseFloat(it.qty) || 0) * (parseFloat(it.rate_eur) || 0);
              return (
                <tr key={it.id || idx} className="border-t border-slate-100">
                  <td className="px-2 py-1">
                    <input
                      value={it.item}
                      data-testid={`cost-item-${idx}`}
                      onChange={(e) => update(idx, "item", e.target.value)}
                      className="w-full bg-transparent px-2 py-1.5 focus:bg-white focus:outline focus:outline-1 focus:outline-blue-600 text-sm"
                    />
                  </td>
                  <td className="px-2 py-1">
                    <input
                      value={it.description}
                      onChange={(e) => update(idx, "description", e.target.value)}
                      className="w-full bg-transparent px-2 py-1.5 focus:bg-white focus:outline focus:outline-1 focus:outline-blue-600 text-sm"
                    />
                  </td>
                  <td className="px-2 py-1">
                    <input
                      type="number"
                      value={it.qty}
                      onChange={(e) => update(idx, "qty", e.target.value)}
                      className="w-full bg-transparent px-2 py-1.5 focus:bg-white focus:outline focus:outline-1 focus:outline-blue-600 text-sm font-mono"
                    />
                  </td>
                  <td className="px-2 py-1">
                    <input
                      type="number"
                      value={it.rate_eur}
                      onChange={(e) => update(idx, "rate_eur", e.target.value)}
                      className="w-full bg-transparent px-2 py-1.5 focus:bg-white focus:outline focus:outline-1 focus:outline-blue-600 text-sm font-mono"
                    />
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums">
                    €{lineEur.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums">
                    ${(lineEur * (parseFloat(rate) || 0)).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </td>
                  <td className="px-2 py-1 text-right">
                    <button
                      onClick={() => removeItem(idx)}
                      data-testid={`remove-cost-${idx}`}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="p-3 border-t border-slate-100">
          <Button
            onClick={addItem}
            variant="outline"
            size="sm"
            data-testid="add-cost-item"
            className="h-8 rounded-sm"
          >
            <Plus className="w-3.5 h-3.5 mr-1" /> Add line
          </Button>
        </div>
      </div>
    </div>
  );
}

function defaultItems() {
  return [
    { id: crypto.randomUUID(), item: "Creative asset production", description: "Design + art direction", qty: 1, rate_eur: 3500 },
    { id: crypto.randomUUID(), item: "Adaptations", description: "Multi-format adaptations", qty: 1, rate_eur: 1200 },
    { id: crypto.randomUUID(), item: "Localization", description: "Language variants", qty: 1, rate_eur: 800 },
  ];
}
