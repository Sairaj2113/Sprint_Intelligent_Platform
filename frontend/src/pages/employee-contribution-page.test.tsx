import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(import("../api/projects"), async (importOriginal) => ({
  ...(await importOriginal()),
  getProject: vi.fn(),
  getProjectMembers: vi.fn(),
  getProjectSprints: vi.fn(),
}));
vi.mock(import("../api/evidence"), async (importOriginal) => ({
  ...(await importOriginal()),
  getEmployeeContributionReport: vi.fn(),
  getSprintEmployeeContributionReport: vi.fn(),
}));
vi.mock(import("../api/intelligence"), async (importOriginal) => ({
  ...(await importOriginal()),
  analyzeProjectIntelligence: vi.fn(),
}));

import { getEmployeeContributionReport, getSprintEmployeeContributionReport } from "../api/evidence";
import { analyzeProjectIntelligence } from "../api/intelligence";
import { getProject, getProjectMembers, getProjectSprints } from "../api/projects";
import type { EmployeeContributionReport, Project, ProjectMember, Sprint } from "../types/api";
import { EmployeeContributionPage } from "./employee-contribution-page";

const PROJECT_KEY = "BLI";
const MEMBER_ID = "11111111-1111-4111-8111-111111111111";
const NON_MEMBER_ID = "99999999-9999-4999-8999-999999999999";

const project: Project = {
  id: "p-1",
  project_key: PROJECT_KEY,
  name: "Bank Loan Intelligence",
  description: null,
  methodology: "SCRUM",
  status: "ACTIVE",
  project_lead_id: null,
  project_lead: null,
};

const members: ProjectMember[] = [
  {
    id: "pm-1",
    project_id: "p-1",
    employee_id: MEMBER_ID,
    employee: {
      id: MEMBER_ID,
      employee_code: "EMP001",
      name: "Asha Rao",
      role: "Backend Engineer",
      email: "asha@example.com",
      department: "Engineering",
      is_active: true,
    },
  },
];

function sprint(id: string, name: string, status: Sprint["status"]): Sprint {
  return { id, project_id: "p-1", name, goal: null, status, start_date: null, end_date: null, started_at: null, completed_at: null };
}

const sprints: Sprint[] = [
  sprint("sprint-1", "Foundation and Risk Model", "COMPLETED"),
  sprint("sprint-2", "Production Hardening", "ACTIVE"),
];

function report(scope: EmployeeContributionReport["scope"]): EmployeeContributionReport {
  return {
    employee: { id: MEMBER_ID, employee_code: "EMP001", name: "Asha Rao", role: "Backend Engineer", department: "Engineering" },
    project: { id: "p-1", project_key: PROJECT_KEY, name: project.name },
    scope,
    currently_assigned_issues: [],
    currently_assigned_issue_keys_recorded_done: [],
    current_sprint_context: [],
    authored_comments: [],
    linked_test_evidence: [],
    linked_deployment_evidence: [],
    explicit_requirement_connections: [],
    canonical_requirement_document_context: [],
    evidence_coverage: {
      current_assignment_issue_count: 0,
      current_assignment_issue_records_included: 0,
      authored_comment_count: 0,
      linked_test_evidence_count: 0,
      linked_deployment_evidence_count: 0,
      explicit_requirement_connection_count: 0,
      canonical_requirement_document_context_count: 0,
      count_bounded: false,
    },
    limitations: [],
  };
}

const projectReport = report({ kind: "PROJECT", sprint_id: null, sprint_name: null, definition: "Currently assigned project issues." });

function sprintReport(sprintId: string, sprintName: string) {
  return report({ kind: "SPRINT", sprint_id: sprintId, sprint_name: sprintName, definition: "Currently assigned sprint issues." });
}

