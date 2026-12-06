export type ApiHealth = {
  status: string;
};

export type ProjectMethodology = "SCRUM" | "KANBAN" | "HYBRID";
export type ProjectStatus =
  | "PLANNING"
  | "ACTIVE"
  | "ON_HOLD"
  | "COMPLETED"
  | "ARCHIVED";
export type SprintStatus = "PLANNED" | "ACTIVE" | "COMPLETED";
export type DocumentType =
  | "PRD"
  | "TRD"
  | "ARCHITECTURE"
  | "TESTING"
  | "RELEASE"
  | "DESIGN"
  | "OTHER";

export type EmployeeSummary = {
  id: string;
  employee_code: string;
  name: string;
  role: string | null;
};

export type EmployeeNameSummary = {
  id: string;
  employee_code: string;
  name: string;
};

export type Employee = EmployeeSummary & {
  email: string;
  department: string | null;
  is_active: boolean;
};

export type Project = {
  id: string;
  project_key: string;
  name: string;
  description: string | null;
  methodology: ProjectMethodology | null;
  status: ProjectStatus;
  project_lead_id: string | null;
  project_lead: EmployeeSummary | null;
};

export type ProjectMember = {
  id: string;
  project_id: string;
  employee_id: string;
  employee: Employee;
};

export type Sprint = {
  id: string;
  project_id: string;
  name: string;
  goal: string | null;
  status: SprintStatus;
  start_date: string | null;
  end_date: string | null;
  started_at: string | null;
  completed_at: string | null;
};

export type SprintSummary = {
  id: string;
  name: string;
  status: SprintStatus;
};

export type IssueType = "EPIC" | "STORY" | "TASK" | "BUG" | "SUBTASK";
export type IssuePriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type IssueStatus =
  | "BACKLOG"
  | "SELECTED_FOR_SPRINT"
  | "TODO"
  | "IN_PROGRESS"
  | "CODE_REVIEW"
  | "TESTING"
  | "READY_FOR_RELEASE"
  | "DONE";

export type ParentIssueSummary = {
  id: string;
  issue_key: string;
  title: string;
};

export type Issue = {
  id: string;
  issue_key: string;
  project_id: string;
  sprint_id: string | null;
  assignee_id: string | null;
  reporter_id: string | null;
  parent_issue_id: string | null;
  issue_type: IssueType;
  title: string;
  description: string | null;
  priority: IssuePriority;
  story_points: number | null;
  status: IssueStatus;
  acceptance_criteria: string | null;
  technical_notes: string | null;
  start_date: string | null;
  due_date: string | null;
  assignee: EmployeeSummary | null;
  reporter: EmployeeNameSummary | null;
  parent_issue: ParentIssueSummary | null;
  sprint: SprintSummary | null;
};

export type IssueHistory = {
  id: string;
  issue_id: string;
  old_status: IssueStatus | null;
  new_status: IssueStatus;
  changed_by: string | null;
  changed_at: string;
  notes: string | null;
  changed_by_employee: EmployeeNameSummary | null;
};

export type Comment = {
  id: string;
  issue_id: string;
  employee_id: string;
  content: string;
  created_at: string;
  employee: EmployeeNameSummary | null;
};

export type TestingStatus = "NOT_STARTED" | "IN_PROGRESS" | "PASSED" | "FAILED";

export type TestResult = {
  id: string;
  issue_id: string;
  testing_status: TestingStatus;
  test_cases_total: number | null;
  test_cases_passed: number | null;
  bugs_found: number | null;
  reopened_count: number | null;
  testing_notes: string | null;
  tested_by: string | null;
  tested_at: string | null;
  tested_by_employee: EmployeeNameSummary | null;
};

export type DeploymentStatus =
  | "NOT_DEPLOYED"
  | "STAGING"
  | "PRODUCTION"
  | "FAILED";

export type Deployment = {
  id: string;
  issue_id: string;
  deployment_status: DeploymentStatus;
  environment: string | null;
  deployment_date: string | null;
  production_notes: string | null;
  production_incidents: string | null;
};

export type IssueStatusUpdatePayload = {
  new_status: IssueStatus;
  changed_by: string;
  notes?: string | null;
};

export type IssueStatusTransition = {
  issue_key: string;
  old_status: IssueStatus;
  new_status: IssueStatus;
  changed_by: string;
  changed_at: string;
  notes: string | null;
};

export type IssueMetrics = {
  total_issues: number;
  completed_issues: number;
  open_issues: number;
  issue_completion_percentage: number;
};

export type StoryPointMetrics = {
  total_story_points: number;
  completed_story_points: number;
  remaining_story_points: number;
  story_point_completion_percentage: number;
};

export type BugMetrics = {
  total_bugs: number;
  resolved_bugs: number;
  open_bugs: number;
};

