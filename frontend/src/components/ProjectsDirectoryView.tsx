import React, { useMemo, useState } from "react";
import { ArrowUpRight, FolderKanban, Plus, Search, Trash2 } from "lucide-react";
import type { ProjectRecord } from "../types/saas";

interface ProjectsDirectoryViewProps {
  projects: ProjectRecord[];
  onOpenProject: (projectId: string) => void;
  onNewProject: () => void;
  onDeleteProject: (projectId: string) => void;
}

export const ProjectsDirectoryView: React.FC<ProjectsDirectoryViewProps> = ({
  projects,
  onOpenProject,
  onNewProject,
  onDeleteProject,
}) => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"date" | "readiness" | "risk">("date");

  const filtered = useMemo(() => {
    return projects
      .filter((p) => {
        const matchesSearch =
          !search.trim() ||
          p.name.toLowerCase().includes(search.toLowerCase()) ||
          p.client_name.toLowerCase().includes(search.toLowerCase());
        const matchesStatus = statusFilter === "all" || p.status === statusFilter;
        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => {
        if (sortBy === "readiness") return b.readiness_score - a.readiness_score;
        if (sortBy === "risk") return b.scope_risk_score - a.scope_risk_score;
        return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      });
  }, [projects, search, statusFilter, sortBy]);

  const statusBadge = (status: ProjectRecord["status"]) => {
    const map = {
      ready_to_plan: { label: "Ready to Plan", bg: "var(--color-confirmed-bg)", ink: "var(--color-confirmed-ink)" },
      needs_clarification: { label: "Needs Clarification", bg: "var(--color-unclear-bg)", ink: "var(--color-unclear-ink)" },
      high_risk: { label: "High Scope Risk", bg: "var(--color-missing-bg)", ink: "var(--color-missing-ink)" },
      not_ready: { label: "Not Ready", bg: "var(--color-pending-bg)", ink: "var(--color-pending-ink)" },
    };
    const cfg = map[status] || map.needs_clarification;
    return (
      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium" style={{ backgroundColor: cfg.bg, color: cfg.ink }}>
        {cfg.label}
      </span>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: "var(--color-surface-subtle)", color: "var(--color-accent)" }}>
            <FolderKanban className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight" style={{ color: "var(--color-ink)" }}>
              All Projects ({projects.length})
            </h1>
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
              Manage saved client briefs, inspect version history, and track readiness & risk across your portfolio.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onNewProject}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-white cursor-pointer"
          style={{ backgroundColor: "var(--color-accent)" }}
        >
          <Plus className="w-4 h-4" />
          New Project
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--color-ink-muted)" }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by project or client name..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border text-sm"
            style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="px-3 py-2 rounded-lg border text-sm"
          style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
        >
          <option value="all">All Statuses</option>
          <option value="ready_to_plan">Ready to Plan</option>
          <option value="needs_clarification">Needs Clarification</option>
          <option value="high_risk">High Scope Risk</option>
          <option value="not_ready">Not Ready</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "date" | "readiness" | "risk")}
          aria-label="Sort projects"
          className="px-3 py-2 rounded-lg border text-sm"
          style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
        >
          <option value="date">Sort: Last Updated</option>
          <option value="readiness">Sort: Readiness Score</option>
          <option value="risk">Sort: Scope Risk</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b text-xs uppercase tracking-wider" style={{ borderColor: "var(--color-border)", backgroundColor: "var(--color-surface-raised)", color: "var(--color-ink-muted)" }}>
              <th className="p-4 font-semibold">Project</th>
              <th className="p-4 font-semibold">Client</th>
              <th className="p-4 font-semibold">Version</th>
              <th className="p-4 font-semibold">Readiness</th>
              <th className="p-4 font-semibold">Scope Risk</th>
              <th className="p-4 font-semibold">Status</th>
              <th className="p-4 font-semibold">Updated</th>
              <th className="p-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id} className="border-b last:border-b-0 hover:opacity-95" style={{ borderColor: "var(--color-border)" }}>
                <td className="p-4 font-medium" style={{ color: "var(--color-ink)" }}>{p.name}</td>
                <td className="p-4 text-xs" style={{ color: "var(--color-ink-secondary)" }}>{p.client_name}</td>
                <td className="p-4 text-xs font-mono" style={{ color: "var(--color-accent)" }}>v{p.current_version}</td>
                <td className="p-4 text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{p.readiness_score}/100</td>
                <td className="p-4 text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{p.scope_risk_score}/100</td>
                <td className="p-4">{statusBadge(p.status)}</td>
                <td className="p-4 text-xs" style={{ color: "var(--color-ink-muted)" }}>{new Date(p.updated_at).toLocaleDateString()}</td>
                <td className="p-4 text-right space-x-2">
                  <button
                    type="button"
                    onClick={() => onOpenProject(p.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer"
                    style={{ backgroundColor: "var(--color-accent)" }}
                  >
                    Open
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProject(p.id)}
                    aria-label={`Delete ${p.name}`}
                    className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                    style={{ color: "var(--color-ink-muted)" }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="p-10 text-center text-sm" style={{ color: "var(--color-ink-muted)" }}>
                  No matching projects found. Click <strong>New Project</strong> to analyze a client request.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
