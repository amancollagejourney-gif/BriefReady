import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  GitBranch,
  HelpCircle,
  MessageSquarePlus,
  Save,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { applyClientReply } from "../api/client";
import {
  addBriefVersion,
  addDecision,
  addRisk,
  deleteRisk,
  getProjectDetail,
  restoreBriefVersion,
  updateDecision,
  updateRisk,
} from "../api/projectsApi";
import type { AnalysisResult, ApplyReplyResponse, ProjectBrief } from "../types/brief";
import type {
  BriefVersion,
  DecisionCard,
  ProjectRecord,
  RiskAnalysis,
  RiskItem,
  VersionChange,
} from "../types/saas";
import { DecisionCardsPanel } from "./DecisionCardsPanel";
import { ScopeRiskRadar } from "./ScopeRiskRadar";
import { VersionHistoryPanel } from "./VersionHistoryPanel";

interface ProjectWorkspaceProps {
  projectId: string;
  onBack: () => void;
}

type WorkspaceTab = "overview" | "versions" | "risks" | "decisions" | "reply";

const BRIEF_FIELD_LABELS: Array<{ key: keyof Omit<ProjectBrief, "unresolved_fields">; label: string }> = [
  { key: "project_title", label: "Project Title" },
  { key: "project_overview", label: "Project Overview" },
  { key: "project_objective", label: "Project Objective" },
  { key: "target_audience", label: "Target Audience" },
  { key: "confirmed_requirements", label: "Confirmed Requirements" },
  { key: "required_pages_or_modules", label: "Required Pages / Modules" },
  { key: "feature_requirements", label: "Feature Requirements" },
  { key: "technical_requirements", label: "Technical Requirements" },
  { key: "deliverables", label: "Deliverables" },
  { key: "timeline", label: "Timeline" },
  { key: "constraints_and_dependencies", label: "Constraints & Dependencies" },
  { key: "acceptance_criteria", label: "Acceptance Criteria" },
  { key: "pending_decisions", label: "Pending Decisions" },
];

