import React, { useState } from "react";
import { Download, Eye, GitCommit, GitCompare, RotateCcw } from "lucide-react";
import type { BriefVersion } from "../types/saas";

interface VersionHistoryPanelProps {
  projectName: string;
  currentVersion: number;
  versions: BriefVersion[];
  onInspectVersion: (version: BriefVersion) => void;
  onRestoreVersion: (versionNumber: number) => Promise<void>;
}

export const VersionHistoryPanel: React.FC<VersionHistoryPanelProps> = ({
  projectName,
  currentVersion,
  versions,
  onInspectVersion,
  onRestoreVersion,
}) => {
  const [restoring, setRestoring] = useState<number | null>(null);
  const [compareLeft, setCompareLeft] = useState<number>(versions[1]?.version_number || versions[0]?.version_number || 1);
  const [compareRight, setCompareRight] = useState<number>(versions[0]?.version_number || 1);
  const [showCompare, setShowCompare] = useState(false);

  const leftVer = versions.find((v) => v.version_number === compareLeft);
  const rightVer = versions.find((v) => v.version_number === compareRight);

  const handleExportHistory = () => {
    const blob = new Blob(
      [JSON.stringify({ project: projectName, exported_at: new Date().toISOString(), versions }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${projectName.toLowerCase().replace(/\s+/g, "-")}-history.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestore = async (verNum: number) => {
    setRestoring(verNum);
    try {
      await onRestoreVersion(verNum);
    } finally {
      setRestoring(null);
    }
  };

  const sourceLabel: Record<string, string> = {
    initial_analysis: "Initial Analysis",
    client_reply: "Client Reply",
    manual_edit: "Manual Edit",
    decision_approved: "Decision Approved",
    restore: "Restored Version",
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold" style={{ color: "var(--color-ink)" }}>
            Living Brief Version History
          </h3>
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            Immutable audit trail of every clarification round, manual edit, and decision approval.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {versions.length >= 2 && (
            <button
              type="button"
              onClick={() => setShowCompare((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
              style={{
                borderColor: "var(--color-border)",
                backgroundColor: showCompare ? "var(--color-surface-subtle)" : "var(--color-surface)",
                color: showCompare ? "var(--color-accent)" : "var(--color-ink)",
              }}
            >
              <GitCompare className="w-3.5 h-3.5" />
              Compare Versions
            </button>
          )}
          <button
            type="button"
            onClick={handleExportHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
            style={{
              borderColor: "var(--color-border)",
              backgroundColor: "var(--color-surface)",
              color: "var(--color-ink)",
            }}
          >
            <Download className="w-3.5 h-3.5" />
            Export Audit Trail (JSON)
          </button>
        </div>
      </div>

      {showCompare && leftVer && rightVer && (
        <div className="p-4 rounded-xl border space-y-3" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold" style={{ color: "var(--color-ink)" }}>Compare:</span>
            <select
              value={compareLeft}
              onChange={(e) => setCompareLeft(Number(e.target.value))}
              className="px-2.5 py-1 rounded border"
              style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            >
              {versions.map((v) => (
                <option key={v.id} value={v.version_number}>v{v.version_number} ({v.summary})</option>
              ))}
            </select>
            <span>vs</span>
            <select
              value={compareRight}
              onChange={(e) => setCompareRight(Number(e.target.value))}
              className="px-2.5 py-1 rounded border"
              style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            >
              {versions.map((v) => (
                <option key={v.id} value={v.version_number}>v{v.version_number} ({v.summary})</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg border" style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)" }}>
              <div className="font-semibold mb-1">v{leftVer.version_number} · Readiness {leftVer.analysis.readiness?.score ?? 0}/100</div>
              <div>Confirmed: {leftVer.analysis.confirmed_requirements?.length || 0} · Missing: {leftVer.analysis.missing_information?.length || 0}</div>
              <div className="mt-1 opacity-80">Timeline: {leftVer.analysis.project_brief?.timeline || "Not specified"}</div>
            </div>
            <div className="p-3 rounded-lg border" style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)" }}>
              <div className="font-semibold mb-1">v{rightVer.version_number} · Readiness {rightVer.analysis.readiness?.score ?? 0}/100</div>
              <div>Confirmed: {rightVer.analysis.confirmed_requirements?.length || 0} · Missing: {rightVer.analysis.missing_information?.length || 0}</div>
              <div className="mt-1 opacity-80">Timeline: {rightVer.analysis.project_brief?.timeline || "Not specified"}</div>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {versions.map((v) => {
          const isCurrent = v.version_number === currentVersion;
          return (
            <div
              key={v.id}
              className="p-4 rounded-xl border space-y-2.5"
              style={{
                backgroundColor: "var(--color-surface)",
                borderColor: isCurrent ? "var(--color-accent)" : "var(--color-border)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GitCommit className="w-4 h-4" style={{ color: "var(--color-accent)" }} />
                  <span className="font-semibold text-sm" style={{ color: "var(--color-ink)" }}>
                    v{v.version_number}
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[11px] font-medium"
                    style={{
                      backgroundColor: "var(--color-surface-subtle)",
                      color: "var(--color-accent)",
                    }}
                  >
                    {sourceLabel[v.source] || v.source}
                  </span>
                  {isCurrent && (
                    <span
                      className="px-2 py-0.5 rounded-full text-[11px] font-medium"
                      style={{
                        backgroundColor: "var(--color-confirmed-bg)",
                        color: "var(--color-confirmed-ink)",
                      }}
                    >
                      Current
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                    {new Date(v.created_at).toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => onInspectVersion(v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer"
                    style={{
                      borderColor: "var(--color-border)",
                      color: "var(--color-ink)",
                    }}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Inspect
                  </button>
                  {!isCurrent && (
                    <button
                      type="button"
                      disabled={restoring === v.version_number}
                      onClick={() => handleRestore(v.version_number)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-50"
                      style={{
                        borderColor: "var(--color-border)",
                        color: "var(--color-accent)",
                      }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {restoring === v.version_number ? "Restoring..." : "Restore"}
                    </button>
                  )}
                </div>
              </div>

              <p className="text-sm" style={{ color: "var(--color-ink-secondary)" }}>
                {v.summary}
              </p>

              {v.changes && v.changes.length > 0 && (
                <ul className="space-y-1 pt-1">
                  {v.changes.map((c, idx) => (
                    <li
                      key={idx}
                      className="text-xs font-mono px-2.5 py-1 rounded"
                      style={{
                        backgroundColor:
                          c.type === "+"
                            ? "var(--color-confirmed-bg)"
                            : c.type === "-"
                            ? "var(--color-missing-bg)"
                            : "var(--color-unclear-bg)",
                        color:
                          c.type === "+"
                            ? "var(--color-confirmed-ink)"
                            : c.type === "-"
                            ? "var(--color-missing-ink)"
                            : "var(--color-unclear-ink)",
                      }}
                    >
                      {c.type} {c.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
