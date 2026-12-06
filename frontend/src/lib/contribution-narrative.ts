import type { GroundedAnalysisResponse } from "../types/api";

/**
 * Employee codes the backend contribution question pattern captures as a whole
 * token. Mirrors the leading token of the backend EMPLOYEE_REFERENCE_PATTERNS
 * (`[A-Za-z][A-Za-z0-9]*`). A code outside this shape (for example one containing
 * a hyphen) would be truncated by the backend extractor, so it is refused here
 * instead of sending a question that could resolve to the wrong reference.
 */
const QUESTION_SAFE_EMPLOYEE_CODE = /^[A-Za-z][A-Za-z0-9]*$/;

/**
 * Build the project-scoped contribution question from the employee_code returned
 * by the project membership API. The template matches the backend-tested
 * "What has <code> contributed?" form and deliberately contains no sprint
 * reference: sprint-scoped AI narratives are not supported in Phase 14D.
 *
 * Returns null when the code cannot be used safely.
 */
export function buildContributionNarrativeQuestion(employeeCode: string): string | null {
  const code = employeeCode.trim();
  if (!QUESTION_SAFE_EMPLOYEE_CODE.test(code)) {
    return null;
  }
  return `What has ${code} contributed?`;
}

export type ContributionNarrativeScopeCheck =
  | { verified: true }
  | { verified: false; reason: "MISSING_CONTRIBUTION_SOURCE" | "EMPLOYEE_MISMATCH" };

function normalizeId(value: string | null): string | null {
  return value === null ? null : value.trim().toLowerCase();
}

/**
 * Confirm the narrative was built from the selected employee's deterministic
 * contribution report before it is displayed.
 *
 * The analyze endpoint resolves the employee from question text, so this checks
 * the response itself: at least one CONTRIBUTION source must reference the
 * selected employee ID, and no CONTRIBUTION source may reference anyone else.
 * This is a display-consistency guard, not authorization; backend
 * project-membership checks remain the enforcement.
 */
export function verifyContributionNarrativeScope(
  response: Pick<GroundedAnalysisResponse, "sources">,
  selectedEmployeeId: string,
): ContributionNarrativeScopeCheck {
  const expected = normalizeId(selectedEmployeeId);
  const contributionSources = response.sources.filter(
    (source) => source.source_type === "CONTRIBUTION",
  );

  if (contributionSources.length === 0) {
    return { verified: false, reason: "MISSING_CONTRIBUTION_SOURCE" };
  }
  if (contributionSources.some((source) => normalizeId(source.record_id) !== expected)) {
    return { verified: false, reason: "EMPLOYEE_MISMATCH" };
  }
  return { verified: true };
}
