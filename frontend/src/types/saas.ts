import type { AnalysisResult } from "./brief";

export type ProjectStatus = "ready_to_plan" | "needs_clarification" | "high_risk" | "not_ready";

export interface ProjectRecord {
  id: string;
  name: string;
  client_name: string;
  status: ProjectStatus;
  readiness_score: number;
  scope_risk_score: number;
  original_request: string;
  current_version: number;
  created_at: string;
  updated_at: string;
  latest_analysis?: AnalysisResult | null;
}

export interface VersionChange {
  type: "+" | "-" | "~";
  field: string;
  message: string;
}

export interface BriefVersion {
  id: string;
  project_id: string;
  version_number: number;
  source: string;
  summary: string;
  analysis: AnalysisResult;
  changes: VersionChange[];
  created_at: string;
}

export interface RiskItem {
  id: string;
  project_id: string;
  risk: string;
  description: string;
  impact: "Low" | "Medium" | "High" | "Critical";
  probability: "Low" | "Medium" | "High";
  mitigation: string;
  status: "Open" | "Mitigated" | "Resolved";
  source: "auto" | "manual";
  created_at: string;
  updated_at: string;
}

export interface MatchedRiskPhrase {
  phrase: string;
  weight: number;
  why_risky: string;
  potential_impact: string;
  recommended_clarification: string;
}

export interface RiskAnalysis {
  scope_risk_score: number;
  risk_level: "Low Risk" | "Medium Risk" | "High Risk" | "Critical Risk";
  matched_phrases: MatchedRiskPhrase[];
}

export interface DecisionOption {
  id: string;
  label: string;
  description: string;
  advantages: string;
  disadvantages: string;
  complexity: "Low" | "Medium" | "High";
  timeline_impact: string;
  cost_impact: string;
}

export type DecisionApprovalStatus =
  | "suggested_by_ai"
  | "selected_by_team"
  | "awaiting_client_approval"
  | "approved_by_client";

export interface DecisionCard {
  id: string;
  project_id: string;
  title: string;
  description: string;
  options: DecisionOption[];
  selected_option_id: string | null;
  approval_status: DecisionApprovalStatus;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivityItem {
  id: string;
  project_id: string | null;
  project_name?: string | null;
  action: string;
  details: string;
  created_at: string;
}