export type StatusDistribution = {
  todo: number;
  in_progress: number;
  code_review: number;
  testing: number;
  done: number;
};

export type AggregateDurationMetrics = {
  average_cycle_time_hours: number | null;
  average_development_time_hours: number | null;
  average_review_time_hours: number | null;
  average_testing_time_hours: number | null;
};

export type ProjectKpiResponse = {
  project_id: string;
  project_key: string;
  issue_metrics: IssueMetrics;
  story_point_metrics: StoryPointMetrics;
  bug_metrics: BugMetrics;
  status_distribution: StatusDistribution;
  duration_metrics: AggregateDurationMetrics;
};

export type SprintKpiResponse = {
  sprint_id: string;
  sprint_name: string;
  sprint_status: SprintStatus;
  issue_metrics: IssueMetrics;
  story_point_metrics: StoryPointMetrics;
  bug_metrics: BugMetrics;
  status_distribution: StatusDistribution;
  duration_metrics: AggregateDurationMetrics;
};

export type EmployeeContributionSummary = {
  employee_id: string;
  assigned_issues: number;
  completed_issues: number;
  assigned_story_points: number;
  completed_story_points: number;
  assigned_bugs: number;
  resolved_bugs: number;
  issues_reaching_testing: number;
  issues_deployed: number;
  issues_commented_on: number;
  reopen_count: number;
  average_cycle_time_hours: number | null;
  average_development_time_hours: number | null;
  average_review_time_hours: number | null;
  average_testing_time_hours: number | null;
};

export type EmployeeIssueEvidence = {
  issue_id: string;
  issue_key: string;
  title: string;
  issue_type: IssueType;
  status: IssueStatus;
  story_points: number | null;
  sprint_id: string | null;
  sprint_name: string | null;
  was_completed: boolean;
  reached_testing: boolean;
  was_deployed: boolean;
  reopen_count: number;
  cycle_time_hours: number | null;
  development_time_hours: number | null;
  review_time_hours: number | null;
  testing_time_hours: number | null;
  test_result_count: number;
  deployment_count: number;
  comment_count: number;
};

export type EmployeeContributionEvidence = {
  employee_id: string;
  employee_code: string;
  employee_name: string;
  project_id: string;
  project_key: string;
  project_name: string;
  sprint_id: string | null;
  sprint_name: string | null;
  summary: EmployeeContributionSummary;
  issues: EmployeeIssueEvidence[];
};

export type EmployeePerformanceEmployee = {
  id: string;
  employee_code: string;
  name: string;
  role: string | null;
  department: string | null;
};

export type EmployeePerformanceProject = {
  id: string;
  project_key: string;
  name: string;
};

export type EmployeePerformanceScope = {
  kind: "PROJECT" | "SPRINT";
  sprint_id: string | null;
  sprint_name: string | null;
  definition: string;
};

export type EmployeeIssueStatusDistribution = {
  backlog: number;
  selected_for_sprint: number;
  todo: number;
  in_progress: number;
  code_review: number;
  testing: number;
  ready_for_release: number;
  done: number;
};

export type EmployeeDeliveryMetrics = {
  assigned_issue_count: number;
  completed_issue_count: number;
  completion_rate_percentage: number | null;
  completion_rate_eligible_issue_count: number;
  status_distribution: EmployeeIssueStatusDistribution;
  assigned_story_points: number;
  completed_story_points: number;
  assigned_bug_count: number;
  resolved_bug_count: number;
  reopened_assigned_issue_count: number;
  total_reopen_count: number;
};

export type EmployeeQualityMetrics = {
  completed_assigned_issue_count: number;
  completed_issues_with_test_evidence: number;
  completed_issues_without_test_evidence: number;
  linked_test_result_count: number;
  test_records_with_valid_case_counts: number;
  test_cases_total: number;
  test_cases_passed: number;
  test_cases_failed: number;
  test_case_pass_rate_percentage: number | null;
  test_case_pass_rate_eligible_record_count: number;
};

export type EmployeeDeploymentMetrics = {
  assigned_issues_with_deployment_evidence: number;
  deployment_record_count: number;
  not_deployed_count: number;
  staging_count: number;
  production_count: number;
  failed_count: number;
  environment_counts: Record<string, number>;
  deployments_without_recorded_environment: number;
};

export type EmployeeRequirementConnectionMetrics = {
  explicit_implemented_requirement_keys: string[];
  explicit_implemented_requirement_link_count: number;
};

export type EmployeeDocumentedActivityMetrics = {
  authored_comment_count: number;
  issues_commented_on_count: number;
};

export type EmployeeLifecycleTimingMetrics = {
  cycle_time_eligible_issue_count: number;
  average_cycle_time_hours: number | null;
  development_time_eligible_issue_count: number;
  average_development_time_hours: number | null;
  review_time_eligible_issue_count: number;
  average_review_time_hours: number | null;
  testing_time_eligible_issue_count: number;
  average_testing_time_hours: number | null;
};

