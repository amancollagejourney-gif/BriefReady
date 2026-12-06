"""Transparent, explainable Scope-Creep & Risk Radar engine for BriefReady."""

from __future__ import annotations

import re
import uuid
from typing import Any

HIGH_RISK_PHRASES: list[dict[str, Any]] = [
    {
        "phrase": "unlimited revisions",
        "weight": 22,
        "impact": "Critical",
        "probability": "High",
        "why_risky": "Removes all boundaries on design and development iterations.",
        "potential_impact": "Unbounded unpaid work, delayed launch, and margin erosion.",
        "recommended_clarification": "Cap revisions to 2–3 structured rounds per milestone.",
    },
    {
        "phrase": "everything required",
        "weight": 18,
        "impact": "High",
        "probability": "High",
        "why_risky": "Open-ended catch-all that implies unstated features are included.",
        "potential_impact": "Disputes over whether unmentioned features are in scope.",
        "recommended_clarification": "Replace with an explicit, itemized deliverables list.",
    },
    {
        "phrase": "additional features later",
        "weight": 16,
        "impact": "High",
        "probability": "High",
        "why_risky": "Signals future scope additions without a change-order process.",
        "potential_impact": "Mid-project architecture rewrites and timeline slippage.",
        "recommended_clarification": "Define Phase 1 MVP scope now and move future items to Phase 2.",
    },
    {
        "phrase": "as needed",
        "weight": 14,
        "impact": "Medium",
        "probability": "High",
        "why_risky": "Leaves frequency, volume, and effort completely undefined.",
        "potential_impact": "Unexpected ongoing support or ad-hoc feature requests.",
        "recommended_clarification": "Specify exact quantities, hours, or trigger conditions.",
    },
    {
        "phrase": "flexible",
        "weight": 12,
        "impact": "Medium",
        "probability": "Medium",
        "why_risky": "Often hides undecided requirements or shifting priorities.",
        "potential_impact": "Frequent mid-sprint pivots and rework.",
        "recommended_clarification": "Lock core requirements before development and define a change-request flow.",
    },
    {
        "phrase": "asap",
        "weight": 14,
        "impact": "High",
        "probability": "High",
        "why_risky": "Creates urgency without an agreed calendar date or milestone.",
        "potential_impact": "Unrealistic expectations and rushed QA.",
        "recommended_clarification": "Confirm a specific target launch date and key review milestones.",
    },
    {
        "phrase": "quickly",
        "weight": 10,
        "impact": "Medium",
        "probability": "Medium",
        "why_risky": "Subjective timeline expectation that varies wildly between client and team.",
        "potential_impact": "Perceived delays even when progressing normally.",
        "recommended_clarification": "Agree on a concrete week-by-week schedule.",
    },
    {
        "phrase": "similar websites",
        "weight": 12,
        "impact": "Medium",
        "probability": "Medium",
        "why_risky": "Assumes parity with reference sites without listing which features apply.",
        "potential_impact": "Client expects complex competitor features not budgeted for.",
        "recommended_clarification": "List the exact 3–5 features inspired by reference sites.",
    },
    {
        "phrase": "modern",
        "weight": 8,
        "impact": "Low",
        "probability": "Medium",
        "why_risky": "Subjective aesthetic term with no measurable acceptance criteria.",
        "potential_impact": "Multiple design rejections during review.",
        "recommended_clarification": "Share 2–3 visual moodboards or brand guidelines for sign-off.",
    },
    {
        "phrase": "fast",
        "weight": 8,
        "impact": "Medium",
        "probability": "Medium",
        "why_risky": "Ambiguous whether it refers to delivery speed or page-load performance.",
        "potential_impact": "Misaligned expectations on launch date or performance targets.",
        "recommended_clarification": "Clarify target launch date and measurable performance metrics (e.g. LCP < 2.5s).",
    },
    {
        "phrase": "user-friendly",
        "weight": 7,
        "impact": "Low",
        "probability": "Medium",
        "why_risky": "Subjective usability claim without defined user flows or accessibility level.",
        "potential_impact": "Late-stage UX overhaul requests.",
        "recommended_clarification": "Define key user journeys and accessibility standard (e.g. WCAG AA).",
    },
    {
        "phrase": "easy to use",
        "weight": 7,
        "impact": "Low",
        "probability": "Medium",
        "why_risky": "Subjective usability expectation without concrete UX criteria.",
        "potential_impact": "Disagreements during UAT.",
        "recommended_clarification": "Confirm target user personas and core task flows.",
    },
]


def get_risk_level(score: int) -> str:
    if score <= 30:
        return "Low Risk"
    if score <= 60:
        return "Medium Risk"
    if score <= 80:
        return "High Risk"
    return "Critical Risk"


