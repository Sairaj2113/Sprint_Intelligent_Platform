"""No-network tests for deterministic, attribution-safe contribution narratives."""

from __future__ import annotations

import unittest
from types import SimpleNamespace
from uuid import UUID

from app.schemas.employee_contribution_report import EmployeeContributionReport
from app.services.evidence_context_service import (
    BoundedEvidenceContext,
    EvidenceCategoryCoverage,
    EvidenceContextStats,
    EvidenceCoverage,
)
from app.services.evidence_source_service import EvidenceSource, EvidenceSourceType
from app.services.llm.citation_validator import validate_answer_citations
from app.services.llm.employee_contribution_narrative import (
    ContributionNarrativeSection,
    EmployeeContributionNarrativePlan,
    EmployeeContributionNarrativeValidationError,
    build_employee_contribution_fact_inventory,
    build_employee_contribution_selection_prompt,
    has_employee_contribution_evidence,
    render_employee_contribution_narrative,
    validate_employee_contribution_narrative_plan,
)
from app.services.llm.evidence_context_formatter import FormattedEvidenceContext
from app.services.llm.evidence_sufficiency import (
    EvidenceSufficiencyStatus,
    assess_evidence_sufficiency,
)
from app.services.query_intent_service import QueryIntent


EMPLOYEE_ID = UUID("11111111-1111-1111-1111-111111111111")
ISSUE_ID = UUID("22222222-2222-2222-2222-222222222222")
COMMENT_ID = UUID("33333333-3333-3333-3333-333333333333")
TEST_ID = UUID("44444444-4444-4444-4444-444444444444")
DEPLOYMENT_ID = UUID("55555555-5555-5555-5555-555555555555")
REQUIREMENT_ID = UUID("66666666-6666-6666-6666-666666666666")
TRACE_ID = UUID("77777777-7777-7777-7777-777777777777")
CHUNK_ID = UUID("88888888-8888-8888-8888-888888888888")


def _report() -> EmployeeContributionReport:
    return EmployeeContributionReport.model_construct(
        employee=SimpleNamespace(id=EMPLOYEE_ID, employee_code="EMP001", name="Sairaj Pankar"),
        project=SimpleNamespace(project_key="BLI"),
        scope=SimpleNamespace(kind="PROJECT", sprint_id=None, sprint_name=None),
        currently_assigned_issues=[
            SimpleNamespace(issue_id=ISSUE_ID, issue_key="BLI-12", current_status="DONE"),
        ],
        currently_assigned_issue_keys_recorded_done=["BLI-12"],
        current_sprint_context=[],
        authored_comments=[
            SimpleNamespace(comment_id=COMMENT_ID, issue_id=ISSUE_ID, issue_key="BLI-12"),
        ],
        linked_test_evidence=[
            SimpleNamespace(test_result_id=TEST_ID, issue_id=ISSUE_ID, issue_key="BLI-12", testing_status="PASSED"),
        ],
        linked_deployment_evidence=[
            SimpleNamespace(deployment_id=DEPLOYMENT_ID, issue_id=ISSUE_ID, issue_key="BLI-12", deployment_status="STAGING", environment="staging"),
        ],
        explicit_requirement_connections=[
            SimpleNamespace(
                requirement_id=REQUIREMENT_ID,
                requirement_key="BLI-REQ-002",
                requirement_statement="Provide approved inference.",
                issue_id=ISSUE_ID,
                issue_key="BLI-12",
                trace_link_id=TRACE_ID,
                trace_link_kind="IMPLEMENTED_BY_ISSUE",
            ),
        ],
        canonical_requirement_document_context=[
            SimpleNamespace(
                requirement_id=REQUIREMENT_ID,
                requirement_key="BLI-REQ-002",
                source_chunk_id=CHUNK_ID,
                document_title="BLI PRD",
            ),
        ],
        evidence_coverage=SimpleNamespace(current_assignment_issue_count=1),
        limitations=["Historical issue reassignment is not represented by the current schema."],
    )


def _source(source_id: str, source_type: EvidenceSourceType, record_id: UUID, *, chunk_id: UUID | None = None) -> EvidenceSource:
    return EvidenceSource(
        source_id=source_id,
        source_type=source_type,
        project_key="BLI",
        record_id=record_id,
        title=source_id,
        issue_key="BLI-12",
        document_id=None,
        chunk_id=chunk_id,
        chunk_index=None,
        document_type=None,
        page_number=None,
        section_title=None,
        metadata={},
        requirement_key="BLI-REQ-002" if source_type is EvidenceSourceType.REQUIREMENT else None,
    )


