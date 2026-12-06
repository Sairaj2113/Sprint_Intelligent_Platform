import { ArrowLeft, ClipboardList } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, useParams } from "react-router-dom";

import { ErrorState, LoadingState } from "../components/async-state";
import { useEmployeeContributionReport, useSprintEmployeeContributionReport } from "../hooks/use-evidence";
import { useProject, useProjectMembers, useProjectSprints } from "../hooks/use-projects";
import type { Sprint } from "../types/api";

type ReportScope = "PROJECT" | "SPRINT";

type ContributionScopeSelectorProps = {
  scope: ReportScope;
  onScopeChange: (scope: ReportScope) => void;
  sprints: Sprint[];
  sprintsLoading: boolean;
  sprintsUnavailable: boolean;
  selectedSprintId: string;
  onSprintChange: (sprintId: string) => void;
};

const selectClassName = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none disabled:cursor-not-allowed disabled:bg-slate-100 focus:border-sky-600 focus:ring-2 focus:ring-sky-100";

function ContributionScopeSelector({
  scope,
  onScopeChange,
  sprints,
  sprintsLoading,
  sprintsUnavailable,
  selectedSprintId,
  onSprintChange,
}: ContributionScopeSelectorProps) {
  const hasSprints = sprints.length > 0;

  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="contribution-scope-heading">
      <div className="flex items-start gap-3">
        <ClipboardList className="mt-0.5 size-5 shrink-0 text-sky-700" aria-hidden="true" />
        <div>
          <h2 id="contribution-scope-heading" className="font-semibold text-slate-950">Report scope</h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            Choose the recorded project scope or one recorded sprint. Only the selected deterministic report is requested.
          </p>
        </div>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-medium text-slate-700" htmlFor="contribution-scope">
          Scope
          <select
            id="contribution-scope"
            value={scope}
            onChange={(event) => onScopeChange(event.target.value as ReportScope)}
            className={selectClassName}
          >
            <option value="PROJECT">Project</option>
            <option value="SPRINT" disabled={!hasSprints}>Sprint</option>
          </select>
        </label>
        {scope === "SPRINT" ? (
          <label className="grid gap-1.5 text-sm font-medium text-slate-700" htmlFor="contribution-sprint">
            Sprint
            <select
              id="contribution-sprint"
              value={selectedSprintId}
              onChange={(event) => onSprintChange(event.target.value)}
              disabled={sprintsLoading || !hasSprints}
              className={selectClassName}
            >
              {sprints.map((sprint) => (
                <option key={sprint.id} value={sprint.id}>
                  {sprint.name} ({sprint.status.toLowerCase()})
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      {sprintsUnavailable ? (
        <p className="mt-3 text-sm text-amber-800">Sprint options are currently unavailable. The project report remains available.</p>
      ) : null}
      {!sprintsLoading && !sprintsUnavailable && !hasSprints ? (
        <p className="mt-3 text-sm text-slate-500">This project has no recorded sprints, so only the project scope is available.</p>
      ) : null}
    </section>
  );
}

type EmployeeContributionContentProps = {
  projectKey: string | undefined;
  employeeId: string | undefined;
};

export function EmployeeContributionPage() {
  const { projectKey, employeeId } = useParams();
  // React Router reuses this page when only the route params change. Keying the
  // content by project and employee resets scope and sprint selection, so a
  // sprint chosen in one project is never requested under another project.
  return (
    <EmployeeContributionContent
      key={`${projectKey ?? ""}/${employeeId ?? ""}`}
      projectKey={projectKey}
      employeeId={employeeId}
    />
  );
}

function EmployeeContributionContent({ projectKey, employeeId }: EmployeeContributionContentProps) {
  const [scope, setScope] = useState<ReportScope>("PROJECT");
  const [selectedSprintId, setSelectedSprintId] = useState("");
  const projectQuery = useProject(projectKey);
  const membersQuery = useProjectMembers(projectKey);
  const sprintsQuery = useProjectSprints(projectKey);

  // UX guard only: the report is requested only for a recorded project member.
  // Authorization is enforced by the backend's project-membership and
  // sprint-ownership checks, not by this client-side lookup.
  const member = membersQuery.data?.find((item) => item.employee.id === employeeId)?.employee;
  const memberEmployeeId = member?.id;

  const sprints = sprintsQuery.data ?? [];
  // Default to the first recorded sprint (API order: start date), matching the
  // employee performance page, until the user picks another.
  const activeSprintId = selectedSprintId || sprints[0]?.id || "";

  const projectReportQuery = useEmployeeContributionReport(
    scope === "PROJECT" ? projectKey : undefined,
    scope === "PROJECT" ? memberEmployeeId : undefined,
  );
  const sprintReportQuery = useSprintEmployeeContributionReport(
    scope === "SPRINT" ? projectKey : undefined,
    scope === "SPRINT" && activeSprintId ? activeSprintId : undefined,
    scope === "SPRINT" ? memberEmployeeId : undefined,
  );

  if (projectQuery.isPending || membersQuery.isPending) {
    return <LoadingState title="Loading employee contribution report" />;
  }
  if (projectQuery.isError || !projectQuery.data) {
    return <ErrorState title="Project contribution report could not be loaded" description="The project may not exist, or the backend service is unavailable." />;
  }
  if (membersQuery.isError) {
    return <ErrorState title="Project members could not be loaded" description="The contribution report cannot be scoped to a project member until project membership is available." />;
  }
  if (!member) {
    return <ErrorState title="Employee contribution report is unavailable" description="This employee is not a recorded member of this project, so no contribution report was requested." />;
  }

  const project = projectQuery.data;
  const reportQuery = scope === "PROJECT" ? projectReportQuery : sprintReportQuery;
  const awaitingSprint = scope === "SPRINT" && !activeSprintId;
  const tabClassName = ({ isActive }: { isActive: boolean }) => `inline-flex items-center border-b-2 px-1 py-3 text-sm font-medium transition ${isActive ? "border-sky-600 text-sky-700" : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"}`;

  return (
    <section className="w-full">
      <Link to={`/projects/${project.project_key}`} className="inline-flex items-center gap-2 text-sm font-medium text-sky-700 hover:text-sky-900">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to project workspace
      </Link>
      <header className="mt-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-700">Contribution report / {project.project_key}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">{member.name}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {member.employee_code}
          {member.role ? ` · ${member.role}` : ""}
          {member.department ? ` · ${member.department}` : ""}
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
          A deterministic record of current-assignment evidence. It is not a score, ranking, rating, or performance judgment.
        </p>
      </header>

      <nav className="mt-7 flex gap-5 overflow-x-auto border-b border-slate-200" aria-label="Project navigation">
        <NavLink end to={`/projects/${project.project_key}`} className={tabClassName}>Overview</NavLink>
        <NavLink to={`/projects/${project.project_key}/board`} className={tabClassName}>Board</NavLink>
        <NavLink to={`/projects/${project.project_key}/sprints`} className={tabClassName}>Sprints</NavLink>
        <NavLink to={`/projects/${project.project_key}/intelligence`} className={tabClassName}>AI Intelligence</NavLink>
        <NavLink to={`/projects/${project.project_key}/reports`} className={tabClassName}>Reports</NavLink>
      </nav>

      <ContributionScopeSelector
        scope={scope}
        onScopeChange={setScope}
        sprints={sprints}
        sprintsLoading={sprintsQuery.isPending}
        sprintsUnavailable={sprintsQuery.isError}
        selectedSprintId={activeSprintId}
        onSprintChange={setSelectedSprintId}
      />

      {awaitingSprint ? (
        <div className="mt-6"><ErrorState title="Sprint scope is unavailable" description="No recorded sprint is available to select. The project report remains available." /></div>
      ) : null}
      {!awaitingSprint && reportQuery.isLoading ? (
        <div className="mt-6"><LoadingState title="Loading recorded contribution evidence" /></div>
      ) : null}
      {!awaitingSprint && reportQuery.isError ? (
        <div className="mt-6 space-y-3">
          <ErrorState title="Employee contribution report could not be loaded" description="The report could not be retrieved. Your selected scope has not been changed." />
          <button type="button" onClick={() => void reportQuery.refetch()} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2">
            Try again
          </button>
        </div>
      ) : null}
      {!awaitingSprint && reportQuery.data ? (
        <section className="mt-6 rounded-lg border border-sky-100 bg-sky-50 px-4 py-3 text-sm text-sky-950" aria-label="Confirmed report scope">
          <span className="font-semibold">
            {reportQuery.data.scope.kind === "SPRINT" ? `Sprint: ${reportQuery.data.scope.sprint_name ?? "Recorded sprint"}` : "Project scope"}
          </span>
          <span className="ml-2 text-sky-800">{reportQuery.data.scope.definition}</span>
        </section>
      ) : null}
    </section>
  );
}
