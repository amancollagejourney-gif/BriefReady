"""Flask Blueprint for persistent Projects, Living Brief Versions, Risk Register, and Decision Cards."""

from __future__ import annotations

from typing import Any

from flask import Blueprint, jsonify, request

from backend import db
from backend.auth_routes import get_optional_user_id
from backend.config import MAX_REQUEST_CHARS
from backend.risk_engine import (
    analyze_scope_risk,
    build_initial_decisions,
    recompute_project_risk_score,
)

projects_bp = Blueprint("projects", __name__, url_prefix="/api")

_VALID_IMPACTS = {"Low", "Medium", "High", "Critical"}
_VALID_PROBABILITIES = {"Low", "Medium", "High"}
_VALID_RISK_STATUSES = {"Open", "Mitigated", "Resolved"}
_VALID_APPROVAL_STATUSES = {
    "suggested_by_ai",
    "selected_by_team",
    "awaiting_client_approval",
    "approved_by_client",
}
_VALID_PROJECT_STATUSES = {"ready_to_plan", "needs_clarification", "high_risk", "not_ready"}


def _require_owned_project(project_id: str) -> dict[str, Any] | None:
    return db.get_project(project_id, user_id=get_optional_user_id())


def _sync_project_risk_score(project_id: str) -> dict[str, Any] | None:
    project = _require_owned_project(project_id)
    if not project:
        return None
    analysis = project.get("latest_analysis") or {}
    risks = db.list_risks(project_id)
    risk_info = recompute_project_risk_score(project.get("original_request", ""), analysis, risks)
    new_score = risk_info["scope_risk_score"]
    new_status = db.compute_project_status(int(project["readiness_score"]), new_score)
    db.update_project_meta(project_id, {"scope_risk_score": new_score, "status": new_status})
    return risk_info


@projects_bp.get("/projects")
def handle_list_projects():
    uid = get_optional_user_id()
    projects = db.list_projects(user_id=uid)
    return jsonify({"projects": projects}), 200


@projects_bp.post("/projects")
def handle_create_project():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "INVALID_JSON", "message": "Request body must be JSON."}), 400

    name = str(payload.get("name") or "Untitled Project").strip()[:200]
    client_name = str(payload.get("client_name") or "Client").strip()[:150]
    original_request = str(payload.get("original_request") or "")
    if len(original_request) > MAX_REQUEST_CHARS:
        return jsonify({"error": "INPUT_TOO_LONG", "message": f"Original request exceeds {MAX_REQUEST_CHARS} characters."}), 400

    analysis = payload.get("analysis")
    if not isinstance(analysis, dict):
        return jsonify({"error": "VALIDATION_ERROR", "message": "Missing 'analysis' object."}), 400

    risk_info = analyze_scope_risk(original_request, analysis)
    decisions = build_initial_decisions(analysis)

    project = db.create_project(
        name=name,
        client_name=client_name,
        original_request=original_request,
        analysis=analysis,
        scope_risk_score=risk_info["scope_risk_score"],
        risks=risk_info["register_entries"],
        decisions=decisions,
        user_id=get_optional_user_id(),
    )
    return jsonify({"project": project, "risk_analysis": risk_info}), 201


@projects_bp.get("/projects/<project_id>")
def handle_get_project(project_id: str):
    project = db.get_project(project_id, user_id=get_optional_user_id())
    if not project:
        return jsonify({"error": "NOT_FOUND", "message": "Project not found."}), 404
    analysis = project.get("latest_analysis") or {}
    risks = db.list_risks(project_id)
    risk_info = recompute_project_risk_score(project.get("original_request", ""), analysis, risks)
    return jsonify(
        {
            "project": project,
            "versions": db.list_versions(project_id),
            "risks": risks,
            "decisions": db.list_decisions(project_id),
            "risk_analysis": risk_info,
        }
    ), 200