def _context(*, retain_raw: bool = True, truncated: bool = False) -> BoundedEvidenceContext:
    report = _report()
    sources = [_source("CONTRIB-1", EvidenceSourceType.CONTRIBUTION, EMPLOYEE_ID)]
    issues: list[object] = []
    tests: list[object] = []
    deployments: list[object] = []
    if retain_raw:
        sources.extend(
            (
                _source("ISSUE-1", EvidenceSourceType.ISSUE, ISSUE_ID),
                _source("COMMENT-1", EvidenceSourceType.COMMENT, COMMENT_ID),
                _source("TEST-1", EvidenceSourceType.TEST, TEST_ID),
                _source("DEPLOY-1", EvidenceSourceType.DEPLOYMENT, DEPLOYMENT_ID),
                _source("REQ-1", EvidenceSourceType.REQUIREMENT, REQUIREMENT_ID),
                _source("TRACE-1", EvidenceSourceType.TRACEABILITY, TRACE_ID),
                _source("DOC-1", EvidenceSourceType.DOCUMENT, CHUNK_ID, chunk_id=CHUNK_ID),
            )
        )
        issues = [SimpleNamespace(id=ISSUE_ID, issue_key="BLI-12")]
        tests = [SimpleNamespace(id=TEST_ID, issue_id=ISSUE_ID)]
        deployments = [SimpleNamespace(id=DEPLOYMENT_ID, issue_id=ISSUE_ID)]
    stats = EvidenceContextStats(
        available_issues=len(issues), included_issues=len(issues), omitted_issues=0,
        available_tests=len(tests), included_tests=len(tests), omitted_tests=0,
        available_deployments=len(deployments), included_deployments=len(deployments), omitted_deployments=0,
        available_comments=0, included_comments=0, omitted_comments=0,
        available_documents=0, included_documents=0, omitted_documents=0,
        available_sources=len(sources), included_sources=len(sources), truncated=truncated,
    )
    complete = lambda count: EvidenceCategoryCoverage(True, count, count, 0, True)
    return BoundedEvidenceContext(
        query="What has EMP001 contributed to BLI?",
        project_key="BLI",
        intent=QueryIntent.STRUCTURED,
        employee_reference="EMP001",
        sprint_reference=None,
        issues=issues,
        tests=tests,
        deployments=deployments,
        comments=[],
        documents=[],
        requirements=[],
        trace_links=[],
        sources=sources,
        stats=stats,
        warnings=["Evidence context was truncated by the input budget."] if truncated else [],
        coverage=EvidenceCoverage(
            selected_scope="EMPLOYEE_ASSIGNED",
            issues=complete(len(issues)),
            tests=complete(len(tests)),
            deployments=complete(len(deployments)),
            comments=complete(0),
            documents=EvidenceCategoryCoverage(False, 0, 0, 0, None),
            requirements=complete(0),
            trace_links=complete(0),
        ),
        employee_contribution_report=report,
    )


