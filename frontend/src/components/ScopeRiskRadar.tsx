import React, { useMemo, useState } from "react";
import { CheckCircle2, Download, Pencil, Plus, ShieldAlert, Trash2 } from "lucide-react";
import type { RiskAnalysis, RiskItem } from "../types/saas";
import { EChartPanel } from "./ui/EChartPanel";

interface ScopeRiskRadarProps {
  projectName: string;
  riskAnalysis: RiskAnalysis;
  risks: RiskItem[];
  onAddRisk: (payload: Partial<RiskItem>) => Promise<void>;
  onUpdateRisk: (riskId: string, payload: Partial<RiskItem>) => Promise<void>;
  onDeleteRisk: (riskId: string) => Promise<void>;
}

export const ScopeRiskRadar: React.FC<ScopeRiskRadarProps> = ({
  projectName,
  riskAnalysis,
  risks,
  onAddRisk,
  onUpdateRisk,
  onDeleteRisk,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editMitigation, setEditMitigation] = useState("");
  const [editImpact, setEditImpact] = useState<RiskItem["impact"]>("Medium");
  const [newRisk, setNewRisk] = useState({
    risk: "",
    description: "",
    impact: "Medium" as RiskItem["impact"],
    probability: "Medium" as RiskItem["probability"],
    mitigation: "",
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRisk.risk.trim()) return;
    await onAddRisk(newRisk);
    setNewRisk({ risk: "", description: "", impact: "Medium", probability: "Medium", mitigation: "" });
    setShowAdd(false);
  };

  const sanitizeCsvCell = (value: string) => {
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const handleExportCsv = () => {
    const headers = ["Risk", "Description", "Impact", "Probability", "Mitigation", "Status"];
    const rows = risks.map((r) => [
      sanitizeCsvCell(r.risk),
      sanitizeCsvCell(r.description),
      sanitizeCsvCell(r.impact),
      sanitizeCsvCell(r.probability),
      sanitizeCsvCell(r.mitigation),
      sanitizeCsvCell(r.status),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${projectName.toLowerCase().replace(/\s+/g, "-")}-risk-register.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const scoreColor =
    riskAnalysis.scope_risk_score <= 30
      ? "var(--color-confirmed-ink)"
      : riskAnalysis.scope_risk_score <= 60
      ? "var(--color-unclear-ink)"
      : "var(--color-missing-ink)";

  const gaugeOption = useMemo(
    () => ({
      series: [
        {
          type: "gauge" as const,
          startAngle: 200,
          endAngle: -20,
          min: 0,
          max: 100,
          pointer: { show: false },
          progress: { show: true, overlap: false, roundCap: true, clip: false },
          axisLine: { lineStyle: { width: 10, color: [[1, "rgba(148,163,184,0.2)"]] as [number, string][] } },
          splitLine: { show: false },
          axisTick: { show: false },
          axisLabel: { show: false },
          data: [{ value: riskAnalysis.scope_risk_score }],
          detail: {
            valueAnimation: true,
            fontSize: 18,
            fontWeight: 700,
            offsetCenter: [0, "5%"],
            color: "#6366f1",
            formatter: "{value}",
          },
        },
      ],
    }),
    [riskAnalysis.scope_risk_score]
  );

  return (
    <div className="space-y-6">
      {/* Score Overview */}
      <div
        className="p-5 rounded-xl border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        style={{
          backgroundColor: "var(--color-surface)",
          borderColor: "var(--color-border)",
        }}
      >
        <div className="flex items-center gap-4">
          <div className="w-24 h-24 shrink-0">
            <EChartPanel option={gaugeOption} height={96} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4" style={{ color: scoreColor }} />
              <h3 className="text-base font-semibold" style={{ color: "var(--color-ink)" }}>
                Scope-Creep & Risk Radar: {riskAnalysis.risk_level}
              </h3>
            </div>
            <p className="text-xs mt-1" style={{ color: "var(--color-ink-muted)" }}>
              Independent from Readiness Score. Calculated from ambiguous phrases and unresolved critical gaps.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
            style={{
              borderColor: "var(--color-border)",
              color: "var(--color-ink)",
            }}
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
            style={{
              borderColor: "var(--color-border)",
              color: "var(--color-ink)",
            }}
          >
            <Download className="w-3.5 h-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Matched High-Risk Phrases */}
      {riskAnalysis.matched_phrases.length > 0 && (
        <div className="space-y-2.5">
          <h4 className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>
            High-Risk Phrases Detected
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {riskAnalysis.matched_phrases.map((p) => (
              <div
                key={p.phrase}
                className="p-4 rounded-xl border space-y-1.5"
                style={{
                  backgroundColor: "var(--color-surface)",
                  borderColor: "var(--color-border)",
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded" style={{ backgroundColor: "var(--color-missing-bg)", color: "var(--color-missing-ink)" }}>
                    "{p.phrase}"
                  </span>
                  <span className="text-xs font-medium" style={{ color: "var(--color-ink-muted)" }}>
                    +{p.weight} risk pts
                  </span>
                </div>
                <p className="text-xs" style={{ color: "var(--color-ink-secondary)" }}>
                  <strong>Why risky:</strong> {p.why_risky}
                </p>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                  <strong>Clarification:</strong> {p.recommended_clarification}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Risk Register Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>
            Project Risk Register ({risks.length})
          </h4>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer"
            style={{ backgroundColor: "var(--color-accent)" }}
          >
            <Plus className="w-3.5 h-3.5" />
            Add Risk
          </button>
        </div>

        {showAdd && (
          <form
            onSubmit={handleCreate}
            className="p-4 rounded-xl border space-y-3"
            style={{
              backgroundColor: "var(--color-surface)",
              borderColor: "var(--color-border)",
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Risk title..."
                value={newRisk.risk}
                onChange={(e) => setNewRisk({ ...newRisk, risk: e.target.value })}
                className="px-3 py-2 rounded-lg border text-sm"
                style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
              />
              <select
                value={newRisk.impact}
                onChange={(e) => setNewRisk({ ...newRisk, impact: e.target.value as RiskItem["impact"] })}
                className="px-3 py-2 rounded-lg border text-sm"
                style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
              >
                <option value="Low">Impact: Low</option>
                <option value="Medium">Impact: Medium</option>
                <option value="High">Impact: High</option>
                <option value="Critical">Impact: Critical</option>
              </select>
              <select
                value={newRisk.probability}
                onChange={(e) => setNewRisk({ ...newRisk, probability: e.target.value as RiskItem["probability"] })}
                className="px-3 py-2 rounded-lg border text-sm"
                style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
              >
                <option value="Low">Probability: Low</option>
                <option value="Medium">Probability: Medium</option>
                <option value="High">Probability: High</option>
              </select>
            </div>
            <input
              type="text"
              placeholder="Mitigation plan..."
              value={newRisk.mitigation}
              onChange={(e) => setNewRisk({ ...newRisk, mitigation: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border text-sm"
              style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs rounded-lg border cursor-pointer" style={{ borderColor: "var(--color-border)", color: "var(--color-ink)" }}>
                Cancel
              </button>
              <button type="submit" className="px-3 py-1.5 text-xs rounded-lg text-white cursor-pointer" style={{ backgroundColor: "var(--color-accent)" }}>
                Save Risk
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--color-border)", backgroundColor: "var(--color-surface)" }}>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: "var(--color-border)", backgroundColor: "var(--color-surface-raised)", color: "var(--color-ink-muted)" }}>
                <th className="p-3 font-semibold">Risk</th>
                <th className="p-3 font-semibold">Impact</th>
                <th className="p-3 font-semibold">Probability</th>
                <th className="p-3 font-semibold">Mitigation</th>
                <th className="p-3 font-semibold">Status</th>
                <th className="p-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {risks.map((r) => (
                <tr key={r.id} className="border-b last:border-b-0" style={{ borderColor: "var(--color-border)" }}>
                  <td className="p-3 font-medium" style={{ color: "var(--color-ink)" }}>
                    <div>{r.risk}</div>
                    {r.description && <div className="text-[11px] font-normal mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{r.description}</div>}
                  </td>
                  <td className="p-3" style={{ color: "var(--color-ink-secondary)" }}>
                    {editingId === r.id ? (
                      <select
                        value={editImpact}
                        onChange={(e) => setEditImpact(e.target.value as RiskItem["impact"])}
                        className="px-2 py-1 rounded border text-xs"
                        style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                        <option value="Critical">Critical</option>
                      </select>
                    ) : (
                      r.impact
                    )}
                  </td>
                  <td className="p-3" style={{ color: "var(--color-ink-secondary)" }}>{r.probability}</td>
                  <td className="p-3" style={{ color: "var(--color-ink-muted)" }}>
                    {editingId === r.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editMitigation}
                          onChange={(e) => setEditMitigation(e.target.value)}
                          className="px-2 py-1 rounded border text-xs w-full"
                          style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            await onUpdateRisk(r.id, { impact: editImpact, mitigation: editMitigation });
                            setEditingId(null);
                          }}
                          className="px-2 py-1 rounded text-white text-[11px] cursor-pointer"
                          style={{ backgroundColor: "var(--color-accent)" }}
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      r.mitigation || "—"
                    )}
                  </td>
                  <td className="p-3">
                    <span
                      className="px-2 py-0.5 rounded-full text-[11px] font-medium"
                      style={{
                        backgroundColor: r.status === "Resolved" ? "var(--color-confirmed-bg)" : "var(--color-unclear-bg)",
                        color: r.status === "Resolved" ? "var(--color-confirmed-ink)" : "var(--color-unclear-ink)",
                      }}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="p-3 text-right space-x-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (editingId === r.id) {
                          setEditingId(null);
                        } else {
                          setEditingId(r.id);
                          setEditImpact(r.impact);
                          setEditMitigation(r.mitigation);
                        }
                      }}
                      title="Edit Risk"
                      className="p-1 rounded hover:opacity-80 cursor-pointer"
                      style={{ color: "var(--color-ink-muted)" }}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {r.status !== "Resolved" && (
                      <button
                        type="button"
                        onClick={() => onUpdateRisk(r.id, { status: "Resolved" })}
                        title="Mark Resolved"
                        className="p-1 rounded hover:opacity-80 cursor-pointer"
                        style={{ color: "var(--color-confirmed-ink)" }}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteRisk(r.id)}
                      title="Delete Risk"
                      className="p-1 rounded hover:opacity-80 cursor-pointer"
                      style={{ color: "var(--color-ink-muted)" }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {risks.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center" style={{ color: "var(--color-ink-muted)" }}>
                    No risks logged yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
