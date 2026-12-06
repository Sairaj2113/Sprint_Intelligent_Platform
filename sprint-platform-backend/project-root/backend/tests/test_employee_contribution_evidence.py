"""Focused no-I/O coverage for Phase 14B contribution evidence integration."""

from __future__ import annotations

import unittest
from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import UUID

from app.models.document import DocumentType
from app.models.issue import IssueStatus, IssueType
from app.services.evidence_context_service import (
    BoundedEvidenceContext,
    EvidenceCategoryCoverage,
    EvidenceContextStats,
    EvidenceCoverage,
    rebuild_bounded_evidence_context,
)
from app.services.evidence_source_service import (
    EvidenceSource,
    EvidenceSourceType,
    build_evidence_sources,
)
from app.services.llm.citation_validator import validate_answer_citations
from app.services.llm.evidence_context_formatter import format_evidence_context
from app.services.llm.grounded_answer import GroundedAnswer
from app.services.llm.grounding_prompt import build_grounding_system_prompt
from app.services.query_intent_service import QueryIntent, classify_query_intent


EMPLOYEE_ID = UUID("11111111-1111-1111-1111-111111111111")
ISSUE_ID = UUID("22222222-2222-2222-2222-222222222222")
COMMENT_ID = UUID("33333333-3333-3333-3333-333333333333")
REQUIREMENT_ID = UUID("44444444-4444-4444-4444-444444444444")
TRACE_ID = UUID("55555555-5555-5555-5555-555555555555")
CHUNK_ID = UUID("66666666-6666-6666-6666-666666666666")
DOCUMENT_ID = UUID("77777777-7777-7777-7777-777777777777")
NOW = datetime(2026, 10, 2, tzinfo=timezone.utc)


def report() -> SimpleNamespace:
    connection = SimpleNamespace(
        requirement_id=REQUIREMENT_ID,
        requirement_key="BLI-REQ-002",
        issue_id=ISSUE_ID,
        issue_key="BLI-12",
        trace_link_id=TRACE_ID,
        trace_link_kind="IMPLEMENTED_BY_ISSUE",
    )
    return SimpleNamespace(
        employee=SimpleNamespace(id=EMPLOYEE_ID, employee_code="EMP001", name="Sairaj Pankar"),
        project=SimpleNamespace(project_key="BLI"),
        scope=SimpleNamespace(kind="PROJECT", sprint_id=None, sprint_name=None, definition="Current assignment"),
        currently_assigned_issues=[
            SimpleNamespace(issue_key="BLI-12", current_status=IssueStatus.DONE),
        ],
        currently_assigned_issue_keys_recorded_done=["BLI-12"],
        current_sprint_context=[SimpleNamespace(name="Foundation", status="COMPLETED")],
        authored_comments=[SimpleNamespace(comment_id=COMMENT_ID, issue_id=ISSUE_ID, issue_key="BLI-12")],
        explicit_requirement_connections=[connection],
        canonical_requirement_document_context=[
            SimpleNamespace(
                requirement_id=REQUIREMENT_ID,
                requirement_key="BLI-REQ-002",
                source_chunk_id=CHUNK_ID,
                document_id=DOCUMENT_ID,
                document_title="BLI PRD",
                document_type=DocumentType.PRD,
                chunk_index=2,
                page_number=None,
                section_title=None,
                context_basis=SimpleNamespace(value="CANONICAL_REQUIREMENT_SOURCE"),
            )
        ],
        evidence_coverage=SimpleNamespace(
            current_assignment_issue_records_included=1,
            authored_comment_count=1,
            linked_test_evidence_count=1,
            linked_deployment_evidence_count=1,
            explicit_requirement_connection_count=1,
            canonical_requirement_document_context_count=1,
            count_bounded=False,
        ),
        limitations=[
            "Current assignment records assignment, not sole implementation, ownership, or employee effort.",
            "Historical issue reassignment is not represented by the current schema.",
        ],
    )


