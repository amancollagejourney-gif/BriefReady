# BriefReady — Complete Web & Workflow Documentation

**Make the unknown visible before work begins.**

BriefReady is an AI-powered requirement intelligence, scope-control, and living project brief platform for freelancers, agencies, and product teams. It converts raw, ambiguous client requests into verified, versioned project briefs with transparent readiness scoring, scope-risk detection, interactive decision cards, and workflow diagrams.

---

## 1. Core Principle

**Never turn assumptions into confirmed requirements.**

Every item marked **Confirmed** must be backed by an exact verbatim or whitespace-normalized quotation from the client's original request (verified by deterministic Python code in `backend/validator.py`). Subjective descriptors (`"modern"`, `"fast"`, `"ASAP"`, `"flexible"`) and missing details (budget, timeline, pages, integrations) are surfaced explicitly rather than guessed.

---

## 2. Complete Feature List

### A. Public Landing Page (`LandingPage.tsx`)
- **Hero & Interactive Split Visualization:** Live transformation preview from a messy client message into Confirmed, Unclear, Missing, and Decisions Pending tabs with Readiness & Scope Risk scores.
- **Interactive Product Demo ("See clarity happen."):** 3 predefined sample scenarios (*Bakery Ordering Site*, *SaaS Analytics MVP*, *Marketing Redesign*) with interactive lens switching.
- **4-Step How It Works:** *Paste the Request → AI Analyzes Requirements → Identify Risks & Gaps → Generate Clear Brief*.
- **6 Feature Showcases:** Clickable Requirement Intelligence cards, animated circular Readiness Score, Scope Risk Radar phrase explorer, Living Brief `v1 → v2 → v3` timeline, interactive Decision Card simulator, and interactive Workflow node preview.
- **Trust Guarantees, 8-Item FAQ Accordion, Final CTA & Footer.**

### B. Authentication & Multi-Tenancy (`auth_routes.py`, `AuthModal.tsx`)
- **Email & Password Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` using `werkzeug.security` password hashing and `itsdangerous` signed tokens.
- **Google Sign-In:** `GET /api/auth/config` + `POST /api/auth/google` verifying Google Identity Services ID tokens server-side via `google.oauth2.id_token.verify_oauth2_token` when `GOOGLE_CLIENT_ID` is configured in `.env`.
- **Workspace Isolation:** All saved projects, versions, risks, decisions, and activity logs are scoped by `user_id` (`_require_owned_project` enforces ownership on every route).

### C. Executive Dashboard (`DashboardView.tsx`)
- **4 KPI Cards:** Total Projects, Ready to Plan (`>= 75`), Needs Clarification, and High Scope Risk (`>= 61`).
- **Interactive Portfolio Chart (Apache ECharts):** Side-by-side Readiness vs. Scope Risk bar chart across projects.
- **Projects Needing Attention & Recent Activity:** Highlights high-risk/low-readiness projects and recent workspace events.
- **Search, Filter & Sort:** Filter by status and sort by Last Updated, Readiness Score, or Scope Risk.

### D. Projects Portfolio Directory (`ProjectsDirectoryView.tsx`)
- Full-width portfolio table showing Project Name, Client, Current Version (`v1`, `v2`...), Readiness Score, Scope Risk Score, Status Badge, Last Updated, and quick Open/Delete actions.

### E. Request Analyzer & Evidence Highlighter (`App.tsx`, `RequestAnalyzer.tsx`, `EvidenceViewer.tsx`)
- **Streaming AI Analysis (`POST /api/analyze/stream`):** Uses Google Gemini (`google-genai`) with structured JSON output and optional Google Search grounding (`ENABLE_WEB_RESEARCH=true`), plus an explicit offline fallback engine (`fallback_engine.py`).
- **Original Request Evidence Panel:** Deterministic character-offset highlighting (`<mark>` elements, no `dangerouslySetInnerHTML`) linking Confirmed Requirements to exact quotes.
- **Save to Projects:** One-click persistence into SQLite (`POST /api/projects`), automatically computing initial Scope Risk and Decision Cards.

### F. Saved Project Workspace (`ProjectWorkspace.tsx`)
Each saved project opens into a 5-tab workspace:
1. **4-Lens Analysis:**
   - **Confirmed Requirements** (with exact verbatim quotes)
   - **Unclear Statements** (ambiguous phrase, why unclear, clarification required)
   - **Missing Information** (topic, why needed, impact priority)
   - **Decisions Pending** (open architectural/scope choices)
   - Collapsible **Original Client Request** source panel.
2. **Living Brief & Version History (`VersionHistoryPanel.tsx`):**
   - **Editable 13-Field Project Brief:** Edit any field and save as a new immutable version (`v2`, `v3`...).
   - **Version Timeline:** Every initial analysis, manual edit, client reply, decision approval, and restore creates an immutable snapshot with timestamp, source badge, and `+`/`-`/`~` change diffs.
   - **Side-by-Side Version Comparison:** Compare any two historical versions (`Readiness`, `Confirmed`, `Missing`, `Timeline`).
   - **Inspect, Restore & Export:** Inspect historical snapshots, non-destructively restore earlier versions, or export the complete JSON audit trail.
3. **Scope Risk Radar & Risk Register (`ScopeRiskRadar.tsx`, `risk_engine.py`):**
   - **Independent Scope Risk Score (0–100):** Displayed via an Apache ECharts Gauge (`Low 0–30`, `Medium 31–60`, `High 61–80`, `Critical 81–100`).
   - **High-Risk Phrase Detection:** Flags phrases like `"unlimited revisions"`, `"everything required"`, `"asap"`, `"flexible"`, `"as needed"`, `"modern"`, `"fast"`, `"similar websites"`.
   - **Interactive Risk Register:** Add manual risks (duplicate titles blocked), edit impact/mitigation inline, mark resolved (dynamically recalculates `scope_risk_score`), delete, and export as **CSV** (with formula-injection protection) or **Print / PDF**.
4. **Interactive Decision Cards (`DecisionCardsPanel.tsx`):**
   - Each pending decision becomes an interactive card with selectable options (description, pros, cons, complexity, timeline impact, cost impact).
   - Add custom options, mark **Awaiting Client Approval**, or **Record Client Approval**.
   - Clear separation of states: *Suggested by AI* → *Selected by Team* → *Awaiting Client Approval* → *Approved by Client* (recording approval automatically appends a `decision_approved` Living Brief version).
5. **Client Reply Loop (`POST /api/apply-reply`):**
   - Paste a client's email/chat reply, verify quoted answers against the reply, preview before/after Readiness Score, and apply verified updates as a new Living Brief version without overwriting manual edits.

### G. Deliverables Checklist & Interactive Workflow Diagram (`DeliverablesChecklist.tsx`, `WorkflowPanel.tsx`)
- **Deliverables Checklist:** Inline editing, progress tracking, adding/deleting items, and copy export.
- **Interactive Workflow Diagram (`@xyflow/react` + `@dagrejs/dagre`):** Drag-and-drop nodes, connect/disconnect edges, edit labels, decision branches, auto-layout, undo/redo, and pure-frontend **PNG, SVG, PDF, and JSON** exports.

### H. Additional Workspace Views
- **Templates:** Starter templates (*E-Commerce Storefront*, *SaaS MVP Web App*, *Marketing & Brand Site*) that launch the analyzer.
- **Activity:** Workspace-wide chronological audit log.
- **Settings & Theme:** Persistent **Light & Dark themes** (`[data-theme="dark"]` in `index.css`).

---

## 3. End-to-End Workflow

```
1. Paste Client Request (New Project)
        │
        ▼