@projects_bp.patch("/projects/<project_id>")
def handle_update_project(project_id: str):
    if not _require_owned_project(project_id):
        return jsonify({"error": "NOT_FOUND", "message": "Project not found."}), 404
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "INVALID_JSON", "message": "Request body must be JSON."}), 400

    sanitized: dict[str, Any] = {}
    if "name" in payload:
        name = str(payload["name"]).strip()[:200]
        if not name:
            return jsonify({"error": "VALIDATION_ERROR", "message": "Project name cannot be empty."}), 400
        sanitized["name"] = name
    if "client_name" in payload:
        sanitized["client_name"] = str(payload["client_name"]).strip()[:150] or "Client"
    if "status" in payload:
        if payload["status"] not in _VALID_PROJECT_STATUSES:
            return jsonify({"error": "VALIDATION_ERROR", "message": "Invalid project status."}), 400
        sanitized["status"] = payload["status"]
    if "readiness_score" in payload:
        try:
            sanitized["readiness_score"] = max(0, min(100, int(payload["readiness_score"])))
        except (TypeError, ValueError):
            return jsonify({"error": "VALIDATION_ERROR", "message": "readiness_score must be an integer."}), 400
    if "scope_risk_score" in payload:
        try:
            sanitized["scope_risk_score"] = max(0, min(100, int(payload["scope_risk_score"])))
        except (TypeError, ValueError):
            return jsonify({"error": "VALIDATION_ERROR", "message": "scope_risk_score must be an integer."}), 400

    updated = db.update_project_meta(project_id, sanitized)
    if not updated:
        return jsonify({"error": "NOT_FOUND", "message": "Project not found."}), 404
    return jsonify({"project": updated}), 200


@projects_bp.delete("/projects/<project_id>")
def handle_delete_project(project_id: str):
    deleted = db.delete_project(project_id, user_id=get_optional_user_id())
    if not deleted:
        return jsonify({"error": "NOT_FOUND", "message": "Project not found."}), 404
    return jsonify({"deleted": True}), 200


@projects_bp.get("/projects/<project_id>/versions")
def handle_list_versions(project_id: str):
    if not _require_owned_project(project_id):
        return jsonify({"error": "NOT_FOUND", "message": "Project not found."}), 404
    return jsonify({"versions": db.list_versions(project_id)}), 200


@projects_bp.post("/projects/<project_id>/versions")
def handle_add_version(project_id: str):
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict) or not isinstance(payload.get("analysis"), dict):
        return jsonify({"error": "VALIDATION_ERROR", "message": "Missing 'analysis' object."}), 400

    project = _require_owned_project(project_id)
    if not project:
        return jsonify({"error": "NOT_FOUND", "message": "Project not found."}), 404

    analysis = payload["analysis"]
    risks = db.list_risks(project_id)
    risk_info = recompute_project_risk_score(project.get("original_request", ""), analysis, risks)
    version = db.add_version(
        project_id=project_id,
        source=str(payload.get("source") or "manual_edit")[:60],
        summary=str(payload.get("summary") or "Updated project brief")[:300],
        analysis=analysis,
        changes=payload.get("changes") if isinstance(payload.get("changes"), list) else [],
        scope_risk_score=risk_info["scope_risk_score"],
    )
    return jsonify({"version": version, "project": db.get_project(project_id)}), 201


@projects_bp.post("/projects/<project_id>/versions/<int:version_number>/restore")
def handle_restore_version(project_id: str, version_number: int):
    if not _require_owned_project(project_id):
        return jsonify({"error": "NOT_FOUND", "message": "Project not found."}), 404
    version = db.restore_version(project_id, version_number)
    if not version:
        return jsonify({"error": "NOT_FOUND", "message": "Project or version not found."}), 404
    return jsonify({"version": version, "project": _require_owned_project(project_id)}), 200


@projects_bp.get("/projects/<project_id>/risks")
def handle_list_risks(project_id: str):
    if not _require_owned_project(project_id):
        return jsonify({"error": "NOT_FOUND", "message": "Project not found."}), 404
    return jsonify({"risks": db.list_risks(project_id)}), 200