def structured(report_value: object | None = None) -> SimpleNamespace:
    issue = SimpleNamespace(
        id=ISSUE_ID, issue_key="BLI-12", title="Model inference", issue_type=IssueType.TASK,
        status=IssueStatus.DONE, story_points=3, sprint_id=None, sprint_name=None,
        assignee_id=EMPLOYEE_ID, assignee_name="Sairaj Pankar", description=None,
        acceptance_criteria=None, technical_notes=None, parent_issue_key=None,
        parent_issue_title=None, created_at=NOW, completed_at=None,
    )
    return SimpleNamespace(
        employee_contribution_report=report_value,
        employee_performance=None,
        issues=[issue], tests=[], deployments=[],
        comments=[SimpleNamespace(id=COMMENT_ID, issue_id=ISSUE_ID, employee_id=EMPLOYEE_ID, employee_name="Sairaj Pankar", content="Recorded comment", created_at=NOW)],
        requirements=[SimpleNamespace(id=REQUIREMENT_ID, requirement_key="BLI-REQ-002", statement="Staging inference", source_chunk_id=CHUNK_ID, document_id=DOCUMENT_ID, document_title="BLI PRD", document_type=DocumentType.PRD, chunk_index=2, page_number=None, section_title=None)],
        trace_links=[SimpleNamespace(id=TRACE_ID, requirement_id=REQUIREMENT_ID, requirement_key="BLI-REQ-002", link_kind="IMPLEMENTED_BY_ISSUE", target_type="ISSUE", target_id=ISSUE_ID, target_label="BLI-12")],
    )


def source(source_id: str, source_type: EvidenceSourceType, record_id: object) -> EvidenceSource:
    return EvidenceSource(
        source_id=source_id, source_type=source_type, project_key="BLI", record_id=record_id,
        title=source_id, issue_key=None, document_id=None, chunk_id=None, chunk_index=None,
        document_type=None, page_number=None, section_title=None, metadata={},
    )


def context(sources: list[EvidenceSource], report_value: object | None = None) -> BoundedEvidenceContext:
    coverage = EvidenceCoverage(
        selected_scope="EMPLOYEE_ASSIGNED",
        issues=EvidenceCategoryCoverage(True, 1, 1, 0, True),
        tests=EvidenceCategoryCoverage(True, 0, 0, 0, True),
        deployments=EvidenceCategoryCoverage(True, 0, 0, 0, True),
        comments=EvidenceCategoryCoverage(True, 0, 0, 0, True),
        documents=EvidenceCategoryCoverage(False, 0, 0, 0, None),
        requirements=EvidenceCategoryCoverage(True, 0, 0, 0, True),
        trace_links=EvidenceCategoryCoverage(True, 0, 0, 0, True),
    )
    return BoundedEvidenceContext(
        query="What has EMP001 contributed?", project_key="BLI", intent=QueryIntent.STRUCTURED,
        employee_reference="EMP001", sprint_reference=None, issues=[], tests=[], deployments=[],
        comments=[], documents=[], requirements=[], trace_links=[], sources=sources,
        stats=EvidenceContextStats(
            available_issues=0, included_issues=0, omitted_issues=0,
            available_tests=0, included_tests=0, omitted_tests=0,
            available_deployments=0, included_deployments=0, omitted_deployments=0,
            available_comments=0, included_comments=0, omitted_comments=0,
            available_documents=0, included_documents=0, omitted_documents=0,
            available_sources=len(sources), included_sources=len(sources), truncated=False,
        ),
        warnings=[], coverage=coverage, employee_contribution_report=report_value,
    )


