import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { Sidebar } from "./sidebar";

function renderSidebarAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Sidebar />
    </MemoryRouter>,
  );
}

describe("Sidebar project context", () => {
  it.each([
    "/projects/BLI/employees/11111111-1111-4111-8111-111111111111/contributions",
    "/projects/BLI/employees/11111111-1111-4111-8111-111111111111/performance",
  ])("keeps project-scoped navigation on %s", (path) => {
    renderSidebarAt(path);

    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("href", "/projects/BLI");
    expect(screen.getByRole("link", { name: "Board" })).toHaveAttribute("href", "/projects/BLI/board");
    expect(screen.getByRole("link", { name: "AI Intelligence" })).toHaveAttribute("href", "/projects/BLI/intelligence");
  });

  it("falls back to global navigation outside a project", () => {
    renderSidebarAt("/projects");

    expect(screen.getByRole("link", { name: "Board" })).toHaveAttribute("href", "/projects");
  });
});
