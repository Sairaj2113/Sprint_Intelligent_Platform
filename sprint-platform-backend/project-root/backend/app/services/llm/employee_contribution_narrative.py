"""Deterministic, attribution-safe employee-contribution narrative rendering.

The provider selects only opaque identifiers from a final-context fact
inventory.  This module owns every rendered statement and citation, so a
model cannot turn assignment or linked-record evidence into personal-action
attribution.
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Any, TYPE_CHECKING

from pydantic import BaseModel, ConfigDict, Field, StrictStr, field_validator

from app.schemas.employee_contribution_report import EmployeeContributionReport
from app.services.evidence_source_service import EvidenceSourceType
from app.services.llm.grounded_answer import GroundedAnswer, GroundedClaim

if TYPE_CHECKING:
    from app.services.evidence_context_service import BoundedEvidenceContext
    from app.services.llm.evidence_context_formatter import FormattedEvidenceContext


class ContributionNarrativeSection(str, Enum):
    CURRENT_ASSIGNMENT = "current_assignment"
    DOCUMENTED_ACTIVITY = "documented_activity"
    TEST_EVIDENCE = "test_evidence"
    DEPLOYMENT_EVIDENCE = "deployment_evidence"
    REQUIREMENT_CONNECTIONS = "requirement_connections"
    DOCUMENT_CONTEXT = "document_context"
    LIMITATIONS = "limitations"


SECTION_LABELS = {
    ContributionNarrativeSection.CURRENT_ASSIGNMENT: "Current Assignment",
    ContributionNarrativeSection.DOCUMENTED_ACTIVITY: "Documented Activity",
    ContributionNarrativeSection.TEST_EVIDENCE: "Associated Test Evidence",
    ContributionNarrativeSection.DEPLOYMENT_EVIDENCE: "Associated Deployment Evidence",
    ContributionNarrativeSection.REQUIREMENT_CONNECTIONS: "Requirement Connections",
    ContributionNarrativeSection.DOCUMENT_CONTEXT: "Document Context",
    ContributionNarrativeSection.LIMITATIONS: "Limitations",
}


class EmployeeContributionNarrativeValidationError(Exception):
    """Raised when provider-selected contribution facts are unsafe or unavailable."""


class EmployeeContributionNarrativePlan(BaseModel):
    """Strict provider output containing selections only, never factual prose."""

    model_config = ConfigDict(extra="forbid")

    current_assignment: list[StrictStr] = Field(default_factory=list)
    documented_activity: list[StrictStr] = Field(default_factory=list)
    test_evidence: list[StrictStr] = Field(default_factory=list)
    deployment_evidence: list[StrictStr] = Field(default_factory=list)
    requirement_connections: list[StrictStr] = Field(default_factory=list)
    document_context: list[StrictStr] = Field(default_factory=list)
    limitations: list[StrictStr] = Field(default_factory=list)

    @field_validator(
        "current_assignment",
        "documented_activity",
        "test_evidence",
        "deployment_evidence",
        "requirement_connections",
        "document_context",
        "limitations",
    )
    @classmethod
    def fact_ids_must_not_be_blank(cls, values: list[str]) -> list[str]:
        if any(not value.strip() for value in values):
            raise ValueError("fact IDs must not be blank")
        return values


@dataclass(frozen=True)
class EmployeeContributionNarrativeFact:
    fact_id: str
    section: ContributionNarrativeSection
    statement: str
    citation_ids: tuple[str, ...] = ()
    limitation: bool = False


@dataclass(frozen=True)
class EmployeeContributionFactInventory:
    facts: tuple[EmployeeContributionNarrativeFact, ...]
    baseline_limitations: tuple[str, ...]

    @property
    def fact_ids(self) -> tuple[str, ...]:
        return tuple(fact.fact_id for fact in self.facts)


def has_employee_contribution_evidence(context: object) -> bool:
    """Only an actual final-context Phase 14A report activates this path."""
    report = getattr(context, "employee_contribution_report", None)
    sources = getattr(context, "sources", ())
    return isinstance(report, EmployeeContributionReport) and any(
        _source_type(source) == EvidenceSourceType.CONTRIBUTION.value
        for source in sources
    )


def build_employee_contribution_fact_inventory(
    context: BoundedEvidenceContext,
) -> EmployeeContributionFactInventory:
    """Build safe selectable facts exclusively from the final budgeted context."""
    report = context.employee_contribution_report
    if not isinstance(report, EmployeeContributionReport):
        raise EmployeeContributionNarrativeValidationError(
            "Employee contribution evidence is unavailable"
        )

    sources = list(context.sources)
    source_ids = {source.source_id for source in sources}
    contribution_source = _first_source_of_type(sources, EvidenceSourceType.CONTRIBUTION)
    if contribution_source is None:
        raise EmployeeContributionNarrativeValidationError(
            "Employee contribution source is unavailable"
        )

    facts: list[EmployeeContributionNarrativeFact] = []

    def add(
        fact_id: str,
        section: ContributionNarrativeSection,
        statement: str,
        citation_ids: tuple[str, ...] = (),
        *,
        limitation: bool = False,
    ) -> None:
        if all(source_id in source_ids for source_id in citation_ids):
            facts.append(
                EmployeeContributionNarrativeFact(
                    fact_id, section, statement, citation_ids, limitation
                )
            )

    contrib = contribution_source.source_id
    employee_code = report.employee.employee_code
    coverage = report.evidence_coverage
    add(
        "assignment.summary",
        ContributionNarrativeSection.CURRENT_ASSIGNMENT,
        (
            f"The contribution report records {coverage.current_assignment_issue_count} "
            f"currently assigned issue(s) for {employee_code}; current assignment does "
            "not establish sole implementation, ownership, or employee effort."
        ),
        (contrib,),
    )
    add(
        "assignment.recorded_done_summary",
        ContributionNarrativeSection.CURRENT_ASSIGNMENT,
        (
            f"The report records {len(report.currently_assigned_issue_keys_recorded_done)} "
            "currently assigned issue(s) with status DONE; that status does not establish "
            "who completed an issue."
        ),
        (contrib,),
    )

    issue_sources = _sources_by_record(sources, EvidenceSourceType.ISSUE)
    for issue in report.currently_assigned_issues:
        issue_source = issue_sources.get(issue.issue_id)
        if issue_source is None:
            continue
        add(
            f"assignment.issue.{issue_source.source_id}",
            ContributionNarrativeSection.CURRENT_ASSIGNMENT,
            (
                f"The report records {employee_code} as currently assigned to {issue.issue_key}, "
                f"which has recorded status {_value(issue.current_status)}; this does not "
                "establish sole implementation or who completed the issue."
            ),
            (contrib, issue_source.source_id),
        )

    comment_sources = _sources_by_record(sources, EvidenceSourceType.COMMENT)
    for comment in report.authored_comments:
        comment_source = comment_sources.get(comment.comment_id)
        if comment_source is None:
            continue
        add(
            f"activity.authored_comment.{comment_source.source_id}",
            ContributionNarrativeSection.DOCUMENTED_ACTIVITY,
            (
                f"{employee_code} authored a recorded comment on {comment.issue_key}; "
                "comment authorship does not establish issue implementation or ownership."
            ),
            (contrib, comment_source.source_id),
        )

    tests_by_id = {item.id: item for item in context.tests}
    test_sources = _sources_by_record(sources, EvidenceSourceType.TEST)
    for linked in report.linked_test_evidence:
        test_source = test_sources.get(linked.test_result_id)
        test = tests_by_id.get(linked.test_result_id)
        if test_source is None or test is None:
            continue
        add(
            f"test.linked_record.{test_source.source_id}",
            ContributionNarrativeSection.TEST_EVIDENCE,
            (
                f"A test record with recorded status {_value(linked.testing_status)} is linked "
                f"to currently assigned issue {linked.issue_key}; this does not establish that "
                f"{employee_code} performed testing."
            ),
            (contrib, test_source.source_id),
        )

    deployments_by_id = {item.id: item for item in context.deployments}
    deployment_sources = _sources_by_record(sources, EvidenceSourceType.DEPLOYMENT)
    for linked in report.linked_deployment_evidence:
        deployment_source = deployment_sources.get(linked.deployment_id)
        deployment = deployments_by_id.get(linked.deployment_id)
        if deployment_source is None or deployment is None:
            continue
        descriptor = " ".join(
            value
            for value in (_value(linked.deployment_status), linked.environment)
            if value
        ).lower() or "recorded"
        add(
            f"deployment.linked_record.{deployment_source.source_id}",
            ContributionNarrativeSection.DEPLOYMENT_EVIDENCE,
            (
                f"A {descriptor} deployment record is linked to currently assigned issue "
                f"{linked.issue_key}; this does not establish that {employee_code} performed "
                "a deployment."
            ),
            (contrib, deployment_source.source_id),
        )

    requirement_sources = _sources_by_record(sources, EvidenceSourceType.REQUIREMENT)
    trace_sources = _sources_by_record(sources, EvidenceSourceType.TRACEABILITY)
    for connection in report.explicit_requirement_connections:
        requirement_source = requirement_sources.get(connection.requirement_id)
        trace_source = trace_sources.get(connection.trace_link_id)
        issue_source = issue_sources.get(connection.issue_id)
        if requirement_source is None or trace_source is None or issue_source is None:
            continue
        add(
            f"requirements.explicit_trace.{trace_source.source_id}",
            ContributionNarrativeSection.REQUIREMENT_CONNECTIONS,
            (
                f"Requirement {connection.requirement_key} has an explicitly recorded "
                f"{_value(connection.trace_link_kind)} relationship to {connection.issue_key}; "
                "this relationship does not establish employee ownership or implementation completeness."
            ),
            (contrib, requirement_source.source_id, trace_source.source_id, issue_source.source_id),
        )

    document_sources = _sources_by_chunk(sources)
    for canonical in report.canonical_requirement_document_context:
        document_source = document_sources.get(canonical.source_chunk_id)
        if document_source is None:
            continue
        add(
            f"document.canonical_context.{document_source.source_id}",
            ContributionNarrativeSection.DOCUMENT_CONTEXT,
            (
                f"{canonical.document_title} is the canonical document source retained for "
                f"requirement {canonical.requirement_key}; document context is not evidence "
                "of employee contribution by itself."
            ),
            (contrib, document_source.source_id),
        )

    limitations = _deduplicate([*report.limitations, *getattr(context, "warnings", [])])
    for index, limitation in enumerate(limitations, start=1):
        add(
            f"limitation.{index}",
            ContributionNarrativeSection.LIMITATIONS,
            limitation,
            limitation=True,
        )
    return EmployeeContributionFactInventory(tuple(facts), tuple(limitations))


def validate_employee_contribution_narrative_plan(
    plan: EmployeeContributionNarrativePlan,
    inventory: EmployeeContributionFactInventory,
    final_context: FormattedEvidenceContext,
) -> tuple[EmployeeContributionNarrativeFact, ...]:
    """Fail closed unless every selected fact remains available and correctly placed."""
    facts_by_id = {fact.fact_id: fact for fact in inventory.facts}
    selected: list[EmployeeContributionNarrativeFact] = []
    seen: set[str] = set()
    for section in ContributionNarrativeSection:
        for fact_id in getattr(plan, section.value):
            if fact_id in seen:
                raise EmployeeContributionNarrativeValidationError(
                    "Duplicate contribution fact selection"
                )
            seen.add(fact_id)
            fact = facts_by_id.get(fact_id)
            if fact is None or fact.section is not section:
                raise EmployeeContributionNarrativeValidationError(
                    "Unknown or invalid contribution fact selection"
                )
            if any(source_id not in final_context.source_ids for source_id in fact.citation_ids):
                raise EmployeeContributionNarrativeValidationError(
                    "Contribution fact cites evidence unavailable from final context"
                )
            selected.append(fact)
    return tuple(selected)


def render_employee_contribution_narrative(
    selected_facts: tuple[EmployeeContributionNarrativeFact, ...],
    inventory: EmployeeContributionFactInventory,
) -> GroundedAnswer:
    """Render backend-owned factual prose and exact citations in fixed order."""
    facts_by_section = {section: [] for section in ContributionNarrativeSection}
    for fact in selected_facts:
        facts_by_section[fact.section].append(fact)

    lines: list[str] = []
    claims: list[GroundedClaim] = []
    for section in ContributionNarrativeSection:
        lines.append(SECTION_LABELS[section])
        section_facts = facts_by_section[section]
        if section is ContributionNarrativeSection.LIMITATIONS:
            rendered_limitations = _deduplicate(
                [*inventory.baseline_limitations, *[fact.statement for fact in section_facts]]
            )
            if rendered_limitations:
                lines.extend(f"- {limitation}" for limitation in rendered_limitations)
            else:
                lines.append("- No additional deterministic limitations are recorded.")
            lines.append("")
            continue
        if section_facts:
            for fact in section_facts:
                lines.append(f"- {fact.statement}")
                claims.append(
                    GroundedClaim(
                        statement=fact.statement,
                        source_ids=list(fact.citation_ids),
                    )
                )
        else:
            lines.append("- No factual statements were selected from the supplied evidence.")
        lines.append("")

    limitations = _deduplicate(
        [
            *inventory.baseline_limitations,
            *[fact.statement for fact in facts_by_section[ContributionNarrativeSection.LIMITATIONS]],
        ]
    )
    return GroundedAnswer(
        answer="\n".join(lines).strip(), claims=claims, limitations=list(limitations)
    )


def build_employee_contribution_selection_prompt(
    question: str,
    inventory: EmployeeContributionFactInventory,
) -> str:
    """Return a closed fact-selection prompt with no factual prose or citations."""
    lines = [
        "QUESTION",
        "",
        question,
        "",
        "SAFE CONTRIBUTION FACT INVENTORY",
        "Select only fact IDs from this inventory. Do not write factual prose, source IDs, citations, metrics, or limitations.",
    ]
    for section in ContributionNarrativeSection:
        lines.extend(("", SECTION_LABELS[section]))
        section_facts = [fact for fact in inventory.facts if fact.section is section]
        if section_facts:
            lines.extend(f"- {fact.fact_id}" for fact in section_facts)
        else:
            lines.append("- No selectable facts.")
    fields = ", ".join(section.value for section in ContributionNarrativeSection)
    lines.extend(
        (
            "",
            "OUTPUT REQUIREMENTS",
            f"Return JSON only, with exactly the fields {fields}.",
            "Every field must be a list of fact IDs from the matching inventory section. Do not repeat a fact ID. Empty lists are allowed.",
            "Required JSON shape:",
            "{",
            '  "current_assignment": [],',
            '  "documented_activity": [],',
            '  "test_evidence": [],',
            '  "deployment_evidence": [],',
            '  "requirement_connections": [],',
            '  "document_context": [],',
            '  "limitations": []',
            "}",
        )
    )
    return "\n".join(lines)


def _first_source_of_type(sources: list[Any], source_type: EvidenceSourceType) -> Any | None:
    return next((source for source in sources if _source_type(source) == source_type.value), None)


def _sources_by_record(sources: list[Any], source_type: EvidenceSourceType) -> dict[object, Any]:
    return {
        source.record_id: source
        for source in sources
        if _source_type(source) == source_type.value
    }


def _sources_by_chunk(sources: list[Any]) -> dict[object, Any]:
    return {
        source.chunk_id: source
        for source in sources
        if _source_type(source) == EvidenceSourceType.DOCUMENT.value and source.chunk_id is not None
    }


def _source_type(source: Any) -> str:
    value = getattr(source, "source_type", None)
    raw = getattr(value, "value", value)
    return raw if isinstance(raw, str) else ""


def _value(value: object) -> str:
    raw = getattr(value, "value", value)
    return str(raw) if raw is not None else ""


def _deduplicate(values: list[object]) -> tuple[str, ...]:
    return tuple(
        dict.fromkeys(str(value) for value in values if isinstance(value, str) and value.strip())
    )
