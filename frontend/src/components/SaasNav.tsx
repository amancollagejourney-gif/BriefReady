import React, { useState } from "react";
import {
  Activity,
  FolderKanban,
  LayoutDashboard,
  Layers,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import type { AuthUser } from "../api/projectsApi";

export type NavTab = "landing" | "new_project" | "dashboard" | "projects" | "templates" | "activity" | "settings" | "workspace";

interface SaasNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onNewProject: () => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  user: AuthUser | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export const SaasNav: React.FC<SaasNavProps> = ({
  activeTab,
  onSelectTab,
  onNewProject,
  theme,
  onToggleTheme,
  user,
  onOpenAuth,
  onSignOut,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: "projects", label: "Projects", icon: <FolderKanban className="w-4 h-4" /> },
    { id: "templates", label: "Templates", icon: <Layers className="w-4 h-4" /> },
    { id: "activity", label: "Activity", icon: <Activity className="w-4 h-4" /> },
    { id: "settings", label: "Settings", icon: <Settings className="w-4 h-4" /> },
  ];

  const handleNavClick = (tab: NavTab) => {
    onSelectTab(tab);
    setMobileOpen(false);
  };

  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-md transition-colors duration-150"
      style={{
        backgroundColor: "var(--color-glass-surface)",
        borderColor: "var(--color-border)",
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => handleNavClick("landing")}
            className="flex items-center gap-2.5 font-semibold text-base tracking-tight cursor-pointer focus:outline-none"
            style={{ color: "var(--color-ink)" }}
          >
            <span
              className="w-8 h-8 rounded-lg flex items-center justify-center text-white shadow-sm"
              style={{ background: "linear-gradient(135deg, #4338ca, #6366f1)" }}
            >
              <Sparkles className="w-4 h-4" />
            </span>
            <span>BriefReady</span>
          </button>

          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id || (item.id === "projects" && activeTab === "workspace");
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors duration-150 cursor-pointer"
                  style={{
                    backgroundColor: active ? "var(--color-surface-subtle)" : "transparent",
                    color: active ? "var(--color-accent)" : "var(--color-ink-muted)",
                  }}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              onNewProject();
              setMobileOpen(false);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium text-white shadow-sm transition-all duration-150 cursor-pointer hover:opacity-95"
            style={{ backgroundColor: "var(--color-accent)" }}
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New Project</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
            className="p-2 rounded-lg border transition-colors duration-150 cursor-pointer"
            style={{
              borderColor: "var(--color-border)",
              color: "var(--color-ink-muted)",
              backgroundColor: "var(--color-surface)",
            }}
          >
            {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          {user ? (
            <div
              className="hidden sm:flex items-center gap-2 pl-2 pr-2 py-1 rounded-full border text-xs font-medium"
              style={{
                borderColor: "var(--color-border)",
                backgroundColor: "var(--color-surface)",
                color: "var(--color-ink-secondary)",
              }}
            >
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[11px] font-semibold uppercase"
                style={{ backgroundColor: "var(--color-accent)" }}
              >
                {user.name.slice(0, 2)}
              </span>
              <span className="max-w-[90px] truncate">{user.name}</span>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="p-1 rounded hover:opacity-80 cursor-pointer"
                style={{ color: "var(--color-ink-muted)" }}
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
              style={{
                borderColor: "var(--color-border)",
                backgroundColor: "var(--color-surface)",
                color: "var(--color-ink)",
              }}
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            className="md:hidden p-2 rounded-lg border cursor-pointer"
            style={{
              borderColor: "var(--color-border)",
              color: "var(--color-ink)",
              backgroundColor: "var(--color-surface)",
            }}
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          className="md:hidden border-t px-4 py-3 space-y-1"
          style={{ borderColor: "var(--color-border)", backgroundColor: "var(--color-surface)" }}
          aria-label="Mobile navigation"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id || (item.id === "projects" && activeTab === "workspace");
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium cursor-pointer"
                style={{
                  backgroundColor: active ? "var(--color-surface-subtle)" : "transparent",
                  color: active ? "var(--color-accent)" : "var(--color-ink-muted)",
                }}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
};