2. Gemini Analysis + Python Validator (validator.py)
   ├─ Verifies verbatim quotes -> Confirmed Requirements
   ├─ Flags vague terms -> Unclear Statements + Scope Risk Radar
   └─ Surfaces gaps -> Missing Info + Clarification Questions
        │
        ▼
3. Save to Projects (SQLite v1)
   ├─ Creates initial Brief Version (v1)
   ├─ Populates Risk Register (risk_engine.py)
   └─ Generates Interactive Decision Cards
        │
        ▼
4. Client Clarification & Collaboration Loop
   ├─ Paste Client Reply -> Preview Score Delta -> Save v2
   ├─ Edit 13-Field Brief -> Save v3
   ├─ Approve Decision Card -> Save v4
   └─ Resolve/Add Risks -> Recalculates Scope Risk Score
        │
        ▼
5. Export & Handoff
   └─ JSON Audit Trail · CSV/PDF Risk Register · PNG/SVG/PDF/JSON Workflow
```

---

## 4. Technical Architecture & API Reference

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, `motion`, `echarts`, `@xyflow/react`, `lucide-react`.
- **Backend:** Python 3, Flask 3, Pydantic v2, `google-genai`, `google-auth`, `itsdangerous`, SQLite (`backend/db.py`).

### Key API Endpoints
| Endpoint | Purpose |
| :--- | :--- |
| `GET /api/health` | Server health, AI configuration, and `sqlite_persistent` status |
| `POST /api/auth/register`, `/login`, `/google`, `GET /me`, `/config` | Email/password & Google OAuth authentication |
| `POST /api/analyze`, `POST /api/analyze/stream` | AI requirement analysis (REST & SSE streaming) |
| `POST /api/apply-reply` | Evaluate client reply and preview readiness changes |
| `POST /api/regenerate-section` | Regenerate a single brief section |
| `POST /api/workflows/generate` | Generate interactive workflow graphs |
| `GET/POST /api/projects`, `GET/PATCH/DELETE /api/projects/<id>` | User-scoped project CRUD |
| `GET/POST /api/projects/<id>/versions`, `POST .../restore` | Immutable Living Brief version history |
| `GET/POST /api/projects/<id>/risks`, `PATCH/DELETE .../<risk_id>` | Risk Register CRUD + dynamic risk recalculation |
| `GET/POST /api/projects/<id>/decisions`, `PATCH .../<decision_id>` | Interactive Decision Cards & approval versioning |
| `GET /api/activity` | User-scoped activity feed |

---

## 5. Local Development & Testing

### Environment (`.env`)
Copy `.env.example` to `.env` in the project root:
```env
GEMINI_API_KEY=your_gemini_key
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_THINKING_LEVEL=low
FLASK_ENV=development
PORT=5000
ENABLE_WEB_RESEARCH=true
GOOGLE_CLIENT_ID=your_google_oauth_client_id.apps.googleusercontent.com
FLASK_SECRET_KEY=your_random_secret_key
```

### Build Frontend & Run Backend
```powershell
cd frontend
npm.cmd install
npm.cmd run build
cd ..
.\.venv\Scripts\python.exe -m backend.app
```
Open **http://127.0.0.1:5000**.

### Run Backend Tests
```powershell
.\.venv\Scripts\python.exe -m pytest tests/ -q
```
