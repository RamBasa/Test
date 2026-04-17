import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Mail, Trash2, X } from "lucide-react";
import api from "../lib/api";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";

export default function ShareDialog({ brief, open, onOpenChange, onUpdated }) {
  const [email, setEmail] = useState("");
  const [access, setAccess] = useState("view");
  const [shared, setShared] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setShared(brief?.shared_with || []);
  }, [brief]);

  const add = async () => {
    if (!email.includes("@")) {
      toast.error("Enter a valid email");
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.post(`/briefs/${brief.id}/share`, {
        emails: [email.trim().toLowerCase()],
        access,
      });
      setShared(data.shared_with);
      setEmail("");
      toast.success(`Shared with ${email}`);
      onUpdated && onUpdated(data.shared_with);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Share failed");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (e) => {
    setBusy(true);
    try {
      const { data } = await api.delete(
        `/briefs/${brief.id}/share/${encodeURIComponent(e)}`
      );
      setShared(data.shared_with);
      onUpdated && onUpdated(data.shared_with);
    } catch {
      toast.error("Remove failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-sm" data-testid="share-dialog">
        <DialogHeader>
          <DialogTitle className="font-display tracking-tight">Share this brief</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex gap-2">
            <Input
              type="email"
              data-testid="share-email-input"
              placeholder="teammate@agency.com"
              value={email}
              onChange={(ev) => setEmail(ev.target.value)}
              onKeyDown={(ev) => ev.key === "Enter" && add()}
              className="rounded-sm h-10"
            />
            <Select value={access} onValueChange={setAccess}>
              <SelectTrigger
                data-testid="share-access-select"
                className="w-[110px] rounded-sm h-10"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="view">View</SelectItem>
                <SelectItem value="edit">Edit</SelectItem>
              </SelectContent>
            </Select>
            <Button
              onClick={add}
              disabled={busy}
              data-testid="share-add-button"
              className="h-10 rounded-sm bg-slate-900 hover:bg-slate-800 text-white"
            >
              Add
            </Button>
          </div>

          {shared.length === 0 ? (
            <div className="text-sm text-slate-500 py-6 text-center border border-dashed border-slate-200 rounded-sm">
              Not shared yet. Invite a teammate above.
            </div>
          ) : (
            <div className="space-y-1.5">
              {shared.map((s) => (
                <div
                  key={s.email}
                  data-testid={`shared-row-${s.email}`}
                  className="flex items-center justify-between gap-2 border border-slate-200 px-3 py-2 rounded-sm"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Mail className="w-4 h-4 text-slate-400" />
                    <div className="text-sm font-mono truncate">{s.email}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] uppercase tracking-wider text-slate-500">
                      {s.access}
                    </span>
                    <button
                      onClick={() => remove(s.email)}
                      data-testid={`remove-shared-${s.email}`}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