class EmployeeContributionEvidenceTests(unittest.TestCase):
    def test_contribution_detection_keeps_performance_separate(self) -> None:
        contribution_questions = (
            "What has EMP001 contributed to BLI?",
            "What has Sairaj contributed to BLI?",
            "Which features has EMP001 worked on?",
            "What work has EMP001 completed?",
            "What documented project work is connected to EMP001?",
        )
        for question in contribution_questions:
            with self.subTest(question=question):
                result = classify_query_intent(question)
                self.assertTrue(result.needs_employee_contribution_evidence)
                self.assertFalse(result.needs_employee_performance_evidence)
        feature = classify_query_intent("Which features has EMP001 worked on?")
        requirement = classify_query_intent("Which requirements are connected to EMP001's work?")
        performance = classify_query_intent("How has EMP001 performed on BLI?")
        self.assertEqual(feature.intent, QueryIntent.HYBRID)
        self.assertTrue(requirement.needs_verified_traceability_evidence)
        self.assertFalse(performance.needs_employee_contribution_evidence)
        self.assertTrue(performance.needs_employee_performance_evidence)

    def test_source_registry_assigns_contrib_and_keeps_underlying_records_independent(self) -> None:
        evidence = SimpleNamespace(project_key="BLI", structured_evidence=structured(report()), document_evidence=None)
        sources = build_evidence_sources(evidence)

        self.assertEqual([item.source_id for item in sources], ["CONTRIB-1", "ISSUE-1", "COMMENT-1", "REQ-1", "TRACE-1", "DOC-1"])
        self.assertEqual(sources[0].source_type, EvidenceSourceType.CONTRIBUTION)
        self.assertEqual(sources[-1].chunk_id, CHUNK_ID)

    def test_formatter_and_budget_keep_contrib_safe_and_citable(self) -> None:
        report_value = report()
        contrib = source("CONTRIB-1", EvidenceSourceType.CONTRIBUTION, EMPLOYEE_ID)
        canonical = EvidenceSource(
            source_id="DOC-1", source_type=EvidenceSourceType.DOCUMENT, project_key="BLI",
            record_id=CHUNK_ID, title="BLI PRD", issue_key=None, document_id=DOCUMENT_ID,
            chunk_id=CHUNK_ID, chunk_index=2, document_type=DocumentType.PRD,
            page_number=None, section_title=None, metadata={},
        )
        initial = context([contrib, canonical], report_value)
        rebuilt = rebuild_bounded_evidence_context(
            initial, issues=[], tests=[], deployments=[], comments=[], documents=[],
            requirements=[], trace_links=[], input_budget_truncated=True,
        )
        formatted = format_evidence_context(rebuilt)

        self.assertEqual(formatted.source_ids, ("CONTRIB-1", "DOC-1"))
        self.assertIn("EMPLOYEE CONTRIBUTION EVIDENCE", formatted.text)
        self.assertIn("Currently assigned issues recorded as DONE: BLI-12", formatted.text)
        self.assertIn("Canonical requirement document context [DOC-1]", formatted.text)
        self.assertIn("Historical issue reassignment", formatted.text)
        self.assertNotIn("EMP001 implemented", formatted.text)
        valid = GroundedAnswer.model_validate({"answer": "Recorded contribution context.", "claims": [{"statement": "One current assignment is recorded.", "source_ids": ["CONTRIB-1"]}], "limitations": []})
        invalid = GroundedAnswer.model_validate({"answer": "Unsupported.", "claims": [{"statement": "Unsupported.", "source_ids": ["CONTRIB-2"]}], "limitations": []})
        self.assertTrue(validate_answer_citations(valid, formatted).valid)
        self.assertEqual(validate_answer_citations(invalid, formatted).invalid_source_ids, ("CONTRIB-2",))

    def test_grounding_policy_preserves_current_assignment_boundaries(self) -> None:
        prompt = build_grounding_system_prompt()

        self.assertIn("CONTRIB-n", prompt)
        self.assertIn("CURRENT_ASSIGNMENT does not establish", prompt)
        self.assertIn("A current DONE status does not establish", prompt)
        self.assertIn("completed the issue", prompt)
        self.assertIn("Linked TEST-n evidence does not establish testing", prompt)
        self.assertIn("linked DEPLOY-n evidence", prompt)
        self.assertIn("deployment authorship", prompt)
        self.assertIn("Semantic document evidence is contextual only", prompt)


if __name__ == "__main__":  # pragma: no cover
    unittest.main()
