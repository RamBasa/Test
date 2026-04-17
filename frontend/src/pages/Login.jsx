import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { FileText } from "lucide-react";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      toast.success("Welcome back");
      navigate("/dashboard");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white">
      <div className="hidden lg:flex flex-col justify-between p-12 bg-slate-950 text-white">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-white flex items-center justify-center">
            <FileText className="w-5 h-5 text-slate-950" strokeWidth={2} />
          </div>
          <div>
            <div className="font-display text-lg font-bold tracking-tight">Briefing Architect</div>
            <div className="overline text-[9px] text-slate-400">Precision Suite</div>
          </div>
        </div>
        <div className="max-w-md">
          <div className="overline text-[10px] text-slate-400 mb-4">Media Production Workspace</div>
          <h1 className="font-display text-5xl font-bold tracking-tight leading-tight">
            Turn messy media plans into surgical spec sheets.
          </h1>
          <p className="mt-6 text-slate-300 text-sm leading-relaxed">
            Ingest Excel, DOCX, PDF and PPTX. Auto-extract the fields that matter.
            Edit inline. Export precise spec sheets for Digital, Print and Video teams.
          </p>
        </div>
        <div className="flex gap-8 text-sm">
          <div>
            <div className="font-mono text-2xl font-semibold">4</div>
            <div className="text-slate-400 text-xs">input formats</div>
          </div>
          <div>
            <div className="font-mono text-2xl font-semibold">3</div>
            <div className="text-slate-400 text-xs">team templates</div>
          </div>
          <div>
            <div className="font-mono text-2xl font-semibold">∞</div>
            <div className="text-slate-400 text-xs">hours saved</div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center p-8">
        <form onSubmit={onSubmit} className="w-full max-w-sm space-y-6" data-testid="login-form">
          <div>
            <div className="overline text-[10px] mb-2">Sign in</div>
            <h2 className="font-display text-3xl font-bold tracking-tight">Welcome back</h2>
            <p className="text-sm text-slate-500 mt-2">
              New here?{" "}
              <Link to="/register" className="text-blue-600 hover:underline" data-testid="goto-register">
                Create account
              </Link>
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Email
              </Label>
              <Input
                id="email"
                data-testid="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 h-11 rounded-sm border-slate-300 focus-visible:ring-1 focus-visible:ring-blue-600"
              />
            </div>
            <div>
              <Label htmlFor="password" className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Password
              </Label>
              <Input
                id="password"
                data-testid="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 h-11 rounded-sm border-slate-300 focus-visible:ring-1 focus-visible:ring-blue-600"
              />
            </div>
          </div>

          <Button
            type="submit"
            data-testid="login-submit"
            disabled={loading}
            className="w-full h-11 rounded-sm bg-slate-900 hover:bg-slate-800 text-white"
          >
            {loading ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </div>
    </div>
  );
}
