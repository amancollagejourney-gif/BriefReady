import React, { Suspense, lazy, useEffect, useState } from "react";
import {
  AUTH_TOKEN_KEY,
  deleteProject,
  fetchCurrentUser,
  listActivity,
  listProjects,
  type AuthUser,
} from "../api/projectsApi";
import type { ActivityItem, ProjectRecord } from "../types/saas";
import { AuthModal } from "./AuthModal";
import { DashboardView } from "./DashboardView";
import { LandingPage } from "./LandingPage";
import { ProjectsDirectoryView } from "./ProjectsDirectoryView";
import { SaasNav, type NavTab } from "./SaasNav";

const LazyApp = lazy(() => import("../App").then((m) => ({ default: m.App })));
const LazyProjectWorkspace = lazy(() =>
  import("./ProjectWorkspace").then((m) => ({ default: m.ProjectWorkspace }))
);

const RouteFallback: React.FC = () => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-4">
    <div className="h-8 w-52 rounded-lg animate-pulse" style={{ backgroundColor: "var(--color-surface-raised)" }} />
    <div className="h-44 rounded-xl animate-pulse" style={{ backgroundColor: "var(--color-surface-raised)" }} />
  </div>
);

export const SaasShell: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>("landing");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("briefready_theme");
    return saved === "dark" ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("briefready_theme", theme);
  }, [theme]);

  useEffect(() => {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) return;
    fetchCurrentUser()
      .then((res) => setUser(res.user))
      .catch(() => localStorage.removeItem(AUTH_TOKEN_KEY));
  }, []);

  const refreshData = async () => {
    try {
      const [pList, aList] = await Promise.all([listProjects(), listActivity()]);
      setProjects(pList);
      setActivity(aList);
    } catch {
      // Backend might be starting up
    }
  };

  useEffect(() => {
    void refreshData();
  }, [activeTab, user]);

  const handleOpenProject = (projectId: string) => {
    setSelectedProjectId(projectId);
    setActiveTab("workspace");
  };

  const handleDeleteProject = async (projectId: string) => {
    await deleteProject(projectId);
    await refreshData();
  };

  const handleSignOut = () => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setUser(null);
    setSelectedProjectId(null);
    setActiveTab("dashboard");
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: "var(--color-bg)", color: "var(--color-ink)" }}>
      <SaasNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab !== "workspace") setSelectedProjectId(null);
        }}
        onNewProject={() => setActiveTab("new_project")}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onSignOut={handleSignOut}
      />

      <main className="flex-1">
        {activeTab === "landing" && (
          <LandingPage
            onAnalyzeProject={() => setActiveTab("new_project")}
            onOpenDashboard={() => setActiveTab("dashboard")}
          />
        )}

        {activeTab === "dashboard" && (
          <DashboardView
            projects={projects}
            activity={activity}
            onOpenProject={handleOpenProject}
            onNewProject={() => setActiveTab("new_project")}
            onDeleteProject={handleDeleteProject}
          />
        )}

        {activeTab === "projects" && (
          <ProjectsDirectoryView
            projects={projects}
            onOpenProject={handleOpenProject}
            onNewProject={() => setActiveTab("new_project")}
            onDeleteProject={handleDeleteProject}
          />
        )}

        {activeTab === "workspace" && selectedProjectId && (
          <Suspense fallback={<RouteFallback />}>
            <LazyProjectWorkspace
              projectId={selectedProjectId}
              onBack={() => {
                setSelectedProjectId(null);
                setActiveTab("dashboard");
              }}
            />
          </Suspense>
        )}

        {activeTab === "activity" && (
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-4">
            <h1 className="text-2xl font-semibold" style={{ color: "var(--color-ink)" }}>
              Workspace Activity
            </h1>
            <div className="rounded-xl border divide-y" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
              {activity.length === 0 ? (
                <p className="p-6 text-sm" style={{ color: "var(--color-ink-muted)" }}>No activity yet.</p>
              ) : (
                activity.map((a) => (
                  <div key={a.id} className="p-4 flex items-center justify-between text-sm">
                    <div>
                      <span className="font-medium" style={{ color: "var(--color-ink)" }}>{a.details || a.action}</span>
                      {a.project_name && (
                        <span className="ml-2 text-xs" style={{ color: "var(--color-ink-muted)" }}>({a.project_name})</span>
                      )}
                    </div>
                    <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                      {new Date(a.created_at).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === "templates" && (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-4">
            <h1 className="text-2xl font-semibold" style={{ color: "var(--color-ink)" }}>
              Project Brief Templates
            </h1>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { name: "E-Commerce Storefront", desc: "Pages, product catalog, Stripe/Razorpay, shipping, and inventory." },
                { name: "SaaS MVP Web App", desc: "Auth, dashboard, billing, API integrations, and role-based access." },
                { name: "Marketing & Brand Site", desc: "Landing pages, CMS, SEO, analytics, and lead capture forms." },
              ].map((tpl) => (
                <div key={tpl.name} className="p-5 rounded-xl border space-y-3" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
                  <h3 className="font-semibold text-base" style={{ color: "var(--color-ink)" }}>{tpl.name}</h3>
                  <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{tpl.desc}</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("new_project")}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer"
                    style={{ backgroundColor: "var(--color-accent)" }}
                  >
                    Use in Analyzer
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "settings" && (
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-4">
            <h1 className="text-2xl font-semibold" style={{ color: "var(--color-ink)" }}>
              Workspace Settings
            </h1>
            <div className="p-5 rounded-xl border space-y-4" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-sm" style={{ color: "var(--color-ink)" }}>Appearance Theme</div>
                  <div className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Switch between Light and Dark mode</div>
                </div>
                <button
                  type="button"
                  onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
                  className="px-3.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink)" }}
                >
                  Current: {theme === "light" ? "Light" : "Dark"}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === "new_project" && (
          <Suspense fallback={<RouteFallback />}>
            <LazyApp
              embedded
              onBack={() => setActiveTab("dashboard")}
              onProjectSaved={(projectId) => {
                void refreshData();
                handleOpenProject(projectId);
              }}
            />
          </Suspense>
        )}
      </main>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={(u) => setUser(u)}
      />
    </div>
  );
};
