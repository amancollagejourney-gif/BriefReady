"""Tests for persistent Projects, Living Brief Versions, Scope Risk Radar, and Decision Cards."""

from __future__ import annotations

import os
from pathlib import Path

import pytest

from backend.app import create_app
from backend.fallback_engine import run_fallback_analysis


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_briefready.db"
    monkeypatch.setenv("BRIEFREADY_DB_PATH", str(db_file))
    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as test_client:
        yield test_client


def test_project_lifecycle_versions_risks_decisions(client):
    sample_req = (
        "We need a modern, fast, user-friendly website for our bakery. "
        "It should let customers order cakes online and pay with Stripe. "
        "We need it launched ASAP with unlimited revisions."
    )
    analysis = run_fallback_analysis(sample_req).model_dump()

    # 1. Create project
    res = client.post(
        "/api/projects",
        json={
            "name": "Bakery Online Ordering",
            "client_name": "Sweet Crust Bakery",
            "original_request": sample_req,
            "analysis": analysis,
        },
    )
    assert res.status_code == 201
    data = res.get_json()
    project = data["project"]
    project_id = project["id"]
    assert project["name"] == "Bakery Online Ordering"
    assert project["current_version"] == 1
    assert project["scope_risk_score"] > 30  # "modern", "fast", "user-friendly", "ASAP", "unlimited revisions"

    # 2. List projects
    list_res = client.get("/api/projects")
    assert list_res.status_code == 200
    assert len(list_res.get_json()["projects"]) == 1

    # 3. Get project details (versions, risks, decisions)
    detail_res = client.get(f"/api/projects/{project_id}")
    assert detail_res.status_code == 200
    detail = detail_res.get_json()
    assert len(detail["versions"]) == 1
    assert len(detail["risks"]) >= 1

    # 4. Add a new version (Living Brief)
    updated_analysis = dict(analysis)
    updated_analysis["readiness_score"] = 78
    ver_res = client.post(
        f"/api/projects/{project_id}/versions",
        json={
            "source": "client_reply",
            "summary": "Client confirmed budget and launch date",
            "analysis": updated_analysis,
            "changes": [
                {"type": "+", "field": "budget", "message": "Budget confirmed: ₹2,50,000"},
                {"type": "+", "field": "timeline", "message": "Timeline confirmed: Dec 20"},
            ],
        },
    )
    assert ver_res.status_code == 201
    assert ver_res.get_json()["version"]["version_number"] == 2
    assert ver_res.get_json()["project"]["current_version"] == 2

    # 5. Restore v1 (never overwrites v1 or v2, creates v3)
    restore_res = client.post(f"/api/projects/{project_id}/versions/1/restore")
    assert restore_res.status_code == 200
    assert restore_res.get_json()["version"]["version_number"] == 3

    # 6. Add & update a manual risk
    risk_res = client.post(
        f"/api/projects/{project_id}/risks",
        json={
            "risk": "Third-party POS sync",
            "description": "Client may ask for POS sync mid-project",
            "impact": "High",
            "probability": "Medium",
            "mitigation": "Explicitly exclude POS sync from Phase 1",
        },
    )
    assert risk_res.status_code == 201
    risk_id = risk_res.get_json()["risk"]["id"]

    patch_risk = client.patch(
        f"/api/projects/{project_id}/risks/{risk_id}",
        json={"status": "Resolved"},
    )
    assert patch_risk.status_code == 200
    assert patch_risk.get_json()["risk"]["status"] == "Resolved"

    # 7. Add & approve a decision card
    dec_res = client.post(
        f"/api/projects/{project_id}/decisions",
        json={
            "title": "Website Platform",
            "description": "Choose e-commerce platform",
            "options": [
                {"id": "opt-1", "label": "Shopify", "complexity": "Low", "timeline_impact": "Baseline", "cost_impact": "$39/mo"},
                {"id": "opt-2", "label": "Custom React", "complexity": "High", "timeline_impact": "+2 weeks", "cost_impact": "+$2,000"},
            ],
        },
    )
    assert dec_res.status_code == 201
    dec_id = dec_res.get_json()["decision"]["id"]

    approve_dec = client.patch(
        f"/api/projects/{project_id}/decisions/{dec_id}",
        json={"selected_option_id": "opt-1", "approval_status": "approved_by_client"},
    )
    assert approve_dec.status_code == 200
    assert approve_dec.get_json()["decision"]["approval_status"] == "approved_by_client"
    assert approve_dec.get_json()["decision"]["approved_at"] is not None

    # 8. Activity log
    act_res = client.get("/api/activity")
    assert act_res.status_code == 200
    assert len(act_res.get_json()["activity"]) >= 4