export const ProjectWorkspace: React.FC<ProjectWorkspaceProps> = ({ projectId, onBack }) => {
  const [tab, setTab] = useState<WorkspaceTab>("overview");
  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [versions, setVersions] = useState<BriefVersion[]>([]);
  const [risks, setRisks] = useState<RiskItem[]>([]);
  const [decisions, setDecisions] = useState<DecisionCard[]>([]);
  const [riskAnalysis, setRiskAnalysis] = useState<RiskAnalysis>({
    scope_risk_score: 0,
    risk_level: "Low Risk",
    matched_phrases: [],
  });
  const [inspectedVersion, setInspectedVersion] = useState<BriefVersion | null>(null);
  const [showOriginalRequest, setShowOriginalRequest] = useState(true);

  // Brief editing state
  const [editableBrief, setEditableBrief] = useState<ProjectBrief | null>(null);
  const [savingBrief, setSavingBrief] = useState(false);

  // Client reply loop state
  const [replyText, setReplyText] = useState("");
  const [evaluatingReply, setEvaluatingReply] = useState(false);
  const [replyPreview, setReplyPreview] = useState<ApplyReplyResponse | null>(null);
  const [replyError, setReplyError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await getProjectDetail(projectId);
      setProject(data.project);
      setVersions(data.versions);
      setRisks(data.risks);
      setDecisions(data.decisions);
      setRiskAnalysis(data.risk_analysis);
      if (data.project.latest_analysis?.project_brief) {
        setEditableBrief(data.project.latest_analysis.project_brief);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [projectId]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-4">
        <div className="h-8 w-48 rounded-lg animate-pulse" style={{ backgroundColor: "var(--color-surface-raised)" }} />
        <div className="h-40 rounded-xl animate-pulse" style={{ backgroundColor: "var(--color-surface-raised)" }} />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <p style={{ color: "var(--color-ink-muted)" }}>Project not found.</p>
        <button type="button" onClick={onBack} className="mt-3 text-sm underline cursor-pointer" style={{ color: "var(--color-accent)" }}>
          Back to Dashboard
        </button>
      </div>
    );
  }

  const activeAnalysis: AnalysisResult | null | undefined = inspectedVersion?.analysis || project.latest_analysis;

  const handleSaveBriefVersion = async () => {
    if (!activeAnalysis || !editableBrief) return;
    setSavingBrief(true);
    try {
      const prevBrief = activeAnalysis.project_brief;
      const changes: VersionChange[] = [];
      for (const { key, label } of BRIEF_FIELD_LABELS) {
        if (prevBrief[key] !== editableBrief[key]) {
          changes.push({
            type: "~",
            field: key,
            message: `${label} updated`,
          });
        }
      }
      await addBriefVersion(project.id, {
        source: "manual_edit",
        summary: changes.length > 0 ? `Edited ${changes.length} brief field(s)` : "Saved brief snapshot",
        analysis: { ...activeAnalysis, project_brief: editableBrief },
        changes,
      });
      await load();
    } finally {
      setSavingBrief(false);
    }
  };

  const handleEvaluateReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAnalysis || !replyText.trim()) return;
    setEvaluatingReply(true);
    setReplyError(null);
    try {
      const res = await applyClientReply(
        replyText.trim(),
        activeAnalysis,
        activeAnalysis.client_questions || []
      );
      setReplyPreview(res);
    } catch (err) {
      setReplyError(err instanceof Error ? err.message : "Failed to analyze client reply");
    } finally {
      setEvaluatingReply(false);
    }
  };

  const handleApplyReplyVersion = async () => {
    if (!activeAnalysis || !replyPreview) return;
    const verified = replyPreview.proposals.filter((p) => p.quote_verified && p.new_status === "confirmed");
    const changes: VersionChange[] = verified.map((p) => ({
      type: "+",
      field: p.category,
      message: `${p.item_label}: ${p.reason}`,
    }));
    const newConfirmed = [
      ...(activeAnalysis.confirmed_requirements || []),
      ...verified.map((p, idx) => ({
        id: `reply-${Date.now()}-${idx}`,
        requirement: `${p.item_label}: ${p.reason}`,
        evidence_quote: p.reply_quote,
        explanation: "Confirmed via client reply.",
        source_label: "Client Provided" as const,
      })),
    ];
    const resolvedLabels = new Set(verified.map((v) => v.item_label.toLowerCase()));
    const remainingMissing = (activeAnalysis.missing_information || []).filter(
      (m) => !resolvedLabels.has(m.topic.toLowerCase())
    );

    const updatedAnalysis: AnalysisResult = {
      ...activeAnalysis,
      readiness: replyPreview.projected_after_readiness,
      confirmed_requirements: newConfirmed,
      missing_information: remainingMissing,
      project_brief: editableBrief || activeAnalysis.project_brief,
    };

    await addBriefVersion(project.id, {
      source: "client_reply",
      summary: `Client reply applied (+${verified.length} confirmed)`,
      analysis: updatedAnalysis,
      changes,
    });
    setReplyText("");
    setReplyPreview(null);
    await load();
    setTab("versions");
  };

  const tabs: { id: WorkspaceTab; label: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "4-Lens Analysis", icon: <FileText className="w-4 h-4" /> },
    { id: "versions", label: `Living Brief (${versions.length})`, icon: <GitBranch className="w-4 h-4" /> },
    { id: "risks", label: `Risk Radar (${risks.length})`, icon: <ShieldAlert className="w-4 h-4" /> },
    { id: "decisions", label: `Decision Cards (${decisions.length})`, icon: <Sparkles className="w-4 h-4" /> },
    { id: "reply", label: "Client Reply Loop", icon: <MessageSquarePlus className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
            style={{ color: "var(--color-ink-muted)" }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Dashboard
          </button>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight" style={{ color: "var(--color-ink)" }}>
              {project.name}
            </h1>
            <span
              className="px-2.5 py-0.5 rounded-full text-xs font-medium"
              style={{ backgroundColor: "var(--color-surface-subtle)", color: "var(--color-accent)" }}
            >
              v{project.current_version}
            </span>
          </div>
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            Client: {project.client_name} · Readiness: {project.readiness_score}/100 · Scope Risk: {project.scope_risk_score}/100
          </p>
        </div>
      </div>

      {inspectedVersion && (
        <div
          className="p-3 rounded-xl border flex items-center justify-between text-xs"
          style={{ backgroundColor: "var(--color-unclear-bg)", borderColor: "var(--color-unclear-border)", color: "var(--color-unclear-ink)" }}
        >
          <span>Inspecting historical snapshot <strong>v{inspectedVersion.version_number}</strong> ({inspectedVersion.summary})</span>
          <button type="button" onClick={() => setInspectedVersion(null)} className="underline font-medium cursor-pointer">
            Return to latest (v{project.current_version})
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b pb-3" style={{ borderColor: "var(--color-border)" }}>
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer"
              style={{
                backgroundColor: active ? "var(--color-accent)" : "var(--color-surface)",
                color: active ? "#ffffff" : "var(--color-ink-muted)",
                border: active ? "1px solid transparent" : "1px solid var(--color-border)",
              }}
            >
              {t.icon}
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Overview: 4-Lens Analysis + Collapsible Source */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="rounded-xl border" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
            <button
              type="button"
              onClick={() => setShowOriginalRequest((v) => !v)}
              className="w-full p-4 flex items-center justify-between text-sm font-semibold cursor-pointer"
              style={{ color: "var(--color-ink)" }}
            >
              <span>Original Client Request (Source of Truth)</span>
              {showOriginalRequest ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {showOriginalRequest && (
              <div className="px-4 pb-4 text-sm whitespace-pre-wrap leading-relaxed" style={{ color: "var(--color-ink-secondary)" }}>
                {project.original_request || "No request text recorded."}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* 1. Confirmed Requirements */}
            <div className="p-5 rounded-xl border space-y-3" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" style={{ color: "var(--color-confirmed-ink)" }} />
                <h3 className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>
                  Confirmed Requirements ({activeAnalysis?.confirmed_requirements?.length || 0})
                </h3>
              </div>
              <ul className="space-y-2">
                {(activeAnalysis?.confirmed_requirements || []).map((req, idx) => (
                  <li key={idx} className="p-3 rounded-lg border text-xs space-y-1" style={{ backgroundColor: "var(--color-confirmed-bg)", borderColor: "var(--color-confirmed-border)", color: "var(--color-confirmed-ink)" }}>
                    <div className="font-semibold">{req.requirement}</div>
                    <div className="italic opacity-90">"{req.evidence_quote}"</div>
                  </li>
                ))}
              </ul>
            </div>

            {/* 2. Unclear Statements */}
            <div className="p-5 rounded-xl border space-y-3" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4" style={{ color: "var(--color-unclear-ink)" }} />
                <h3 className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>
                  Unclear Statements ({activeAnalysis?.unclear_statements?.length || 0})
                </h3>
              </div>
              <ul className="space-y-2">
                {(activeAnalysis?.unclear_statements || []).map((u, idx) => (
                  <li key={idx} className="p-3 rounded-lg border text-xs space-y-1" style={{ backgroundColor: "var(--color-unclear-bg)", borderColor: "var(--color-unclear-border)", color: "var(--color-unclear-ink)" }}>
                    <div className="font-semibold">"{u.phrase}"</div>
                    <div>{u.why_ambiguous}</div>
                    <div className="opacity-90"><strong>Clarify:</strong> {u.clarification_required}</div>
                  </li>
                ))}
              </ul>
            </div>

            {/* 3. Missing Information */}
            <div className="p-5 rounded-xl border space-y-3" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4" style={{ color: "var(--color-missing-ink)" }} />
                <h3 className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>
                  Missing Information ({activeAnalysis?.missing_information?.length || 0})
                </h3>
              </div>
              <ul className="space-y-2">
                {(activeAnalysis?.missing_information || []).map((m, idx) => (
                  <li key={idx} className="p-3 rounded-lg border text-xs space-y-1" style={{ backgroundColor: "var(--color-missing-bg)", borderColor: "var(--color-missing-border)", color: "var(--color-missing-ink)" }}>
                    <div className="font-semibold">{m.topic} ({m.impact})</div>
                    <div>{m.why_needed}</div>
                  </li>
                ))}
              </ul>
            </div>

            {/* 4. Decisions Pending */}
            <div className="p-5 rounded-xl border space-y-3" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4" style={{ color: "var(--color-pending-ink)" }} />
                <h3 className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>
                  Decisions Pending ({activeAnalysis?.pending_decisions?.length || 0})
                </h3>
              </div>
              <ul className="space-y-2">
                {(activeAnalysis?.pending_decisions || []).map((d, idx) => (
                  <li key={idx} className="p-3 rounded-lg border text-xs space-y-1" style={{ backgroundColor: "var(--color-pending-bg)", borderColor: "var(--color-pending-border)", color: "var(--color-pending-ink)" }}>
                    <div className="font-semibold">{d.decision}</div>
                    <div>{d.options_or_context}</div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Living Brief & Version History */}
      {tab === "versions" && (
        <div className="space-y-8">
          {editableBrief && (
            <div className="p-5 rounded-xl border space-y-4" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold" style={{ color: "var(--color-ink)" }}>
                    Editable Living Project Brief (13 Fields)
                  </h3>
                  <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                    Saving edits creates a new immutable version without overwriting history.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingBrief}
                  onClick={handleSaveBriefVersion}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: "var(--color-accent)" }}
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingBrief ? "Saving..." : "Save as New Version"}
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {BRIEF_FIELD_LABELS.map(({ key, label }) => (
                  <div key={key} className="space-y-1">
                    <label className="text-xs font-medium" style={{ color: "var(--color-ink-secondary)" }}>
                      {label}
                    </label>
                    <textarea
                      rows={2}
                      value={editableBrief[key]}
                      onChange={(e) => setEditableBrief({ ...editableBrief, [key]: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border text-xs"
                      style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <VersionHistoryPanel
            projectName={project.name}
            currentVersion={project.current_version}
            versions={versions}
            onInspectVersion={(v) => {
              setInspectedVersion(v);
              setTab("overview");
            }}
            onRestoreVersion={async (verNum) => {
              await restoreBriefVersion(project.id, verNum);
              await load();
            }}
          />
        </div>
      )}

      {tab === "risks" && (
        <ScopeRiskRadar
          projectName={project.name}
          riskAnalysis={riskAnalysis}
          risks={risks}
          onAddRisk={async (payload) => {
            await addRisk(project.id, payload);
            await load();
          }}
          onUpdateRisk={async (riskId, payload) => {
            await updateRisk(project.id, riskId, payload);
            await load();
          }}
          onDeleteRisk={async (riskId) => {
            await deleteRisk(project.id, riskId);
            await load();
          }}
        />
      )}

      {tab === "decisions" && (
        <DecisionCardsPanel
          decisions={decisions}
          onAddDecision={async (payload) => {
            await addDecision(project.id, payload);
            await load();
          }}
          onUpdateDecision={async (decId, payload) => {
            await updateDecision(project.id, decId, payload);
            await load();
          }}
        />
      )}

      {/* Client Reply Loop inside Saved Project */}
      {tab === "reply" && (
        <div className="p-5 rounded-xl border space-y-4" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
          <div>
            <h3 className="text-base font-semibold" style={{ color: "var(--color-ink)" }}>
              Client Reply Loop
            </h3>
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
              Paste a client's email or chat reply to verify new answers, preview readiness score changes, and record a new Living Brief version.
            </p>
          </div>
          <form onSubmit={handleEvaluateReply} className="space-y-3">
            <textarea
              rows={4}
              required
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Paste the client's reply here (e.g. 'Budget is $5,000, launch by June 15, pickup only...')"
              className="w-full p-3 rounded-xl border text-sm"
              style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />
            {replyError && (
              <div className="p-2.5 rounded-lg text-xs" style={{ backgroundColor: "var(--color-missing-bg)", color: "var(--color-missing-ink)" }}>
                {replyError}
              </div>
            )}
            <button
              type="submit"
              disabled={evaluatingReply}
              className="px-4 py-2 rounded-lg text-xs font-medium text-white cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: "var(--color-accent)" }}
            >
              {evaluatingReply ? "Analyzing Reply..." : "Preview Reply Changes"}
            </button>
          </form>

          {replyPreview && (
            <div className="p-4 rounded-xl border space-y-3" style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)" }}>
              <div className="flex items-center justify-between text-xs">
                <span>
                  Readiness Score: <strong>{replyPreview.before_readiness.score}</strong> → <strong>{replyPreview.projected_after_readiness.score}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleApplyReplyVersion}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer"
                  style={{ backgroundColor: "var(--color-confirmed-ink)" }}
                >
                  Apply Verified & Create New Version
                </button>
              </div>
              <ul className="space-y-1.5 text-xs">
                {replyPreview.proposals.map((p, idx) => (
                  <li key={idx} className="p-2 rounded border" style={{ borderColor: "var(--color-border)", backgroundColor: "var(--color-surface)" }}>
                    <strong>{p.item_label}</strong> ({p.new_status}): {p.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