class EmployeeContributionNarrativeTests(unittest.TestCase):
    def setUp(self) -> None:
        self.context = _context()
        self.inventory = build_employee_contribution_fact_inventory(self.context)
        self.final_context = FormattedEvidenceContext(
            text="final budgeted evidence",
            source_ids=tuple(source.source_id for source in self.context.sources),
            truncated=False,
        )

    def _plan(self, **overrides: list[str]) -> EmployeeContributionNarrativePlan:
        payload = {section.value: [] for section in ContributionNarrativeSection}
        payload.update(overrides)
        return EmployeeContributionNarrativePlan.model_validate(payload)

    def test_inventory_is_deterministic_and_uses_only_final_context_sources(self) -> None:
        self.assertEqual(self.inventory, build_employee_contribution_fact_inventory(self.context))
        self.assertIn("assignment.issue.ISSUE-1", self.inventory.fact_ids)
        self.assertIn("activity.authored_comment.COMMENT-1", self.inventory.fact_ids)
        self.assertIn("test.linked_record.TEST-1", self.inventory.fact_ids)
        self.assertIn("deployment.linked_record.DEPLOY-1", self.inventory.fact_ids)
        self.assertIn("requirements.explicit_trace.TRACE-1", self.inventory.fact_ids)
        self.assertIn("document.canonical_context.DOC-1", self.inventory.fact_ids)
        trimmed = build_employee_contribution_fact_inventory(_context(retain_raw=False))
        self.assertNotIn("assignment.issue.ISSUE-1", trimmed.fact_ids)
        self.assertNotIn("requirements.explicit_trace.TRACE-1", trimmed.fact_ids)

    def test_selection_prompt_contains_only_internal_fact_ids_and_fixed_sections(self) -> None:
        prompt = build_employee_contribution_selection_prompt("What has EMP001 contributed?", self.inventory)
        self.assertIn("assignment.issue.ISSUE-1", prompt)
        self.assertNotIn("BLI-REQ-002", prompt)
        self.assertNotIn("CONTRIB-1", prompt)
        self.assertIn("Current Assignment", prompt)
        self.assertIn("Every field must be a list of fact IDs", prompt)

    def test_renderer_preserves_attribution_boundaries_and_exact_citations(self) -> None:
        plan = self._plan(
            current_assignment=["assignment.issue.ISSUE-1"],
            documented_activity=["activity.authored_comment.COMMENT-1"],
            test_evidence=["test.linked_record.TEST-1"],
            deployment_evidence=["deployment.linked_record.DEPLOY-1"],
            requirement_connections=["requirements.explicit_trace.TRACE-1"],
            document_context=["document.canonical_context.DOC-1"],
        )
        answer = render_employee_contribution_narrative(
            validate_employee_contribution_narrative_plan(plan, self.inventory, self.final_context),
            self.inventory,
        )
        text = answer.answer.casefold()
        self.assertIn("currently assigned to bli-12", text)
        self.assertIn("authored a recorded comment", text)
        self.assertIn("does not establish that emp001 performed testing", text)
        self.assertIn("does not establish that emp001 performed a deployment", text)
        self.assertIn("explicitly recorded implemented_by_issue relationship", text)
        self.assertIn("not evidence of employee contribution by itself", text)
        self.assertNotIn("emp001 implemented", text)
        self.assertEqual(
            [claim.source_ids for claim in answer.claims],
            [
                ["CONTRIB-1", "ISSUE-1"],
                ["CONTRIB-1", "COMMENT-1"],
                ["CONTRIB-1", "TEST-1"],
                ["CONTRIB-1", "DEPLOY-1"],
                ["CONTRIB-1", "REQ-1", "TRACE-1", "ISSUE-1"],
                ["CONTRIB-1", "DOC-1"],
            ],
        )
        self.assertTrue(validate_answer_citations(answer, self.final_context).valid)

    def test_plan_validation_fails_closed_for_unknown_duplicate_wrong_section_and_trimmed_sources(self) -> None:
        cases = (
            self._plan(current_assignment=["unknown.fact"]),
            self._plan(current_assignment=["assignment.summary", "assignment.summary"]),
            self._plan(current_assignment=["test.linked_record.TEST-1"]),
        )
        for plan in cases:
            with self.subTest(plan=plan):
                with self.assertRaises(EmployeeContributionNarrativeValidationError):
                    validate_employee_contribution_narrative_plan(plan, self.inventory, self.final_context)
        without_test = FormattedEvidenceContext("", ("CONTRIB-1",), True)
        with self.assertRaises(EmployeeContributionNarrativeValidationError):
            validate_employee_contribution_narrative_plan(
                self._plan(test_evidence=["test.linked_record.TEST-1"]),
                self.inventory,
                without_test,
            )

    def test_empty_selection_and_truncation_remain_limited_without_negative_judgment(self) -> None:
        answer = render_employee_contribution_narrative(
            validate_employee_contribution_narrative_plan(self._plan(), self.inventory, self.final_context),
            self.inventory,
        )
        validation = validate_answer_citations(answer, self.final_context)
        sufficiency = assess_evidence_sufficiency(answer, self.final_context, validation)
        self.assertEqual(sufficiency.status, EvidenceSufficiencyStatus.LIMITED)
        self.assertIn("No factual statements were selected", answer.answer)
        self.assertNotIn("poor", answer.answer.casefold())
        truncated_inventory = build_employee_contribution_fact_inventory(_context(truncated=True))
        self.assertIn(
            "Evidence context was truncated by the input budget.",
            truncated_inventory.baseline_limitations,
        )

    def test_only_actual_report_with_contribution_source_activates_special_path(self) -> None:
        self.assertTrue(has_employee_contribution_evidence(self.context))
        self.assertFalse(has_employee_contribution_evidence(SimpleNamespace(
            employee_contribution_report=_report(), sources=[]
        )))


if __name__ == "__main__":  # pragma: no cover
    unittest.main()