function renderPage(employeeId = MEMBER_ID) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/projects/${PROJECT_KEY}/employees/${employeeId}/contributions`]}>
        <Routes>
          <Route path="projects/:projectKey/employees/:employeeId/contributions" element={<EmployeeContributionPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const fetchProjectReport = vi.mocked(getEmployeeContributionReport);
const fetchSprintReport = vi.mocked(getSprintEmployeeContributionReport);
const analyze = vi.mocked(analyzeProjectIntelligence);

beforeEach(() => {
  vi.mocked(getProject).mockResolvedValue(project);
  vi.mocked(getProjectMembers).mockResolvedValue(members);
  vi.mocked(getProjectSprints).mockResolvedValue(sprints);
  fetchProjectReport.mockResolvedValue(projectReport);
  fetchSprintReport.mockImplementation(async (_projectKey, sprintId) => {
    const match = sprints.find((item) => item.id === sprintId)!;
    return sprintReport(match.id, match.name);
  });
});

describe("EmployeeContributionPage membership guard", () => {
  it("requests the project-scoped report for a recorded project member", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { level: 1, name: "Asha Rao" })).toBeInTheDocument();
    expect(await screen.findByText("Project scope")).toBeInTheDocument();
    expect(fetchProjectReport).toHaveBeenCalledTimes(1);
    expect(fetchProjectReport).toHaveBeenCalledWith(PROJECT_KEY, MEMBER_ID);
    expect(fetchSprintReport).not.toHaveBeenCalled();
  });

  it("does not request any report for an employee who is not a recorded member", async () => {
    renderPage(NON_MEMBER_ID);

    expect(await screen.findByText("Employee contribution report is unavailable")).toBeInTheDocument();
    expect(screen.getByText(/not a recorded member of this project/)).toBeInTheDocument();
    expect(fetchProjectReport).not.toHaveBeenCalled();
    expect(fetchSprintReport).not.toHaveBeenCalled();
  });

  it("does not request any report when project membership cannot be loaded", async () => {
    vi.mocked(getProjectMembers).mockRejectedValue(new Error("network"));
    renderPage();

    expect(await screen.findByText("Project members could not be loaded")).toBeInTheDocument();
    expect(fetchProjectReport).not.toHaveBeenCalled();
    expect(fetchSprintReport).not.toHaveBeenCalled();
  });

  it("does not present the membership check as authorization", async () => {
    renderPage(NON_MEMBER_ID);

    await screen.findByText("Employee contribution report is unavailable");
    expect(screen.queryByText(/unauthori[sz]ed|access denied|permission/i)).not.toBeInTheDocument();
  });
});

describe("EmployeeContributionPage scope selection", () => {
  it("requests only the selected sprint report and switches when another sprint is chosen", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Project scope");

    await user.selectOptions(screen.getByLabelText("Scope"), "SPRINT");

    expect(await screen.findByText("Sprint: Foundation and Risk Model")).toBeInTheDocument();
    expect(fetchSprintReport).toHaveBeenLastCalledWith(PROJECT_KEY, "sprint-1", MEMBER_ID);
    expect(screen.getByLabelText("Sprint")).toHaveValue("sprint-1");

    await user.selectOptions(screen.getByLabelText("Sprint"), "sprint-2");

    expect(await screen.findByText("Sprint: Production Hardening")).toBeInTheDocument();
    expect(fetchSprintReport).toHaveBeenLastCalledWith(PROJECT_KEY, "sprint-2", MEMBER_ID);
    expect(fetchSprintReport).toHaveBeenCalledTimes(2);
    expect(fetchProjectReport).toHaveBeenCalledTimes(1);
  });

  it("returns to the project report when project scope is selected again", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Project scope");

    await user.selectOptions(screen.getByLabelText("Scope"), "SPRINT");
    await screen.findByText("Sprint: Foundation and Risk Model");
    await user.selectOptions(screen.getByLabelText("Scope"), "PROJECT");

    expect(await screen.findByText("Project scope")).toBeInTheDocument();
    expect(screen.queryByLabelText("Sprint")).not.toBeInTheDocument();
    expect(screen.queryByText("Sprint: Foundation and Risk Model")).not.toBeInTheDocument();
  });

  it("disables sprint scope when the project has no recorded sprints", async () => {
    vi.mocked(getProjectSprints).mockResolvedValue([]);
    renderPage();
    await screen.findByText("Project scope");

    expect(screen.getByRole("option", { name: "Sprint" })).toBeDisabled();
    expect(await screen.findByText(/no recorded sprints/)).toBeInTheDocument();
    expect(fetchSprintReport).not.toHaveBeenCalled();
  });

  it("keeps the project report available when sprint options fail to load", async () => {
    vi.mocked(getProjectSprints).mockRejectedValue(new Error("network"));
    renderPage();

    expect(await screen.findByText(/Sprint options are currently unavailable/)).toBeInTheDocument();
    expect(await screen.findByText("Project scope")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Sprint" })).toBeDisabled();
  });

  it("shows a retryable error when the report request fails", async () => {
    const user = userEvent.setup();
    fetchProjectReport.mockRejectedValueOnce(new Error("server"));
    renderPage();

    expect(await screen.findByText("Employee contribution report could not be loaded")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Project scope")).toBeInTheDocument();
    expect(fetchProjectReport).toHaveBeenCalledTimes(2);
  });

  it("never requests an AI narrative on load or when the scope changes", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Project scope");

    await user.selectOptions(screen.getByLabelText("Scope"), "SPRINT");
    await screen.findByText("Sprint: Foundation and Risk Model");
    await user.selectOptions(screen.getByLabelText("Sprint"), "sprint-2");
    await screen.findByText("Sprint: Production Hardening");

    await waitFor(() => expect(analyze).not.toHaveBeenCalled());
  });
});

describe("EmployeeContributionPage route parameter changes", () => {
  const SECOND_MEMBER_ID = "22222222-2222-4222-8222-222222222222";
  const OTHER_PROJECT_KEY = "RET";

  const secondMember: ProjectMember = {
    id: "pm-2",
    project_id: "p-1",
    employee_id: SECOND_MEMBER_ID,
    employee: { ...members[0].employee, id: SECOND_MEMBER_ID, employee_code: "EMP002", name: "Ben Kumar" },
  };
  const otherProject: Project = { ...project, id: "p-2", project_key: OTHER_PROJECT_KEY, name: "Retail Search" };
  const otherProjectSprints: Sprint[] = [sprint("ret-sprint-1", "Conversational Search Foundation", "COMPLETED")];

  // Navigates without remounting the routed page, as in-app links do.
  function RouteChanger() {
    const navigate = useNavigate();
    return (
      <>
        <button type="button" onClick={() => navigate(`/projects/${PROJECT_KEY}/employees/${SECOND_MEMBER_ID}/contributions`)}>
          go to second employee
        </button>
        <button type="button" onClick={() => navigate(`/projects/${OTHER_PROJECT_KEY}/employees/${MEMBER_ID}/contributions`)}>
          go to other project
        </button>
      </>
    );
  }

  function renderNavigablePage() {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[`/projects/${PROJECT_KEY}/employees/${MEMBER_ID}/contributions`]}>
          <RouteChanger />
          <Routes>
            <Route path="projects/:projectKey/employees/:employeeId/contributions" element={<EmployeeContributionPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  function reportFor(projectKey: string, employeeId: string, scope: EmployeeContributionReport["scope"]) {
    const base = report(scope);
    const code = employeeId === MEMBER_ID ? "EMP001" : "EMP002";
    return { ...base, employee: { ...base.employee, id: employeeId, employee_code: code }, project: { ...base.project, project_key: projectKey } };
  }

  beforeEach(() => {
    vi.mocked(getProject).mockImplementation(async (key) => (key === OTHER_PROJECT_KEY ? otherProject : project));
    vi.mocked(getProjectMembers).mockImplementation(async (key) => (key === OTHER_PROJECT_KEY ? members : [...members, secondMember]));
    vi.mocked(getProjectSprints).mockImplementation(async (key) => (key === OTHER_PROJECT_KEY ? otherProjectSprints : sprints));
    fetchProjectReport.mockImplementation(async (key, employeeId) =>
      reportFor(key, employeeId, { kind: "PROJECT", sprint_id: null, sprint_name: null, definition: `Project report for ${key}/${employeeId}` }),
    );
    fetchSprintReport.mockImplementation(async (key, sprintId, employeeId) => {
      const match = [...sprints, ...otherProjectSprints].find((item) => item.id === sprintId);
      return reportFor(key, employeeId, { kind: "SPRINT", sprint_id: sprintId, sprint_name: match?.name ?? null, definition: `Sprint report for ${key}/${sprintId}` });
    });
  });

  it("never presents the previous employee's report while the next employee's report loads", async () => {
    const user = userEvent.setup();
    let resolveSecond!: (value: EmployeeContributionReport) => void;
    fetchProjectReport.mockImplementation((key, employeeId) =>
      employeeId === SECOND_MEMBER_ID
        ? new Promise<EmployeeContributionReport>((resolve) => { resolveSecond = resolve; })
        : Promise.resolve(reportFor(key, employeeId, { kind: "PROJECT", sprint_id: null, sprint_name: null, definition: `Project report for ${key}/${employeeId}` })),
    );
    renderNavigablePage();
    expect(await screen.findByText(`Project report for ${PROJECT_KEY}/${MEMBER_ID}`)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "go to second employee" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Ben Kumar" })).toBeInTheDocument();
    expect(screen.queryByText(`Project report for ${PROJECT_KEY}/${MEMBER_ID}`)).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Confirmed report scope")).not.toBeInTheDocument();
    expect(screen.getByText("Loading recorded contribution evidence")).toBeInTheDocument();

    resolveSecond(reportFor(PROJECT_KEY, SECOND_MEMBER_ID, { kind: "PROJECT", sprint_id: null, sprint_name: null, definition: `Project report for ${PROJECT_KEY}/${SECOND_MEMBER_ID}` }));

    expect(await screen.findByText(`Project report for ${PROJECT_KEY}/${SECOND_MEMBER_ID}`)).toBeInTheDocument();
    expect(fetchProjectReport).toHaveBeenLastCalledWith(PROJECT_KEY, SECOND_MEMBER_ID);
  });

  it("does not carry a sprint selection from one project into another project", async () => {
    const user = userEvent.setup();
    renderNavigablePage();
    await screen.findByText(`Project report for ${PROJECT_KEY}/${MEMBER_ID}`);
    await user.selectOptions(screen.getByLabelText("Scope"), "SPRINT");
    await user.selectOptions(await screen.findByLabelText("Sprint"), "sprint-2");
    await screen.findByText(`Sprint report for ${PROJECT_KEY}/sprint-2`);

    await user.click(screen.getByRole("button", { name: "go to other project" }));

    expect(await screen.findByText(`Project report for ${OTHER_PROJECT_KEY}/${MEMBER_ID}`)).toBeInTheDocument();
    expect(screen.getByLabelText("Scope")).toHaveValue("PROJECT");
    expect(screen.queryByText(`Sprint report for ${PROJECT_KEY}/sprint-2`)).not.toBeInTheDocument();
    const otherProjectSprintIds = new Set(otherProjectSprints.map((item) => item.id));
    for (const [key, sprintId] of fetchSprintReport.mock.calls) {
      if (key === OTHER_PROJECT_KEY) {
        expect(otherProjectSprintIds).toContain(sprintId);
      }
    }
  });
});
