import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { FileText } from "lucide-react";

export default function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await register(email, password, name);
      toast.success("Account created");
      navigate("/dashboard");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white">
      <div className="hidden lg:flex flex-col justify-center p-12 bg-slate-950 text-white">
        <div className="flex items-center gap-3 mb-16">
          <div className="w-9 h-9 bg-white flex items-center justify-center">
            <FileText className="w-5 h-5 text-slate-950" strokeWidth={2} />
          </div>
          <div>
            <div className="font-display text-lg font-bold tracking-tight">Briefing Architect</div>
            <div className="overline text-[9px] text-slate-400">Precision Suite</div>
          </div>
        </div>
        <div className="max-w-md">
          <div className="overline text-[10px] text-slate-400 mb-4">Get started</div>
          <h1 className="font-display text-5xl font-bold tracking-tight leading-tight">
            Spec sheets, generated in seconds — not afternoons.
          </h1>
        </div>
      </div>

      <div className="flex items-center justify-center p-8">
        <form onSubmit={onSubmit} className="w-full max-w-sm space-y-6" data-testid="register-form">
          <div>
            <div className="overline text-[10px] mb-2">Create account</div>
            <h2 className="font-display text-3xl font-bold tracking-tight">Join the studio</h2>
            <p className="text-sm text-slate-500 mt-2">
              Have an account?{" "}
              <Link to="/login" className="text-blue-600 hover:underline" data-testid="goto-login">
                Sign in
              </Link>
            </p>
          </div>
          <div className="space-y-4">
            <div>
              <Label className="text-xs font-semibold uppercase tracking-wider text-slate-600">Full name</Label>
              <Input
                data-testid="register-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 h-11 rounded-sm border-slate-300"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold uppercase tracking-wider text-slate-600">Email</Label>
              <Input
                data-testid="register-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 h-11 rounded-sm border-slate-300"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold uppercase tracking-wider text-slate-600">Password</Label>
              <Input
                data-testid="register-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 h-11 rounded-sm border-slate-300"
              />
            </div>
          </div>
          <Button
            type="submit"
            data-testid="register-submit"
            disabled={loading}
            className="w-full h-11 rounded-sm bg-slate-900 hover:bg-slate-800 text-white"
          >
            {loading ? "Creating…" : "Create account"}
          </Button>
        </form>
      </div>
    </div>
  );
}