def analyze_scope_risk(
    original_request: str,
    analysis: dict[str, Any],
) -> dict[str, Any]:
    """Compute an explainable Scope Risk Score (0-100), matched phrases, and initial Risk Register."""
    text_lower = (original_request or "").lower()
    matched_phrases: list[dict[str, Any]] = []
    register_entries: list[dict[str, Any]] = []
    score = 0

    for item in HIGH_RISK_PHRASES:
        pattern = r"\b" + re.escape(item["phrase"]) + r"\b"
        if re.search(pattern, text_lower):
            score += item["weight"]
            matched_phrases.append(
                {
                    "phrase": item["phrase"],
                    "weight": item["weight"],
                    "why_risky": item["why_risky"],
                    "potential_impact": item["potential_impact"],
                    "recommended_clarification": item["recommended_clarification"],
                }
            )
            register_entries.append(
                {
                    "risk": f"Ambiguous phrase: \"{item['phrase']}\"",
                    "description": item["why_risky"],
                    "impact": item["impact"],
                    "probability": item["probability"],
                    "mitigation": item["recommended_clarification"],
                    "status": "Open",
                    "source": "auto",
                }
            )

    missing_items = analysis.get("missing_information") or []
    critical_missing = [m for m in missing_items if str(m.get("priority", "")).lower() == "critical"]
    if critical_missing:
        missing_weight = min(25, len(critical_missing) * 6)
        score += missing_weight
        register_entries.append(
            {
                "risk": f"{len(critical_missing)} critical requirement gap(s) unresolved",
                "description": "Missing critical project parameters (such as budget, timeline, or core scope) increase change-order likelihood.",
                "impact": "High",
                "probability": "High",
                "mitigation": "Resolve all Critical clarification questions before signing off.",
                "status": "Open",
                "source": "auto",
            }
        )

    unclear_items = analysis.get("unclear_statements") or []
    if len(unclear_items) >= 3:
        score += min(15, len(unclear_items) * 3)

    clamped_score = max(0, min(100, score))
    return {
        "scope_risk_score": clamped_score,
        "risk_level": get_risk_level(clamped_score),
        "matched_phrases": matched_phrases,
        "register_entries": register_entries,
    }


_IMPACT_WEIGHTS = {"Low": 4, "Medium": 8, "High": 14, "Critical": 20}
_PROBABILITY_MULTIPLIER = {"Low": 0.6, "Medium": 1.0, "High": 1.3}


def recompute_project_risk_score(
    original_request: str,
    analysis: dict[str, Any],
    risks: list[dict[str, Any]],
) -> dict[str, Any]:
    """Recompute Scope Risk Score accounting for resolved vs. open Risk Register items."""
    base = analyze_scope_risk(original_request, analysis)
    if not risks:
        return base

    # Adjust score based on open vs resolved register items:
    # Each resolved auto-risk reduces score; open manual risks add weighted risk.
    score = base["scope_risk_score"]
    for r in risks:
        status = str(r.get("status", "Open"))
        source = str(r.get("source", "auto"))
        impact_w = _IMPACT_WEIGHTS.get(str(r.get("impact", "Medium")), 8)
        prob_m = _PROBABILITY_MULTIPLIER.get(str(r.get("probability", "Medium")), 1.0)
        delta = round(impact_w * prob_m)
        if source == "manual" and status != "Resolved":
            score += delta
        elif source == "auto" and status == "Resolved":
            score -= delta

    clamped = max(0, min(100, score))
    base["scope_risk_score"] = clamped
    base["risk_level"] = get_risk_level(clamped)
    return base


def build_initial_decisions(analysis: dict[str, Any]) -> list[dict[str, Any]]:
    """Convert pending_decisions from analysis into interactive Decision Cards."""
    pending = analysis.get("pending_decisions") or []
    cards: list[dict[str, Any]] = []

    for idx, item in enumerate(pending[:6]):
        title = item.get("decision") or item.get("topic") or f"Decision {idx + 1}"
        why = item.get("why_needed") or item.get("impact") or "Requires client sign-off before implementation."
        cards.append(
            {
                "title": title,
                "description": why,
                "approval_status": "suggested_by_ai",
                "selected_option_id": None,
                "options": [
                    {
                        "id": str(uuid.uuid4()),
                        "label": "Standard / Recommended Approach",
                        "description": "Balanced scope using proven off-the-shelf patterns.",
                        "advantages": "Faster delivery, predictable cost, lower maintenance.",
                        "disadvantages": "Less custom flexibility.",
                        "complexity": "Medium",
                        "timeline_impact": "Baseline",
                        "cost_impact": "Included in base estimate",
                    },
                    {
                        "id": str(uuid.uuid4()),
                        "label": "Custom / Tailored Implementation",
                        "description": "Bespoke build tailored to exact brand and workflow needs.",
                        "advantages": "Full control, unique UX, tailored integrations.",
                        "disadvantages": "Higher upfront cost and longer QA cycle.",
                        "complexity": "High",
                        "timeline_impact": "+1 to 2 weeks",
                        "cost_impact": "+25% to 40%",
                    },
                ],
            }
        )
    return cards
