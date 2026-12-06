import { describe, expect, it } from "vitest";

import type { GroundedAnalysisSource, GroundedAnalysisSourceType } from "../types/api";
import {
  buildContributionNarrativeQuestion,
  verifyContributionNarrativeScope,
} from "./contribution-narrative";

const SELECTED_EMPLOYEE_ID = "b7ea2de8-da5d-4843-a720-8eeba71fed75";
const OTHER_EMPLOYEE_ID = "0c1d2e3f-0000-4000-8000-000000000001";

function source(
  sourceId: string,
  sourceType: GroundedAnalysisSourceType,
  recordId: string | null,
): GroundedAnalysisSource {
  return {
    source_id: sourceId,
    source_type: sourceType,
    title: `${sourceType} source`,
    issue_key: null,
    requirement_key: null,
    record_id: recordId,
    document_id: null,
    chunk_id: null,
    chunk_index: null,
    document_type: null,
    page_number: null,
    section_title: null,
  };
}

describe("buildContributionNarrativeQuestion", () => {
  it("uses the backend-tested project-scoped template with the employee code", () => {
    expect(buildContributionNarrativeQuestion("EMP001")).toBe("What has EMP001 contributed?");
  });

  it("trims surrounding whitespace from the membership employee code", () => {
    expect(buildContributionNarrativeQuestion("  EMP001 ")).toBe("What has EMP001 contributed?");
  });

  it("never includes a sprint reference", () => {
    expect(buildContributionNarrativeQuestion("EMP001")).not.toMatch(/sprint/i);
  });

  it.each(["", "   ", "EMP-001", "EMP 001", "001EMP", "EMP’001", "EMP001?"])(
    "refuses an employee code the backend would not capture whole: %j",
    (code) => {
      expect(buildContributionNarrativeQuestion(code)).toBeNull();
    },
  );
});

describe("verifyContributionNarrativeScope", () => {
  it("verifies when the CONTRIBUTION source references the selected employee", () => {
    const response = {
      sources: [
        source("CONTRIB-1", "CONTRIBUTION", SELECTED_EMPLOYEE_ID),
        source("ISSUE-1", "ISSUE", "issue-uuid"),
      ],
    };

    expect(verifyContributionNarrativeScope(response, SELECTED_EMPLOYEE_ID)).toEqual({ verified: true });
  });

  it("compares employee IDs case-insensitively", () => {
    const response = { sources: [source("CONTRIB-1", "CONTRIBUTION", SELECTED_EMPLOYEE_ID.toUpperCase())] };

    expect(verifyContributionNarrativeScope(response, SELECTED_EMPLOYEE_ID)).toEqual({ verified: true });
  });

  it("fails when there is no CONTRIBUTION source", () => {
    const response = { sources: [source("KPI-1", "KPI", SELECTED_EMPLOYEE_ID), source("ISSUE-1", "ISSUE", "issue-uuid")] };

    expect(verifyContributionNarrativeScope(response, SELECTED_EMPLOYEE_ID)).toEqual({
      verified: false,
      reason: "MISSING_CONTRIBUTION_SOURCE",
    });
  });

  it("fails when there are no sources at all", () => {
    expect(verifyContributionNarrativeScope({ sources: [] }, SELECTED_EMPLOYEE_ID)).toEqual({
      verified: false,
      reason: "MISSING_CONTRIBUTION_SOURCE",
    });
  });

  it("fails when the CONTRIBUTION source references a different employee", () => {
    const response = { sources: [source("CONTRIB-1", "CONTRIBUTION", OTHER_EMPLOYEE_ID)] };

    expect(verifyContributionNarrativeScope(response, SELECTED_EMPLOYEE_ID)).toEqual({
      verified: false,
      reason: "EMPLOYEE_MISMATCH",
    });
  });

  it("fails when any CONTRIBUTION source references another employee, even alongside a match", () => {
    const response = {
      sources: [
        source("CONTRIB-1", "CONTRIBUTION", SELECTED_EMPLOYEE_ID),
        source("CONTRIB-2", "CONTRIBUTION", OTHER_EMPLOYEE_ID),
      ],
    };

    expect(verifyContributionNarrativeScope(response, SELECTED_EMPLOYEE_ID)).toEqual({
      verified: false,
      reason: "EMPLOYEE_MISMATCH",
    });
  });

  it("fails when a CONTRIBUTION source has no record ID", () => {
    const response = { sources: [source("CONTRIB-1", "CONTRIBUTION", null)] };

    expect(verifyContributionNarrativeScope(response, SELECTED_EMPLOYEE_ID)).toEqual({
      verified: false,
      reason: "EMPLOYEE_MISMATCH",
    });
  });
});
