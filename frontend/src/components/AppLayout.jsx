import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  Archive as ArchiveIcon,
  Settings as SettingsIcon,
  LifeBuoy,
  LogOut,
  Plus,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "./ui/button";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, testid: "nav-dashboard" },
  { to: "/workspace", label: "Excel / PDF to Spec", icon: FileSpreadsheet, testid: "nav-workspace" },
  { to: "/templates", label: "Spec Templates", icon: LayoutGrid, testid: "nav-templates" },
  { to: "/archive", label: "Archive", icon: ArchiveIcon, testid: "nav-archive" },
  { to: "/settings", label: "Settings", icon: SettingsIcon, testid: "nav-settings" },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="grid grid-cols-[260px_1fr] h-screen overflow-hidden bg-white">
      {/* Sidebar */}
      <aside className="border-r border-slate-200 bg-slate-50 flex flex-col">
        <div className="p-5 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-slate-900 flex items-center justify-center">
              <FileText className="w-5 h-5 text-white" strokeWidth={1.8} />
            </div>
            <div>
              <div className="font-display text-base font-bold tracking-tight">Briefing Architect</div>
              <div className="overline text-[9px]">Precision Suite</div>
            </div>
          </div>
        </div>

        <div className="p-4">
          <Button
            data-testid="new-brief-button"
            className="w-full rounded-sm bg-slate-900 hover:bg-slate-800 text-white justify-start h-10"
            onClick={() => navigate("/workspace")}
          >
            <Plus className="w-4 h-4 mr-2" />
            New Brief
          </Button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-0.5">
          {navItems.map(({ to, label, icon: Icon, testid }) => (
            <NavLink
              key={to}
              to={to}
              data-testid={testid}
              end={to === "/workspace"}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 text-sm rounded-sm transition-colors ${
                  isActive
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-200/70"
                }`
              }
            >
              <Icon className="w-4 h-4" strokeWidth={1.8} />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-3 space-y-2">
          <div className="flex items-center gap-3 px-2 py-1.5">
            <div className="w-8 h-8 bg-slate-900 text-white flex items-center justify-center font-semibold text-xs">
              {(user?.name || user?.email || "U").slice(0, 2).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">{user?.name || user?.email}</div>
              <div className="text-xs text-slate-500 truncate">{user?.email}</div>
            </div>
          </div>
          <button
            data-testid="logout-button"
            onClick={handleLogout}
            className="flex items-center gap-2 w-full px-3 py-2 text-sm text-slate-600 hover:bg-slate-200/70 rounded-sm transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
          <div className="flex items-center gap-2 px-3 py-1 text-xs text-slate-400">
            <LifeBuoy className="w-3.5 h-3.5" />
            support@briefing.app
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="overflow-y-auto bg-white">
        <Outlet />
      </main>
    </div>
  );
}
