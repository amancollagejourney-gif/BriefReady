import type { AnalysisResult } from "../types/brief";
import type {
  ActivityItem,
  BriefVersion,
  DecisionCard,
  ProjectRecord,
  RiskAnalysis,
  RiskItem,
  VersionChange,
} from "../types/saas";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  created_at: string;
}

export const AUTH_TOKEN_KEY = "briefready_auth_token";

async function jsonFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err.message || `Request failed (${res.status})`);
  }
  return res.json();
}

export async function registerUser(payload: {
  email: string;
  name: string;
  password: string;
}): Promise<{ user: AuthUser; token: string }> {
  return jsonFetch("/api/auth/register", { method: "POST", body: JSON.stringify(payload) });
}

export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<{ user: AuthUser; token: string }> {
  return jsonFetch("/api/auth/login", { method: "POST", body: JSON.stringify(payload) });
}

export async function fetchCurrentUser(): Promise<{ user: AuthUser }> {
  return jsonFetch("/api/auth/me");
}

export async function fetchAuthConfig(): Promise<{
  google_enabled: boolean;
  google_client_id: string;
}> {
  return jsonFetch("/api/auth/config");
}

export async function loginWithGoogle(credential: string): Promise<{ user: AuthUser; token: string }> {
  return jsonFetch("/api/auth/google", {
    method: "POST",
    body: JSON.stringify({ credential }),
  });
}

export async function listProjects(): Promise<ProjectRecord[]> {
  const data = await jsonFetch<{ projects: ProjectRecord[] }>("/api/projects");
  return data.projects;
}

export async function createProject(payload: {
  name: string;
  client_name: string;
  original_request: string;
  analysis: AnalysisResult;
}): Promise<{ project: ProjectRecord; risk_analysis: RiskAnalysis }> {
  return jsonFetch("/api/projects", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getProjectDetail(projectId: string): Promise<{
  project: ProjectRecord;
  versions: BriefVersion[];
  risks: RiskItem[];
  decisions: DecisionCard[];
  risk_analysis: RiskAnalysis;
}> {
  return jsonFetch(`/api/projects/${projectId}`);
}

export async function deleteProject(projectId: string): Promise<void> {
  await jsonFetch(`/api/projects/${projectId}`, { method: "DELETE" });
}

export async function addBriefVersion(
  projectId: string,
  payload: {
    source: string;
    summary: string;
    analysis: AnalysisResult;
    changes: VersionChange[];
  }
): Promise<{ version: BriefVersion; project: ProjectRecord }> {
  return jsonFetch(`/api/projects/${projectId}/versions`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function restoreBriefVersion(
  projectId: string,
  versionNumber: number
): Promise<{ version: BriefVersion; project: ProjectRecord }> {
  return jsonFetch(`/api/projects/${projectId}/versions/${versionNumber}/restore`, {
    method: "POST",
  });
}

export async function addRisk(
  projectId: string,
  payload: Partial<RiskItem>
): Promise<{ risk: RiskItem }> {
  return jsonFetch(`/api/projects/${projectId}/risks`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateRisk(
  projectId: string,
  riskId: string,
  payload: Partial<RiskItem>
): Promise<{ risk: RiskItem }> {
  return jsonFetch(`/api/projects/${projectId}/risks/${riskId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteRisk(projectId: string, riskId: string): Promise<void> {
  await jsonFetch(`/api/projects/${projectId}/risks/${riskId}`, { method: "DELETE" });
}

export async function addDecision(
  projectId: string,
  payload: Partial<DecisionCard>
): Promise<{ decision: DecisionCard }> {
  return jsonFetch(`/api/projects/${projectId}/decisions`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateDecision(
  projectId: string,
  decisionId: string,
  payload: Partial<DecisionCard>
): Promise<{ decision: DecisionCard }> {
  return jsonFetch(`/api/projects/${projectId}/decisions/${decisionId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function listActivity(): Promise<ActivityItem[]> {
  const data = await jsonFetch<{ activity: ActivityItem[] }>("/api/activity");
  return data.activity;
}