export type EmployeePerformanceReport = {
  employee: EmployeePerformanceEmployee;
  project: EmployeePerformanceProject;
  scope: EmployeePerformanceScope;
  delivery: EmployeeDeliveryMetrics;
  quality: EmployeeQualityMetrics;
  deployment_evidence: EmployeeDeploymentMetrics;
  requirement_connections: EmployeeRequirementConnectionMetrics;
  documented_activity: EmployeeDocumentedActivityMetrics;
  lifecycle_timing: EmployeeLifecycleTimingMetrics;
  limitations: string[];
};

// Phase 14A deterministic contribution report.
// Mirrors backend app/schemas/employee_contribution_report.py (served by the
// plural `/contributions` endpoints). This is a current-assignment evidence
// context, not an evaluation: it contains no scores, ratings, or rankings.

export type ContributionAttributionBasis = "CURRENT_ASSIGNMENT";

export type ContributionLinkBasis =
  | "LINKED_TO_CURRENTLY_ASSIGNED_ISSUE"
  | "EXPLICIT_REQUIREMENT_TRACE"
  | "CANONICAL_REQUIREMENT_SOURCE";

export type RequirementTraceLinkKind =
  | "IMPLEMENTED_BY_ISSUE"
  | "VERIFIED_BY_TEST"
  | "RELEASED_BY_DEPLOYMENT";

export type ContributionEmployee = {
  id: string;
  employee_code: string;
  name: string;
  role: string | null;
  department: string | null;
};

export type ContributionProject = {
  id: string;
  project_key: string;
  name: string;
};

export type ContributionScope = {
  kind: "PROJECT" | "SPRINT";
  sprint_id: string | null;
  sprint_name: string | null;
  definition: string;
};

export type CurrentSprintContext = {
  id: string;
  name: string;
  status: SprintStatus;
};

export type CurrentlyAssignedIssueContribution = {
  issue_id: string;
  issue_key: string;
  title: string;
  issue_type: IssueType;
  current_status: IssueStatus;
  current_sprint_id: string | null;
  current_sprint_name: string | null;
  attribution_basis: ContributionAttributionBasis;
  is_currently_recorded_done: boolean;
};

export type AuthoredCommentContribution = {
  comment_id: string;
  issue_id: string;
  issue_key: string;
  content: string;
  created_at: string;
};

export type LinkedTestContribution = {
  test_result_id: string;
  issue_id: string;
  issue_key: string;
  link_basis: ContributionLinkBasis;
  testing_status: TestingStatus;
  test_cases_total: number | null;
  test_cases_passed: number | null;
  bugs_found: number | null;
  reopened_count: number | null;
  testing_notes: string | null;
  tested_at: string | null;
};

export type LinkedDeploymentContribution = {
  deployment_id: string;
  issue_id: string;
  issue_key: string;
  link_basis: ContributionLinkBasis;
  deployment_status: DeploymentStatus;
  environment: string | null;
  deployment_date: string | null;
  production_notes: string | null;
  production_incidents: string | null;
};

export type TraceVerificationMetadata = {
  verified_by_id: string;
  verified_at: string;
};

export type ExplicitRequirementConnection = {
  requirement_id: string;
  requirement_key: string;
  requirement_statement: string;
  issue_id: string;
  issue_key: string;
  trace_link_id: string;
  trace_link_kind: RequirementTraceLinkKind;
  connection_basis: ContributionLinkBasis;
  trace_verification: TraceVerificationMetadata;
};

export type CanonicalRequirementDocumentContext = {
  requirement_id: string;
  requirement_key: string;
  source_chunk_id: string;
  document_id: string;
  document_title: string;
  document_type: DocumentType;
  chunk_index: number;
  page_number: number | null;
  section_title: string | null;
  content: string;
  context_basis: ContributionLinkBasis;
};

export type ContributionEvidenceCoverage = {
  current_assignment_issue_count: number;
  current_assignment_issue_records_included: number;
  authored_comment_count: number;
  linked_test_evidence_count: number;
  linked_deployment_evidence_count: number;
  explicit_requirement_connection_count: number;
  canonical_requirement_document_context_count: number;
  count_bounded: boolean;
};

export type EmployeeContributionReport = {
  employee: ContributionEmployee;
  project: ContributionProject;
  scope: ContributionScope;
  currently_assigned_issues: CurrentlyAssignedIssueContribution[];
  currently_assigned_issue_keys_recorded_done: string[];
  current_sprint_context: CurrentSprintContext[];
  authored_comments: AuthoredCommentContribution[];
  linked_test_evidence: LinkedTestContribution[];
  linked_deployment_evidence: LinkedDeploymentContribution[];
  explicit_requirement_connections: ExplicitRequirementConnection[];
  canonical_requirement_document_context: CanonicalRequirementDocumentContext[];
  evidence_coverage: ContributionEvidenceCoverage;
  limitations: string[];
};

