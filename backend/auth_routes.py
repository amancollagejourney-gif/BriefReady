"""Lightweight workspace authentication routes using signed tokens and Werkzeug password hashing."""

from __future__ import annotations

import os
import secrets

from flask import Blueprint, jsonify, request
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from werkzeug.security import check_password_hash, generate_password_hash

from backend import db

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

_SECRET_KEY = os.getenv("FLASK_SECRET_KEY") or secrets.token_hex(32)
_TOKEN_MAX_AGE = 60 * 60 * 24 * 7  # 7 days


def _get_google_client_id() -> str:
    return os.getenv("GOOGLE_CLIENT_ID", "").strip()


def _get_serializer() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(_SECRET_KEY, salt="briefready-auth")


def create_auth_token(user_id: str) -> str:
    return _get_serializer().dumps({"uid": user_id})


def verify_auth_token(token: str) -> str | None:
    try:
        data = _get_serializer().loads(token, max_age=_TOKEN_MAX_AGE)
        uid = data.get("uid") if isinstance(data, dict) else None
        return str(uid) if uid else None
    except (BadSignature, SignatureExpired):
        return None


def get_optional_user_id() -> str | None:
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()
        if token:
            return verify_auth_token(token)
    return None


@auth_bp.post("/register")
def register():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "INVALID_JSON", "message": "Request body must be JSON."}), 400

    email = str(payload.get("email") or "").strip().lower()
    name = str(payload.get("name") or "").strip()[:100]
    password = str(payload.get("password") or "")

    if "@" not in email or len(email) < 5:
        return jsonify({"error": "VALIDATION_ERROR", "message": "Valid email is required."}), 400
    if len(password) < 6:
        return jsonify({"error": "VALIDATION_ERROR", "message": "Password must be at least 6 characters."}), 400
    if db.get_user_by_email(email):
        return jsonify({"error": "EMAIL_EXISTS", "message": "An account with this email already exists."}), 409

    user = db.create_user(email=email, name=name or email.split("@")[0], password_hash=generate_password_hash(password))
    token = create_auth_token(user["id"])
    return jsonify({"user": user, "token": token}), 201


@auth_bp.post("/login")
def login():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "INVALID_JSON", "message": "Request body must be JSON."}), 400

    email = str(payload.get("email") or "").strip().lower()
    password = str(payload.get("password") or "")
    user_row = db.get_user_by_email(email)
    if not user_row or not check_password_hash(user_row["password_hash"], password):
        return jsonify({"error": "INVALID_CREDENTIALS", "message": "Invalid email or password."}), 401

    user = {
        "id": user_row["id"],
        "email": user_row["email"],
        "name": user_row["name"],
        "created_at": user_row["created_at"],
    }
    token = create_auth_token(user["id"])
    return jsonify({"user": user, "token": token}), 200


@auth_bp.get("/me")
def me():
    uid = get_optional_user_id()
    if not uid:
        return jsonify({"error": "UNAUTHORIZED", "message": "Not authenticated."}), 401
    user = db.get_user_by_id(uid)
    if not user:
        return jsonify({"error": "UNAUTHORIZED", "message": "User not found."}), 401
    return jsonify({"user": user}), 200


@auth_bp.get("/config")
def auth_config():
    client_id = _get_google_client_id()
    return jsonify({"google_enabled": bool(client_id), "google_client_id": client_id}), 200


@auth_bp.post("/google")
def google_login():
    client_id = _get_google_client_id()
    if not client_id:
        return jsonify(
            {"error": "GOOGLE_AUTH_UNCONFIGURED", "message": "Google Sign-In is not configured on the server."}
        ), 503

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict) or not payload.get("credential"):
        return jsonify({"error": "VALIDATION_ERROR", "message": "Missing Google credential token."}), 400

    try:
        id_info = google_id_token.verify_oauth2_token(
            str(payload["credential"]),
            google_requests.Request(),
            client_id,
        )
    except Exception:
        return jsonify({"error": "INVALID_GOOGLE_TOKEN", "message": "Invalid or expired Google credential."}), 401

    if not id_info.get("email_verified") or not id_info.get("email"):
        return jsonify({"error": "UNVERIFIED_EMAIL", "message": "Google account email is not verified."}), 401

    email = str(id_info["email"]).strip().lower()
    name = str(id_info.get("name") or email.split("@")[0]).strip()[:100]

    existing = db.get_user_by_email(email)
    if existing:
        user = {
            "id": existing["id"],
            "email": existing["email"],
            "name": existing["name"],
            "created_at": existing["created_at"],
        }
    else:
        # Random unusable password hash for OAuth-created accounts
        user = db.create_user(email=email, name=name, password_hash=generate_password_hash(secrets.token_hex(32)))

    token = create_auth_token(user["id"])
    return jsonify({"user": user, "token": token}), 200
