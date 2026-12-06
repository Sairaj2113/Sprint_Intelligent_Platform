"""API schemas for deterministic intelligence-query classification."""

from __future__ import annotations

from pydantic import BaseModel

from app.models import DocumentType
from app.services.query_intent_service import QueryIntent


class QueryIntentRequest(BaseModel):
    query: str


class QueryIntentResponse(BaseModel):
    query: str
    intent: QueryIntent
    needs_structured_evidence: bool
    needs_document_evidence: bool
    employee_reference: str | None
    sprint_reference: str | None
    sprint_references: list[str]
    multi_sprint_comparison: bool
    document_types: list[DocumentType]
    matched_signals: list[str]
    requires_complete_evidence: bool
    required_evidence_categories: list[str]
    needs_employee_performance_evidence: bool = False
    needs_employee_contribution_evidence: bool = False