export type DeliveryStage =
  | "TODO"
  | "DEVELOPMENT"
  | "REVIEW"
  | "TESTING"
  | "DONE_NOT_DEPLOYED"
  | "DEPLOYED";

export type WorkflowTransitionSummary = {
  old_status: IssueStatus | null;
  new_status: IssueStatus;
  changed_at: string;
};

export type IssueWorkflowEvidence = {
  issue_id: string;
  issue_key: string;
  title: string;
  issue_type: IssueType;
  status: IssueStatus;
  story_points: number | null;
  sprint_id: string | null;
  sprint_name: string | null;
  transition_count: number;
  reopen_count: number;
  reached_in_progress: boolean;
  reached_code_review: boolean;
  reached_testing: boolean;
  reached_done: boolean;
  blocked_time_hours: number | null;
  cycle_time_hours: number | null;
  development_time_hours: number | null;
  review_time_hours: number | null;
  testing_time_hours: number | null;
  test_result_count: number;
  passed_test_count: number;
  failed_test_count: number;
  deployment_count: number;
  was_deployed: boolean;
  delivery_stage: DeliveryStage;
  transitions: WorkflowTransitionSummary[];
};

export type WorkflowEvidenceSummary = {
  total_issues: number;
  issues_in_todo: number;
  issues_in_development: number;
  issues_in_review: number;
  issues_in_testing: number;
  issues_done_not_deployed: number;
  issues_deployed: number;
  reopened_issues: number;
  total_reopen_count: number;
  issues_reaching_testing: number;
  issues_with_test_evidence: number;
  issues_with_failed_test_evidence: number;
  issues_with_deployment_evidence: number;
  average_cycle_time_hours: number | null;
  average_development_time_hours: number | null;
  average_review_time_hours: number | null;
  average_testing_time_hours: number | null;
  average_blocked_time_hours: number | null;
};

export type ProjectWorkflowEvidenceResponse = {
  project_id: string;
  project_key: string;
  project_name: string;
  summary: WorkflowEvidenceSummary;
  issues: IssueWorkflowEvidence[];
};

export type SprintWorkflowEvidenceResponse = ProjectWorkflowEvidenceResponse & {
  sprint_id: string;
  sprint_name: string;
  sprint_status: SprintStatus;
};

export type EvidenceSufficiencyStatus =
  | "SUFFICIENT"
  | "LIMITED"
  | "INSUFFICIENT"
  | "INVALID_CITATIONS";

export type GroundedAnalysisLimits = {
  max_issues?: number;
  max_tests?: number;
  max_deployments?: number;
  max_comments?: number;
  max_documents?: number;
};

export type GroundedAnalysisRequest = {
  question: string;
  top_k?: number;
  limits?: GroundedAnalysisLimits;
};

export type GroundedClaim = {
  statement: string;
  source_ids: string[];
};

export type GroundedAnswer = {
  answer: string;
  claims: GroundedClaim[];
  limitations: string[];
};

export type CitationValidation = {
  valid: boolean;
  cited_source_ids: string[];
  valid_source_ids: string[];
  invalid_source_ids: string[];
};

export type EvidenceSufficiency = {
  status: EvidenceSufficiencyStatus;
  can_proceed: boolean;
  reasons: string[];
  limitations: string[];
};

export type LLMUsage = {
  input_tokens: number | null;
  output_tokens: number | null;
  total_tokens: number | null;
};

export type GenerationMetadata = {
  provider: string | null;
  model: string | null;
  fallback_used: boolean | null;
  usage: LLMUsage | null;
};

export type GroundedAnalysisSourceType =
  | "KPI"
  | "CONTRIBUTION"
  | "ISSUE"
  | "TEST"
  | "DEPLOYMENT"
  | "COMMENT"
  | "DOCUMENT"
  | "REQUIREMENT"
  | "TRACEABILITY";

export type GroundedAnalysisSource = {
  source_id: string;
  source_type: GroundedAnalysisSourceType;
  title: string;
  issue_key: string | null;
  requirement_key: string | null;
  record_id: string | null;
  document_id: string | null;
  chunk_id: string | null;
  chunk_index: number | null;
  document_type: DocumentType | null;
  page_number: number | null;
  section_title: string | null;
};

export type GroundedAnalysisResponse = {
  question: string;
  answer: GroundedAnswer | null;
  citation_validation: CitationValidation | null;
  evidence: EvidenceSufficiency;
  generation: GenerationMetadata;
  sources: GroundedAnalysisSource[];
};