@projects_bp.post("/projects/<project_id>/risks")
def handle_add_risk(project_id: str):
    if not _require_owned_project(project_id):
        return jsonify({"error": "NOT_FOUND", "message": "Project not found."}), 404
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "INVALID_JSON", "message": "Request body must be JSON."}), 400

    risk_title = str(payload.get("risk") or "").strip()[:200]
    if not risk_title:
        return jsonify({"error": "VALIDATION_ERROR", "message": "Risk title is required."}), 400

    existing = db.list_risks(project_id)
    if any(r["risk"].strip().lower() == risk_title.lower() for r in existing):
        return jsonify({"error": "DUPLICATE_RISK", "message": "A risk with this title already exists."}), 409

    impact = str(payload.get("impact") or "Medium")
    probability = str(payload.get("probability") or "Medium")
    status = str(payload.get("status") or "Open")
    if impact not in _VALID_IMPACTS or probability not in _VALID_PROBABILITIES or status not in _VALID_RISK_STATUSES:
        return jsonify({"error": "VALIDATION_ERROR", "message": "Invalid impact, probability, or status value."}), 400

    risk = db.add_risk(
        project_id,
        {
            "risk": risk_title,
            "description": str(payload.get("description") or "")[:500],
            "impact": impact,
            "probability": probability,
            "mitigation": str(payload.get("mitigation") or "")[:500],
            "status": status,
            "source": "manual",
        },
    )
    risk_info = _sync_project_risk_score(project_id)
    return jsonify({"risk": risk, "risk_analysis": risk_info}), 201


@projects_bp.patch("/projects/<project_id>/risks/<risk_id>")
def handle_update_risk(project_id: str, risk_id: str):
    if not _require_owned_project(project_id):
        return jsonify({"error": "NOT_FOUND", "message": "Project not found."}), 404
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "INVALID_JSON", "message": "Request body must be JSON."}), 400

    sanitized: dict[str, Any] = {}
    if "risk" in payload:
        title = str(payload["risk"]).strip()[:200]
        if not title:
            return jsonify({"error": "VALIDATION_ERROR", "message": "Risk title cannot be empty."}), 400
        sanitized["risk"] = title
    if "description" in payload:
        sanitized["description"] = str(payload["description"])[:500]
    if "mitigation" in payload:
        sanitized["mitigation"] = str(payload["mitigation"])[:500]
    if "impact" in payload:
        if payload["impact"] not in _VALID_IMPACTS:
            return jsonify({"error": "VALIDATION_ERROR", "message": "Invalid impact value."}), 400
        sanitized["impact"] = payload["impact"]
    if "probability" in payload:
        if payload["probability"] not in _VALID_PROBABILITIES:
            return jsonify({"error": "VALIDATION_ERROR", "message": "Invalid probability value."}), 400
        sanitized["probability"] = payload["probability"]
    if "status" in payload:
        if payload["status"] not in _VALID_RISK_STATUSES:
            return jsonify({"error": "VALIDATION_ERROR", "message": "Invalid status value."}), 400
        sanitized["status"] = payload["status"]

    risk = db.update_risk(project_id, risk_id, sanitized)
    if not risk:
        return jsonify({"error": "NOT_FOUND", "message": "Risk not found."}), 404
    risk_info = _sync_project_risk_score(project_id)
    return jsonify({"risk": risk, "risk_analysis": risk_info}), 200


@projects_bp.delete("/projects/<project_id>/risks/<risk_id>")
def handle_delete_risk(project_id: str, risk_id: str):
    if not _require_owned_project(project_id):
        return jsonify({"error": "NOT_FOUND", "message": "Project not found."}), 404
    if not db.delete_risk(project_id, risk_id):
        return jsonify({"error": "NOT_FOUND", "message": "Risk not found."}), 404
    risk_info = _sync_project_risk_score(project_id)
    return jsonify({"deleted": True, "risk_analysis": risk_info}), 200


@projects_bp.get("/projects/<project_id>/decisions")
def handle_list_decisions(project_id: str):
    if not _require_owned_project(project_id):
        return jsonify({"error": "NOT_FOUND", "message": "Project not found."}), 404
    return jsonify({"decisions": db.list_decisions(project_id)}), 200


