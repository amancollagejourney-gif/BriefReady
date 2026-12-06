"""SQLite persistence layer for BriefReady projects, versions, risks, decisions, and activity."""

from __future__ import annotations

import json
import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

_DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "data" / "briefready.db"


def get_db_path() -> Path:
    env_path = os.getenv("BRIEFREADY_DB_PATH")
    if env_path:
        return Path(env_path)
    return _DEFAULT_DB_PATH


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def get_connection(db_path: Path | None = None) -> Iterator[sqlite3.Connection]:
    path = db_path or get_db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: Path | None = None) -> None:
    """Create database tables if they do not exist and apply safe column migrations."""
    with get_connection(db_path) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY,
                user_id TEXT,
                name TEXT NOT NULL,
                client_name TEXT NOT NULL DEFAULT 'Client',
                status TEXT NOT NULL DEFAULT 'needs_clarification',
                readiness_score INTEGER NOT NULL DEFAULT 0,
                scope_risk_score INTEGER NOT NULL DEFAULT 0,
                original_request TEXT NOT NULL DEFAULT '',
                current_version INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS brief_versions (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                version_number INTEGER NOT NULL,
                source TEXT NOT NULL,
                summary TEXT NOT NULL,
                analysis_json TEXT NOT NULL,
                changes_json TEXT NOT NULL DEFAULT '[]',
                created_at TEXT NOT NULL,
                UNIQUE(project_id, version_number)
            );

            CREATE TABLE IF NOT EXISTS risk_register (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                risk TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                impact TEXT NOT NULL DEFAULT 'Medium',
                probability TEXT NOT NULL DEFAULT 'Medium',
                mitigation TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'Open',
                source TEXT NOT NULL DEFAULT 'auto',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS decision_cards (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                options_json TEXT NOT NULL DEFAULT '[]',
                selected_option_id TEXT,
                approval_status TEXT NOT NULL DEFAULT 'suggested_by_ai',
                approved_at TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS activity_log (
                id TEXT PRIMARY KEY,
                user_id TEXT,
                project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
                action TEXT NOT NULL,
                details TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );
            """
        )
        # Safe additive migrations for existing SQLite databases
        proj_cols = {r["name"] for r in conn.execute("PRAGMA table_info(projects)").fetchall()}
        if "user_id" not in proj_cols:
            conn.execute("ALTER TABLE projects ADD COLUMN user_id TEXT")
        act_cols = {r["name"] for r in conn.execute("PRAGMA table_info(activity_log)").fetchall()}
        if "user_id" not in act_cols:
            conn.execute("ALTER TABLE activity_log ADD COLUMN user_id TEXT")


def create_user(
    email: str,
    name: str,
    password_hash: str,
    db_path: Path | None = None,
) -> dict[str, Any]:
    user_id = str(uuid.uuid4())
    now = _now_iso()
    norm_email = email.strip().lower()
    with get_connection(db_path) as conn:
        conn.execute(
            "INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
            (user_id, norm_email, name.strip() or "User", password_hash, now),
        )
    return {"id": user_id, "email": norm_email, "name": name.strip() or "User", "created_at": now}


def get_user_by_email(email: str, db_path: Path | None = None) -> dict[str, Any] | None:
    with get_connection(db_path) as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email.strip().lower(),)).fetchone()
        return dict(row) if row else None


def get_user_by_id(user_id: str, db_path: Path | None = None) -> dict[str, Any] | None:
    with get_connection(db_path) as conn:
        row = conn.execute("SELECT id, email, name, created_at FROM users WHERE id = ?", (user_id,)).fetchone()
        return dict(row) if row else None


def log_activity(
    conn: sqlite3.Connection,
    project_id: str | None,
    action: str,
    details: str = "",
    user_id: str | None = None,
) -> dict[str, Any]:
    entry = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "project_id": project_id,
        "action": action,
        "details": details,
        "created_at": _now_iso(),
    }
    conn.execute(
        """
        INSERT INTO activity_log (id, user_id, project_id, action, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (entry["id"], entry["user_id"], entry["project_id"], entry["action"], entry["details"], entry["created_at"]),
    )
    return entry


def compute_project_status(readiness_score: int, scope_risk_score: int) -> str:
    if scope_risk_score >= 61:
        return "high_risk"
    if readiness_score >= 75:
        return "ready_to_plan"
    if readiness_score >= 40:
        return "needs_clarification"
    return "not_ready"


def create_project(
    name: str,
    client_name: str,
    original_request: str,
    analysis: dict[str, Any],
    scope_risk_score: int,
    risks: list[dict[str, Any]] | None = None,
    decisions: list[dict[str, Any]] | None = None,
    user_id: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    project_id = str(uuid.uuid4())
    now = _now_iso()
    readiness_score = int(analysis.get("readiness_score", 0))
    status = compute_project_status(readiness_score, scope_risk_score)

    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO projects (
                id, user_id, name, client_name, status, readiness_score,
                scope_risk_score, original_request, current_version, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
            """,
            (
                project_id,
                user_id,
                name.strip() or "Untitled Project",
                client_name.strip() or "Client",
                status,
                readiness_score,
                scope_risk_score,
                original_request,
                now,
                now,
            ),
        )

        version_id = str(uuid.uuid4())
        conn.execute(
            """
            INSERT INTO brief_versions (
                id, project_id, version_number, source, summary, analysis_json, changes_json, created_at
            ) VALUES (?, ?, 1, 'initial_analysis', 'Initial AI requirement analysis', ?, '[]', ?)
            """,
            (version_id, project_id, json.dumps(analysis, ensure_ascii=False), now),
        )

        for r in risks or []:
            conn.execute(
                """
                INSERT INTO risk_register (
                    id, project_id, risk, description, impact, probability, mitigation, status, source, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    project_id,
                    r.get("risk", "Scope Risk"),
                    r.get("description", ""),
                    r.get("impact", "Medium"),
                    r.get("probability", "Medium"),
                    r.get("mitigation", ""),
                    r.get("status", "Open"),
                    r.get("source", "auto"),
                    now,
                    now,
                ),
            )

        for d in decisions or []:
            conn.execute(
                """
                INSERT INTO decision_cards (
                    id, project_id, title, description, options_json, selected_option_id, approval_status, approved_at, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    project_id,
                    d.get("title", "Pending Decision"),
                    d.get("description", ""),
                    json.dumps(d.get("options", []), ensure_ascii=False),
                    d.get("selected_option_id"),
                    d.get("approval_status", "suggested_by_ai"),
                    None,
                    now,
                    now,
                ),
            )

        log_activity(conn, project_id, "project_created", f"Created project '{name}' (v1)", user_id=user_id)

    return get_project(project_id, user_id=user_id, db_path=db_path)  # type: ignore[return-value]


def list_projects(user_id: str | None = None, db_path: Path | None = None) -> list[dict[str, Any]]:
    with get_connection(db_path) as conn:
        if user_id:
            rows = conn.execute(
                "SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC",
                (user_id,),
            ).fetchall()
        else:
            rows = conn.execute("SELECT * FROM projects ORDER BY updated_at DESC").fetchall()
        return [dict(row) for row in rows]


def get_project(project_id: str, user_id: str | None = None, db_path: Path | None = None) -> dict[str, Any] | None:
    with get_connection(db_path) as conn:
        if user_id:
            row = conn.execute(
                "SELECT * FROM projects WHERE id = ? AND user_id = ?",
                (project_id, user_id),
            ).fetchone()
        else:
            row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not row:
            return None
        project = dict(row)

        v_row = conn.execute(
            """
            SELECT * FROM brief_versions
            WHERE project_id = ? AND version_number = ?
            """,
            (project_id, project["current_version"]),
        ).fetchone()
        if v_row:
            project["latest_analysis"] = json.loads(v_row["analysis_json"])
        else:
            project["latest_analysis"] = None

        return project


def update_project_meta(
    project_id: str,
    updates: dict[str, Any],
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    allowed = {"name", "client_name", "status", "readiness_score", "scope_risk_score"}
    fields = {k: v for k, v in updates.items() if k in allowed}
    if not fields:
        return get_project(project_id, db_path=db_path)

    fields["updated_at"] = _now_iso()
    set_clause = ", ".join(f"{k} = ?" for k in fields)
    values = list(fields.values()) + [project_id]

    with get_connection(db_path) as conn:
        conn.execute(f"UPDATE projects SET {set_clause} WHERE id = ?", values)
        log_activity(conn, project_id, "project_updated", "Updated project metadata")
    return get_project(project_id, db_path=db_path)


def delete_project(project_id: str, user_id: str | None = None, db_path: Path | None = None) -> bool:
    with get_connection(db_path) as conn:
        if user_id:
            cur = conn.execute("DELETE FROM projects WHERE id = ? AND user_id = ?", (project_id, user_id))
        else:
            cur = conn.execute("DELETE FROM projects WHERE id = ?", (project_id,))
        return cur.rowcount > 0


def list_versions(project_id: str, db_path: Path | None = None) -> list[dict[str, Any]]:
    with get_connection(db_path) as conn:
        rows = conn.execute(
            """
            SELECT id, project_id, version_number, source, summary, analysis_json, changes_json, created_at
            FROM brief_versions
            WHERE project_id = ?
            ORDER BY version_number DESC
            """,
            (project_id,),
        ).fetchall()
        result = []
        for row in rows:
            item = dict(row)
            item["analysis"] = json.loads(item.pop("analysis_json"))
            item["changes"] = json.loads(item.pop("changes_json"))
            result.append(item)
        return result


def add_version(
    project_id: str,
    source: str,
    summary: str,
    analysis: dict[str, Any],
    changes: list[dict[str, Any]] | None = None,
    scope_risk_score: int | None = None,
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    now = _now_iso()
    with get_connection(db_path) as conn:
        p_row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not p_row:
            return None
        next_ver = int(p_row["current_version"]) + 1
        readiness_score = int(analysis.get("readiness_score", p_row["readiness_score"]))
        risk_score = scope_risk_score if scope_risk_score is not None else int(p_row["scope_risk_score"])
        status = compute_project_status(readiness_score, risk_score)

        version_id = str(uuid.uuid4())
        conn.execute(
            """
            INSERT INTO brief_versions (
                id, project_id, version_number, source, summary, analysis_json, changes_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                version_id,
                project_id,
                next_ver,
                source,
                summary,
                json.dumps(analysis, ensure_ascii=False),
                json.dumps(changes or [], ensure_ascii=False),
                now,
            ),
        )
        conn.execute(
            """
            UPDATE projects
            SET current_version = ?, readiness_score = ?, scope_risk_score = ?, status = ?, updated_at = ?
            WHERE id = ?
            """,
            (next_ver, readiness_score, risk_score, status, now, project_id),
        )
        log_activity(conn, project_id, "version_created", f"Created v{next_ver}: {summary}")

        return {
            "id": version_id,
            "project_id": project_id,
            "version_number": next_ver,
            "source": source,
            "summary": summary,
            "analysis": analysis,
            "changes": changes or [],
            "created_at": now,
        }


def restore_version(
    project_id: str,
    version_number: int,
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT analysis_json FROM brief_versions WHERE project_id = ? AND version_number = ?",
            (project_id, version_number),
        ).fetchone()
        if not row:
            return None
        analysis = json.loads(row["analysis_json"])
    return add_version(
        project_id=project_id,
        source="restore",
        summary=f"Restored from v{version_number}",
        analysis=analysis,
        changes=[{"type": "~", "field": "version", "message": f"Restored brief state from v{version_number}"}],
        db_path=db_path,
    )


def list_risks(project_id: str, db_path: Path | None = None) -> list[dict[str, Any]]:
    with get_connection(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM risk_register WHERE project_id = ? ORDER BY created_at DESC",
            (project_id,),
        ).fetchall()
        return [dict(r) for r in rows]


def add_risk(
    project_id: str,
    data: dict[str, Any],
    db_path: Path | None = None,
) -> dict[str, Any]:
    now = _now_iso()
    risk_id = str(uuid.uuid4())
    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO risk_register (
                id, project_id, risk, description, impact, probability, mitigation, status, source, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                risk_id,
                project_id,
                data.get("risk", "New Risk"),
                data.get("description", ""),
                data.get("impact", "Medium"),
                data.get("probability", "Medium"),
                data.get("mitigation", ""),
                data.get("status", "Open"),
                data.get("source", "manual"),
                now,
                now,
            ),
        )
        log_activity(conn, project_id, "risk_added", f"Added risk: {data.get('risk', 'New Risk')}")
        row = conn.execute("SELECT * FROM risk_register WHERE id = ?", (risk_id,)).fetchone()
        return dict(row)  # type: ignore[arg-type]


def update_risk(
    project_id: str,
    risk_id: str,
    updates: dict[str, Any],
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    allowed = {"risk", "description", "impact", "probability", "mitigation", "status"}
    fields = {k: v for k, v in updates.items() if k in allowed}
    if not fields:
        return None
    fields["updated_at"] = _now_iso()
    set_clause = ", ".join(f"{k} = ?" for k in fields)
    values = list(fields.values()) + [risk_id, project_id]
    with get_connection(db_path) as conn:
        conn.execute(f"UPDATE risk_register SET {set_clause} WHERE id = ? AND project_id = ?", values)
        log_activity(conn, project_id, "risk_updated", f"Updated risk {risk_id}")
        row = conn.execute("SELECT * FROM risk_register WHERE id = ? AND project_id = ?", (risk_id, project_id)).fetchone()
        return dict(row) if row else None


def delete_risk(project_id: str, risk_id: str, db_path: Path | None = None) -> bool:
    with get_connection(db_path) as conn:
        cur = conn.execute("DELETE FROM risk_register WHERE id = ? AND project_id = ?", (risk_id, project_id))
        return cur.rowcount > 0


def list_decisions(project_id: str, db_path: Path | None = None) -> list[dict[str, Any]]:
    with get_connection(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM decision_cards WHERE project_id = ? ORDER BY created_at ASC",
            (project_id,),
        ).fetchall()
        result = []
        for row in rows:
            item = dict(row)
            item["options"] = json.loads(item.pop("options_json"))
            result.append(item)
        return result


def add_decision(
    project_id: str,
    data: dict[str, Any],
    db_path: Path | None = None,
) -> dict[str, Any]:
    now = _now_iso()
    dec_id = str(uuid.uuid4())
    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO decision_cards (
                id, project_id, title, description, options_json, selected_option_id, approval_status, approved_at, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                dec_id,
                project_id,
                data.get("title", "New Decision"),
                data.get("description", ""),
                json.dumps(data.get("options", []), ensure_ascii=False),
                data.get("selected_option_id"),
                data.get("approval_status", "suggested_by_ai"),
                None,
                now,
                now,
            ),
        )
        log_activity(conn, project_id, "decision_added", f"Added decision card: {data.get('title', 'New Decision')}")
        row = conn.execute("SELECT * FROM decision_cards WHERE id = ?", (dec_id,)).fetchone()
        item = dict(row)  # type: ignore[arg-type]
        item["options"] = json.loads(item.pop("options_json"))
        return item


def update_decision(
    project_id: str,
    decision_id: str,
    updates: dict[str, Any],
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    now = _now_iso()
    fields: dict[str, Any] = {}
    for k in ("title", "description", "selected_option_id", "approval_status"):
        if k in updates:
            fields[k] = updates[k]
    if "options" in updates:
        fields["options_json"] = json.dumps(updates["options"], ensure_ascii=False)
    if updates.get("approval_status") == "approved_by_client":
        fields["approved_at"] = now

    if not fields:
        return None
    fields["updated_at"] = now
    set_clause = ", ".join(f"{k} = ?" for k in fields)
    values = list(fields.values()) + [decision_id, project_id]
    with get_connection(db_path) as conn:
        conn.execute(f"UPDATE decision_cards SET {set_clause} WHERE id = ? AND project_id = ?", values)
        log_activity(conn, project_id, "decision_updated", f"Updated decision {decision_id} ({updates.get('approval_status', 'edited')})")
        row = conn.execute("SELECT * FROM decision_cards WHERE id = ? AND project_id = ?", (decision_id, project_id)).fetchone()
        if not row:
            return None
        item = dict(row)
        item["options"] = json.loads(item.pop("options_json"))
        return item


def list_activity(limit: int = 30, user_id: str | None = None, db_path: Path | None = None) -> list[dict[str, Any]]:
    with get_connection(db_path) as conn:
        if user_id:
            rows = conn.execute(
                """
                SELECT a.*, p.name AS project_name
                FROM activity_log a
                LEFT JOIN projects p ON a.project_id = p.id
                WHERE p.user_id = ? OR a.user_id = ?
                ORDER BY a.created_at DESC
                LIMIT ?
                """,
                (user_id, user_id, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT a.*, p.name AS project_name
                FROM activity_log a
                LEFT JOIN projects p ON a.project_id = p.id
                ORDER BY a.created_at DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
        return [dict(r) for r in rows]
