import React, { useState } from "react";
import { Check, CheckCircle2, Clock, Plus, Sparkles, UserCheck } from "lucide-react";
import type { DecisionApprovalStatus, DecisionCard, DecisionOption } from "../types/saas";

interface DecisionCardsPanelProps {
  decisions: DecisionCard[];
  onAddDecision: (payload: Partial<DecisionCard>) => Promise<void>;
  onUpdateDecision: (decisionId: string, payload: Partial<DecisionCard>) => Promise<void>;
}

export const DecisionCardsPanel: React.FC<DecisionCardsPanelProps> = ({
  decisions,
  onAddDecision,
  onUpdateDecision,
}) => {
  const [showNewCard, setShowNewCard] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [addingOptionFor, setAddingOptionFor] = useState<string | null>(null);
  const [optLabel, setOptLabel] = useState("");
  const [optTimeline, setOptTimeline] = useState("Baseline");
  const [optCost, setOptCost] = useState("Included");

  const statusBadge = (status: DecisionApprovalStatus) => {
    const map: Record<DecisionApprovalStatus, { label: string; bg: string; ink: string }> = {
      suggested_by_ai: { label: "Suggested by AI", bg: "var(--color-pending-bg)", ink: "var(--color-pending-ink)" },
      selected_by_team: { label: "Selected by Team", bg: "var(--color-unclear-bg)", ink: "var(--color-unclear-ink)" },
      awaiting_client_approval: { label: "Awaiting Client Approval", bg: "var(--color-unclear-bg)", ink: "var(--color-unclear-ink)" },
      approved_by_client: { label: "Approved by Client", bg: "var(--color-confirmed-bg)", ink: "var(--color-confirmed-ink)" },
    };
    const cfg = map[status] || map.suggested_by_ai;
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium" style={{ backgroundColor: cfg.bg, color: cfg.ink }}>
        {cfg.label}
      </span>
    );
  };

  const handleCreateCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await onAddDecision({
      title: newTitle.trim(),
      description: newDesc.trim() || "Pending architectural or scope decision.",
      approval_status: "suggested_by_ai",
      options: [
        {
          id: crypto.randomUUID(),
          label: "Option A (Standard)",
          description: "Standard approach.",
          advantages: "Predictable timeline and cost.",
          disadvantages: "Standard feature set.",
          complexity: "Medium",
          timeline_impact: "Baseline",
          cost_impact: "Included",
        },
      ],
    });
    setNewTitle("");
    setNewDesc("");
    setShowNewCard(false);
  };

  const handleAddCustomOption = async (card: DecisionCard) => {
    if (!optLabel.trim()) return;
    const newOpt: DecisionOption = {
      id: crypto.randomUUID(),
      label: optLabel.trim(),
      description: "Custom team-proposed option.",
      advantages: "Tailored to project constraints.",
      disadvantages: "Requires client sign-off.",
      complexity: "Medium",
      timeline_impact: optTimeline,
      cost_impact: optCost,
    };
    await onUpdateDecision(card.id, { options: [...card.options, newOpt] });
    setOptLabel("");
    setAddingOptionFor(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold" style={{ color: "var(--color-ink)" }}>
            Interactive Decision Cards
          </h3>
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            Compare options, select a team recommendation, and record explicit client approval. Team selections never auto-confirm as client requirements.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewCard((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer"
          style={{ backgroundColor: "var(--color-accent)" }}
        >
          <Plus className="w-3.5 h-3.5" />
          New Decision Card
        </button>
      </div>

      {showNewCard && (
        <form
          onSubmit={handleCreateCard}
          className="p-4 rounded-xl border space-y-3"
          style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)" }}
        >
          <input
            type="text"
            required
            placeholder="Decision title (e.g. Website Platform)"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border text-sm"
            style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
          />
          <input
            type="text"
            placeholder="Why this decision is needed..."
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border text-sm"
            style={{ backgroundColor: "var(--color-surface-raised)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNewCard(false)} className="px-3 py-1.5 text-xs rounded-lg border cursor-pointer" style={{ borderColor: "var(--color-border)", color: "var(--color-ink)" }}>
              Cancel
            </button>
            <button type="submit" className="px-3 py-1.5 text-xs rounded-lg text-white cursor-pointer" style={{ backgroundColor: "var(--color-accent)" }}>
              Create Card
            </button>
          </div>
        </form>
      )}

      {decisions.length === 0 ? (
        <div className="p-8 rounded-xl border text-center text-sm" style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
          No pending decisions for this project yet.
        </div>
      ) : (
        <div className="space-y-4">
          {decisions.map((card) => (
            <div
              key={card.id}
              className="p-5 rounded-xl border space-y-4"
              style={{
                backgroundColor: "var(--color-surface)",
                borderColor: card.approval_status === "approved_by_client" ? "var(--color-confirmed-border)" : "var(--color-border)",
              }}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4" style={{ color: "var(--color-accent)" }} />
                    <h4 className="font-semibold text-sm" style={{ color: "var(--color-ink)" }}>
                      {card.title}
                    </h4>
                  </div>
                  <p className="text-xs mt-1" style={{ color: "var(--color-ink-muted)" }}>
                    {card.description}
                  </p>
                </div>
                {statusBadge(card.approval_status)}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {card.options.map((opt) => {
                  const isSelected = card.selected_option_id === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateDecision(card.id, {
                          selected_option_id: opt.id,
                          approval_status:
                            card.approval_status === "approved_by_client"
                              ? "approved_by_client"
                              : "selected_by_team",
                        })
                      }
                      className="text-left p-4 rounded-xl border space-y-2 transition-all duration-150 cursor-pointer"
                      style={{
                        backgroundColor: isSelected ? "var(--color-surface-subtle)" : "var(--color-surface-raised)",
                        borderColor: isSelected ? "var(--color-accent)" : "var(--color-border)",
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-xs" style={{ color: "var(--color-ink)" }}>
                          {opt.label}
                        </span>
                        {isSelected && <Check className="w-4 h-4" style={{ color: "var(--color-accent)" }} />}
                      </div>
                      <p className="text-xs" style={{ color: "var(--color-ink-secondary)" }}>
                        {opt.description}
                      </p>
                      <div className="text-[11px] space-y-0.5" style={{ color: "var(--color-ink-muted)" }}>
                        <div><strong>Pros:</strong> {opt.advantages}</div>
                        <div><strong>Cons:</strong> {opt.disadvantages}</div>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <span>Complexity: <strong>{opt.complexity}</strong></span>
                          <span>· Timeline: <strong>{opt.timeline_impact}</strong></span>
                          <span>· Cost: <strong>{opt.cost_impact}</strong></span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {addingOptionFor === card.id && (
                <div className="p-3 rounded-lg border flex flex-wrap gap-2 items-center" style={{ borderColor: "var(--color-border)", backgroundColor: "var(--color-surface-raised)" }}>
                  <input
                    type="text"
                    placeholder="Option name..."
                    value={optLabel}
                    onChange={(e) => setOptLabel(e.target.value)}
                    className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded border text-xs"
                    style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
                  />
                  <input
                    type="text"
                    placeholder="Timeline impact"
                    value={optTimeline}
                    onChange={(e) => setOptTimeline(e.target.value)}
                    className="w-32 px-2.5 py-1.5 rounded border text-xs"
                    style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
                  />
                  <input
                    type="text"
                    placeholder="Cost impact"
                    value={optCost}
                    onChange={(e) => setOptCost(e.target.value)}
                    className="w-32 px-2.5 py-1.5 rounded border text-xs"
                    style={{ backgroundColor: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
                  />
                  <button
                    type="button"
                    onClick={() => handleAddCustomOption(card)}
                    className="px-3 py-1.5 rounded text-xs font-medium text-white cursor-pointer"
                    style={{ backgroundColor: "var(--color-accent)" }}
                  >
                    Add
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: "var(--color-border)" }}>
                <button
                  type="button"
                  onClick={() => setAddingOptionFor(addingOptionFor === card.id ? null : card.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
                  style={{ color: "var(--color-accent)" }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Custom Option
                </button>

                <div className="flex items-center gap-2">
                  {card.approval_status !== "awaiting_client_approval" && card.approval_status !== "approved_by_client" && (
                    <button
                      type="button"
                      onClick={() => onUpdateDecision(card.id, { approval_status: "awaiting_client_approval" })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
                      style={{ borderColor: "var(--color-border)", color: "var(--color-ink)" }}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      Mark Awaiting Client
                    </button>
                  )}
                  {card.approval_status !== "approved_by_client" && (
                    <button
                      type="button"
                      disabled={!card.selected_option_id}
                      onClick={() => onUpdateDecision(card.id, { approval_status: "approved_by_client" })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer disabled:opacity-40"
                      style={{ backgroundColor: "var(--color-confirmed-ink)" }}
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      Record Client Approval
                    </button>
                  )}
                  {card.approval_status === "approved_by_client" && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: "var(--color-confirmed-ink)" }}>
                      <CheckCircle2 className="w-4 h-4" />
                      Approved {card.approved_at ? new Date(card.approved_at).toLocaleDateString() : ""}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
