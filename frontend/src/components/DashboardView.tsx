import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FolderKanban,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import type { ActivityItem, ProjectRecord } from "../types/saas";
import { EChartPanel } from "./ui/EChartPanel";
import { SpotlightCard } from "./ui/SpotlightCard";

interface DashboardViewProps {
  projects: ProjectRecord[];
  activity: ActivityItem[];
  onOpenProject: (projectId: string) => void;
  onNewProject: () => void;
  onDeleteProject: (projectId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  projects,
  activity,
  onOpenProject,
  onNewProject,
  onDeleteProject,
}) => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"date" | "readiness" | "risk">("date");

  const stats = useMemo(() => {
    const total = projects.length;
    const ready = projects.filter((p) => p.readiness_score >= 75).length;
    const needsClarification = projects.filter(
      (p) => p.readiness_score < 75 && p.scope_risk_score < 61
    ).length;
    const highRisk = projects.filter((p) => p.scope_risk_score >= 61).length;
    return { total, ready, needsClarification, highRisk };
  }, [projects]);

  const filteredProjects = useMemo(() => {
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

  const attentionProjects = useMemo(
    () =>
      projects
        .filter((p) => p.scope_risk_score >= 61 || p.readiness_score < 50)
        .slice(0, 4),
    [projects]
  );

  const chartOption = useMemo(() => {
    const top = projects.slice(0, 8);
    return {
      tooltip: { trigger: "axis" as const },
      legend: { data: ["Readiness", "Scope Risk"], textStyle: { color: "#94a3b8", fontSize: 11 } },
      grid: { left: 32, right: 16, top: 32, bottom: 28 },
      xAxis: {
        type: "category" as const,
        data: top.map((p) => (p.name.length > 14 ? `${p.name.slice(0, 14)}…` : p.name)),
        axisLabel: { color: "#94a3b8", fontSize: 10 },
      },
      yAxis: {
        type: "value" as const,
        max: 100,
        axisLabel: { color: "#94a3b8", fontSize: 10 },
        splitLine: { lineStyle: { color: "rgba(148, 163, 184, 0.15)" } },
      },
      series: [
        {
          name: "Readiness",
          type: "bar" as const,
          data: top.map((p) => p.readiness_score),
          itemStyle: { color: "#10b981", borderRadius: [4, 4, 0, 0] },
        },
        {
          name: "Scope Risk",
          type: "bar" as const,
          data: top.map((p) => p.scope_risk_score),
          itemStyle: { color: "#6366f1", borderRadius: [4, 4, 0, 0] },
        },
      ],
    };
  }, [projects]);

  const statusBadge = (status: ProjectRecord["status"]) => {
    const map = {
      ready_to_plan: { label: "Ready to Plan", bg: "var(--color-confirmed-bg)", ink: "var(--color-confirmed-ink)" },
      needs_clarification: { label: "Needs Clarification", bg: "var(--color-unclear-bg)", ink: "var(--color-unclear-ink)" },
      high_risk: { label: "High Scope Risk", bg: "var(--color-missing-bg)", ink: "var(--color-missing-ink)" },
      not_ready: { label: "Not Ready", bg: "var(--color-pending-bg)", ink: "var(--color-pending-ink)" },
    };
    const cfg = map[status] || map.needs_clarification;
    return (
      <span
        className="px-2.5 py-0.5 rounded-full text-xs font-medium"
        style={{ backgroundColor: cfg.bg, color: cfg.ink }}
      >
        {cfg.label}
      </span>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight" style={{ color: "var(--color-ink)" }}>
            Project Intake & Risk Dashboard
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--color-ink-muted)" }}>
            Track client brief readiness, scope-creep risk, and pending decisions across all projects.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewProject}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white shadow-sm cursor-pointer hover:opacity-95"
          style={{ backgroundColor: "var(--color-accent)" }}
        >
          <Plus className="w-4 h-4" />
          Create New Project
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Projects", value: stats.total, icon: <FolderKanban className="w-5 h-5" />, color: "var(--color-accent)" },
          { label: "Ready to Plan", value: stats.ready, icon: <CheckCircle2 className="w-5 h-5" />, color: "var(--color-confirmed-ink)" },
          { label: "Needs Clarification", value: stats.needsClarification, icon: <Clock className="w-5 h-5" />, color: "var(--color-unclear-ink)" },
          { label: "High Scope Risk", value: stats.highRisk, icon: <ShieldAlert className="w-5 h-5" />, color: "var(--color-missing-ink)" },
        ].map((kpi, idx) => (
          <SpotlightCard
            key={kpi.label}
            delay={idx * 0.05}
            className="p-5"
            style={{ boxShadow: "var(--shadow-sm)" }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--color-ink-muted)" }}>
                {kpi.label}
              </span>
              <span style={{ color: kpi.color }}>{kpi.icon}</span>
            </div>
            <div className="text-3xl font-semibold mt-2" style={{ color: "var(--color-ink)" }}>
              {kpi.value}
            </div>
          </SpotlightCard>
        ))}
      </div>

      {/* Portfolio Readiness vs Scope Risk Chart */}
      {projects.length > 0 && (
        <div
          className="p-5 rounded-xl border space-y-2"
          style={{
            backgroundColor: "var(--color-surface)",
            borderColor: "var(--color-border)",
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>
              Portfolio Readiness vs. Scope Risk
            </h2>
            <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
              Interactive Apache ECharts overview
            </span>
          </div>
          <EChartPanel option={chartOption} height={210} />
        </div>
      )}

      {/* Main Grid: Projects + Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {/* Search, Filter, Sort */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--color-ink-muted)" }} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects or clients..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border text-sm focus:outline-none"
                style={{
                  backgroundColor: "var(--color-surface)",
                  borderColor: "var(--color-border)",
                  color: "var(--color-ink)",
                }}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="px-3 py-2 rounded-lg border text-sm"
              style={{
                backgroundColor: "var(--color-surface)",
                borderColor: "var(--color-border)",
                color: "var(--color-ink)",
              }}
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
              style={{
                backgroundColor: "var(--color-surface)",
                borderColor: "var(--color-border)",
                color: "var(--color-ink)",
              }}
            >
              <option value="date">Sort: Last Updated</option>
              <option value="readiness">Sort: Readiness Score</option>
              <option value="risk">Sort: Scope Risk</option>
            </select>
          </div>

          {/* Project Cards */}
          {filteredProjects.length === 0 ? (
            <div
              className="p-10 rounded-xl border text-center space-y-3"
              style={{
                backgroundColor: "var(--color-surface)",
                borderColor: "var(--color-border)",
              }}
            >
              <p className="text-base font-medium" style={{ color: "var(--color-ink)" }}>
                No projects yet
              </p>
              <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>
                Analyze a client request to create your first versioned project brief.
              </p>
              <button
                type="button"
                onClick={onNewProject}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-white cursor-pointer"
                style={{ backgroundColor: "var(--color-accent)" }}
              >
                <Plus className="w-4 h-4" />
                Analyze a Project
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredProjects.map((p) => (
                <div
                  key={p.id}
                  className="p-5 rounded-xl border flex flex-col justify-between gap-4 transition-all duration-150 hover:shadow-md"
                  style={{
                    backgroundColor: "var(--color-surface)",
                    borderColor: "var(--color-border)",
                  }}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-base" style={{ color: "var(--color-ink)" }}>
                          {p.name}
                        </h3>
                        <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                          {p.client_name} · v{p.current_version}
                        </p>
                      </div>
                      {statusBadge(p.status)}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2">
                      <div className="p-2.5 rounded-lg" style={{ backgroundColor: "var(--color-surface-raised)" }}>
                        <span className="text-[11px] uppercase tracking-wider" style={{ color: "var(--color-ink-muted)" }}>
                          Readiness
                        </span>
                        <div className="text-lg font-semibold" style={{ color: "var(--color-ink)" }}>
                          {p.readiness_score}/100
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg" style={{ backgroundColor: "var(--color-surface-raised)" }}>
                        <span className="text-[11px] uppercase tracking-wider" style={{ color: "var(--color-ink-muted)" }}>
                          Scope Risk
                        </span>
                        <div className="text-lg font-semibold" style={{ color: "var(--color-ink)" }}>
                          {p.scope_risk_score}/100
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: "var(--color-border)" }}>
                    <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                      Updated {new Date(p.updated_at).toLocaleDateString()}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onDeleteProject(p.id)}
                        aria-label={`Delete ${p.name}`}
                        className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                        style={{ color: "var(--color-ink-muted)" }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenProject(p.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer"
                        style={{ backgroundColor: "var(--color-accent)" }}
                      >
                        Open
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Sidebar: Attention & Activity */}
        <div className="space-y-6">
          <div
            className="p-5 rounded-xl border space-y-3"
            style={{
              backgroundColor: "var(--color-surface)",
              borderColor: "var(--color-border)",
            }}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" style={{ color: "var(--color-missing-ink)" }} />
              <h2 className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>
                Projects Needing Attention
              </h2>
            </div>
            {attentionProjects.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                All projects are within healthy readiness and risk thresholds.
              </p>
            ) : (
              <ul className="space-y-2">
                {attentionProjects.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => onOpenProject(p.id)}
                      className="w-full text-left p-2.5 rounded-lg border flex items-center justify-between hover:opacity-90 cursor-pointer"
                      style={{
                        backgroundColor: "var(--color-surface-raised)",
                        borderColor: "var(--color-border)",
                      }}
                    >
                      <div>
                        <div className="text-xs font-medium" style={{ color: "var(--color-ink)" }}>
                          {p.name}
                        </div>
                        <div className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                          Readiness {p.readiness_score}% · Risk {p.scope_risk_score}%
                        </div>
                      </div>
                      <ArrowUpRight className="w-3.5 h-3.5" style={{ color: "var(--color-ink-muted)" }} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div
            className="p-5 rounded-xl border space-y-3"
            style={{
              backgroundColor: "var(--color-surface)",
              borderColor: "var(--color-border)",
            }}
          >
            <h2 className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>
              Recent Activity
            </h2>
            {activity.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                No activity recorded yet.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {activity.slice(0, 8).map((a) => (
                  <li key={a.id} className="text-xs border-l-2 pl-2.5" style={{ borderColor: "var(--color-accent)" }}>
                    <div className="font-medium" style={{ color: "var(--color-ink)" }}>
                      {a.details || a.action}
                    </div>
                    <div className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                      {a.project_name ? `${a.project_name} · ` : ""}
                      {new Date(a.created_at).toLocaleString()}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
