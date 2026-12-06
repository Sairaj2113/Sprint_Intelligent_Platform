import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(import("../api/projects"), async (importOriginal) => ({
  ...(await importOriginal()),
  getProject: vi.fn(),
  getProjectMembers: vi.fn(),
}));
vi.mock(import("../api/evidence"), async (importOriginal) => ({
  ...(await importOriginal()),
  getProjectKpis: vi.fn(),
  getProjectWorkflow: vi.fn(),
  getEmployeeContribution: vi.fn(),
}));

import { getEmployeeContribution, getProjectKpis, getProjectWorkflow } from "../api/evidence";
import { getProject, getProjectMembers } from "../api/projects";
import type { EmployeeContributionEvidence, Project, ProjectMember } from "../types/api";
import { ProjectWorkspacePage } from "./project-workspace-page";

const PROJECT_KEY = "BLI";
const FIRST_MEMBER_ID = "11111111-1111-4111-8111-111111111111";
const SECOND_MEMBER_ID = "22222222-2222-4222-8222-222222222222";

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

function member(employeeId: string, code: string, name: string): ProjectMember {
  return {
    id: `pm-${code}`,
    project_id: "p-1",
    employee_id: employeeId,
    employee: { id: employeeId, employee_code: code, name, role: null, email: `${code}@example.com`, department: null, is_active: true },
  };
}

function contributionEvidence(employeeId: string): EmployeeContributionEvidence {
  return {
    employee_id: employeeId,
    employee_code: "EMP",
    employee_name: "Employee",
    project_id: "p-1",
    project_key: PROJECT_KEY,
    project_name: project.name,
    sprint_id: null,
    sprint_name: null,
    summary: {
      employee_id: employeeId,
      assigned_issues: 0,
      completed_issues: 0,
      assigned_story_points: 0,
      completed_story_points: 0,
      assigned_bugs: 0,
      resolved_bugs: 0,
      issues_reaching_testing: 0,
      issues_deployed: 0,
      issues_commented_on: 0,
      reopen_count: 0,
      average_cycle_time_hours: null,
      average_development_time_hours: null,
      average_review_time_hours: null,
      average_testing_time_hours: null,
    },
    issues: [],
  };
}

beforeEach(() => {
  vi.mocked(getProject).mockResolvedValue(project);
  vi.mocked(getProjectMembers).mockResolvedValue([
    member(FIRST_MEMBER_ID, "EMP001", "Asha Rao"),
    member(SECOND_MEMBER_ID, "EMP002", "Ben Kumar"),
  ]);
  // KPI and workflow panels are not under test; leave them loading.
  vi.mocked(getProjectKpis).mockReturnValue(new Promise(() => {}));
  vi.mocked(getProjectWorkflow).mockReturnValue(new Promise(() => {}));
  vi.mocked(getEmployeeContribution).mockImplementation(async (_projectKey, employeeId) => contributionEvidence(employeeId));
});

describe("ProjectWorkspacePage contribution report link", () => {
  it("links the selected member to their project-scoped contribution report", async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[`/projects/${PROJECT_KEY}`]}>
          <Routes>
            <Route path="projects/:projectKey" element={<ProjectWorkspacePage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await user.click(await screen.findByRole("button", { name: /Ben Kumar/ }));

    expect(await screen.findByRole("link", { name: "View contribution report" })).toHaveAttribute(
      "href",
      `/projects/${PROJECT_KEY}/employees/${SECOND_MEMBER_ID}/contributions`,
    );
    expect(screen.getByRole("link", { name: "View performance report" })).toHaveAttribute(
      "href",
      `/projects/${PROJECT_KEY}/employees/${SECOND_MEMBER_ID}/performance`,
    );
  });
});
