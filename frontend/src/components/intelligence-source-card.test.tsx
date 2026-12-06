import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { GroundedAnalysisSource } from "../types/api";
import { IntelligenceSourceCard } from "./intelligence-source-card";

function source(overrides: Partial<GroundedAnalysisSource>): GroundedAnalysisSource {
  return {
    source_id: "ISSUE-1",
    source_type: "ISSUE",
    title: "Source title",
    issue_key: null,
    requirement_key: null,
    record_id: null,
    document_id: null,
    chunk_id: null,
    chunk_index: null,
    document_type: null,
    page_number: null,
    section_title: null,
    ...overrides,
  };
}

describe("IntelligenceSourceCard", () => {
  it("labels CONTRIB-n sources as a contribution report", () => {
    render(
      <IntelligenceSourceCard
        source={source({
          source_id: "CONTRIB-1",
          source_type: "CONTRIBUTION",
          title: "Deterministic current-assignment contribution report for EMP001",
          record_id: "b7ea2de8-da5d-4843-a720-8eeba71fed75",
        })}
      />,
    );

    expect(screen.getByText("CONTRIB-1")).toBeInTheDocument();
    expect(screen.getByText("Contribution Report")).toBeInTheDocument();
    expect(
      screen.getByText("Deterministic current-assignment contribution report for EMP001"),
    ).toBeInTheDocument();
  });

  it("shows the requirement key when the source carries one", () => {
    render(
      <IntelligenceSourceCard
        source={source({ source_id: "DOC-1", source_type: "DOCUMENT", requirement_key: "REQ-7", page_number: 3 })}
      />,
    );

    expect(screen.getByText("Requirement")).toBeInTheDocument();
    expect(screen.getByText("REQ-7")).toBeInTheDocument();
  });

  it("omits the requirement field when no requirement key is present", () => {
    render(<IntelligenceSourceCard source={source({ issue_key: "BLI-1" })} />);

    expect(screen.queryByText("Requirement")).not.toBeInTheDocument();
    expect(screen.getByText("BLI-1")).toBeInTheDocument();
  });
});