@projects_bp.post("/projects/<project_id>/decisions")
def handle_add_decision(project_id: str):
    if not _require_owned_project(project_id):
        return jsonify({"error": "NOT_FOUND", "message": "Project not found."}), 404
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "INVALID_JSON", "message": "Request body must be JSON."}), 400

    title = str(payload.get("title") or "").strip()[:200]
    if not title:
        return jsonify({"error": "VALIDATION_ERROR", "message": "Decision title is required."}), 400

    approval_status = str(payload.get("approval_status") or "suggested_by_ai")
    if approval_status not in _VALID_APPROVAL_STATUSES:
        return jsonify({"error": "VALIDATION_ERROR", "message": "Invalid approval_status."}), 400

    options = payload.get("options") if isinstance(payload.get("options"), list) else []
    decision = db.add_decision(
        project_id,
        {
            "title": title,
            "description": str(payload.get("description") or "")[:500],
            "options": options,
            "selected_option_id": payload.get("selected_option_id"),
            "approval_status": approval_status,
        },
    )
    return jsonify({"decision": decision}), 201


@projects_bp.patch("/projects/<project_id>/decisions/<decision_id>")
def handle_update_decision(project_id: str, decision_id: str):
    if not _require_owned_project(project_id):
        return jsonify({"error": "NOT_FOUND", "message": "Project not found."}), 404
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "INVALID_JSON", "message": "Request body must be JSON."}), 400

    existing = next((d for d in db.list_decisions(project_id) if d["id"] == decision_id), None)
    if not existing:
        return jsonify({"error": "NOT_FOUND", "message": "Decision not found."}), 404

    sanitized: dict[str, Any] = {}
    options = payload.get("options") if isinstance(payload.get("options"), list) else existing["options"]
    if "options" in payload:
        if not isinstance(payload["options"], list):
            return jsonify({"error": "VALIDATION_ERROR", "message": "options must be a list."}), 400
        sanitized["options"] = payload["options"]

    if "selected_option_id" in payload:
        sel_id = payload["selected_option_id"]
        if sel_id is not None and not any(o.get("id") == sel_id for o in options):
            return jsonify({"error": "VALIDATION_ERROR", "message": "selected_option_id does not match any option."}), 400
        sanitized["selected_option_id"] = sel_id

    if "approval_status" in payload:
        if payload["approval_status"] not in _VALID_APPROVAL_STATUSES:
            return jsonify({"error": "VALIDATION_ERROR", "message": "Invalid approval_status."}), 400
        if payload["approval_status"] == "approved_by_client":
            effective_sel = sanitized.get("selected_option_id", existing.get("selected_option_id"))
            if not effective_sel:
                return jsonify({"error": "VALIDATION_ERROR", "message": "Select an option before recording client approval."}), 400
        sanitized["approval_status"] = payload["approval_status"]

    decision = db.update_decision(project_id, decision_id, sanitized)
    if not decision:
        return jsonify({"error": "NOT_FOUND", "message": "Decision not found."}), 404

    # When client approves a decision, record a new Living Brief version in the audit trail.
    if (
        sanitized.get("approval_status") == "approved_by_client"
        and existing.get("approval_status") != "approved_by_client"
    ):
        project = db.get_project(project_id)
        if project and isinstance(project.get("latest_analysis"), dict):
            chosen = next((o for o in decision["options"] if o.get("id") == decision.get("selected_option_id")), None)
            chosen_label = chosen.get("label", "Selected option") if chosen else "Selected option"
            updated_analysis = dict(project["latest_analysis"])
            pending = [
                p for p in (updated_analysis.get("pending_decisions") or [])
                if str(p.get("decision", "")).strip().lower() != decision["title"].strip().lower()
            ]
            updated_analysis["pending_decisions"] = pending
            db.add_version(
                project_id=project_id,
                source="decision_approved",
                summary=f"Client approved '{decision['title']}': {chosen_label}",
                analysis=updated_analysis,
                changes=[
                    {
                        "type": "+",
                        "field": "decision",
                        "message": f"Approved '{decision['title']}' -> {chosen_label}",
                    }
                ],
                scope_risk_score=int(project["scope_risk_score"]),
            )

    return jsonify({"decision": decision}), 200


@projects_bp.get("/activity")
def handle_list_activity():
    try:
        limit = max(1, min(100, int(request.args.get("limit", "30"))))
    except ValueError:
        limit = 30
    return jsonify({"activity": db.list_activity(limit=limit, user_id=get_optional_user_id())}), 200