def test_validation_risk_recalculation_and_decision_versioning(client):
    sample_req = (
        "We need a modern, fast website for our bakery with Stripe payments and unlimited revisions."
    )
    analysis = run_fallback_analysis(sample_req).model_dump()
    res = client.post(
        "/api/projects",
        json={
            "name": "Validation Test Project",
            "client_name": "Bakery Co",
            "original_request": sample_req,
            "analysis": analysis,
        },
    )
    assert res.status_code == 201
    project = res.get_json()["project"]
    pid = project["id"]
    initial_risk_score = project["scope_risk_score"]

    # Invalid risk impact rejected (400)
    bad_risk = client.post(
        f"/api/projects/{pid}/risks",
        json={"risk": "Bad Risk", "impact": "Extreme"},
    )
    assert bad_risk.status_code == 400

    # Add valid manual risk -> increases scope_risk_score
    good_risk = client.post(
        f"/api/projects/{pid}/risks",
        json={"risk": "Custom ERP Sync", "impact": "Critical", "probability": "High"},
    )
    assert good_risk.status_code == 201
    assert good_risk.get_json()["risk_analysis"]["scope_risk_score"] >= initial_risk_score

    # Duplicate risk rejected (409)
    dup_risk = client.post(
        f"/api/projects/{pid}/risks",
        json={"risk": "Custom ERP Sync", "impact": "Medium"},
    )
    assert dup_risk.status_code == 409

    # Decision approval without selected option rejected (400)
    dec_res = client.post(
        f"/api/projects/{pid}/decisions",
        json={
            "title": "Hosting",
            "options": [{"id": "opt-a", "label": "Vercel"}],
        },
    )
    assert dec_res.status_code == 201
    did = dec_res.get_json()["decision"]["id"]

    bad_approve = client.patch(
        f"/api/projects/{pid}/decisions/{did}",
        json={"approval_status": "approved_by_client"},
    )
    assert bad_approve.status_code == 400

    # Valid approval creates a new Living Brief version (v2)
    ok_approve = client.patch(
        f"/api/projects/{pid}/decisions/{did}",
        json={"selected_option_id": "opt-a", "approval_status": "approved_by_client"},
    )
    assert ok_approve.status_code == 200
    versions = client.get(f"/api/projects/{pid}/versions").get_json()["versions"]
    assert len(versions) == 2
    assert versions[0]["source"] == "decision_approved"


def test_auth_and_multi_tenant_isolation(client):
    # Register User A
    reg_a = client.post(
        "/api/auth/register",
        json={"email": "alice@agency.com", "name": "Alice", "password": "password123"},
    )
    assert reg_a.status_code == 201
    token_a = reg_a.get_json()["token"]

    # Register User B
    reg_b = client.post(
        "/api/auth/register",
        json={"email": "bob@agency.com", "name": "Bob", "password": "password123"},
    )
    assert reg_b.status_code == 201
    token_b = reg_b.get_json()["token"]

    # User A creates a project
    sample_req = "We need a modern bakery website with Stripe checkout."
    analysis = run_fallback_analysis(sample_req).model_dump()
    proj_a = client.post(
        "/api/projects",
        headers={"Authorization": f"Bearer {token_a}"},
        json={
            "name": "Alice Bakery",
            "client_name": "Alice Client",
            "original_request": sample_req,
            "analysis": analysis,
        },
    )
    assert proj_a.status_code == 201
    pid = proj_a.get_json()["project"]["id"]

    # User B cannot see or access User A's project
    list_b = client.get("/api/projects", headers={"Authorization": f"Bearer {token_b}"})
    assert list_b.status_code == 200
    assert len(list_b.get_json()["projects"]) == 0

    get_b = client.get(f"/api/projects/{pid}", headers={"Authorization": f"Bearer {token_b}"})
    assert get_b.status_code == 404

    # User A can see it
    list_a = client.get("/api/projects", headers={"Authorization": f"Bearer {token_a}"})
    assert len(list_a.get_json()["projects"]) == 1


def test_google_auth_and_subresource_idor_protection(client, monkeypatch):
    # Without GOOGLE_CLIENT_ID, config reports disabled and /google returns 503
    monkeypatch.delenv("GOOGLE_CLIENT_ID", raising=False)
    cfg = client.get("/api/auth/config")
    assert cfg.status_code == 200
    assert cfg.get_json()["google_enabled"] is False

    # With GOOGLE_CLIENT_ID + mocked verify_oauth2_token, Google login creates user & returns token
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "test-google-client-id.apps.googleusercontent.com")
    monkeypatch.setattr(
        "backend.auth_routes.google_id_token.verify_oauth2_token",
        lambda token, req, aud: {"email": "googleuser@example.com", "email_verified": True, "name": "Google User"},
    )
    g_res = client.post("/api/auth/google", json={"credential": "fake-id-token"})
    assert g_res.status_code == 200
    g_token = g_res.get_json()["token"]
    assert g_res.get_json()["user"]["email"] == "googleuser@example.com"

    # Google user creates a project
    sample_req = "Build a modern booking portal."
    analysis = run_fallback_analysis(sample_req).model_dump()
    p_res = client.post(
        "/api/projects",
        headers={"Authorization": f"Bearer {g_token}"},
        json={"name": "Google User Project", "client_name": "Acme", "original_request": sample_req, "analysis": analysis},
    )
    pid = p_res.get_json()["project"]["id"]

    # Another user cannot access sub-resources (versions / risks / decisions)
    other = client.post("/api/auth/register", json={"email": "other@example.com", "name": "Other", "password": "password123"})
    other_token = other.get_json()["token"]
    assert client.get(f"/api/projects/{pid}/versions", headers={"Authorization": f"Bearer {other_token}"}).status_code == 404
    assert client.get(f"/api/projects/{pid}/risks", headers={"Authorization": f"Bearer {other_token}"}).status_code == 404
    assert client.post(f"/api/projects/{pid}/risks", headers={"Authorization": f"Bearer {other_token}"}, json={"risk": "Injected"}).status_code == 404
