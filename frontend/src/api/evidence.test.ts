import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./client", () => ({
  apiClient: { get: vi.fn() },
}));

import { apiClient } from "./client";
import {
  getEmployeeContributionReport,
  getSprintEmployeeContributionReport,
} from "./evidence";

const get = vi.mocked(apiClient.get);

describe("contribution report fetchers", () => {
  beforeEach(() => {
    get.mockResolvedValue({ data: { marker: "report" } });
  });

  it("requests the plural project-scoped /contributions endpoint", async () => {
    const result = await getEmployeeContributionReport("BLI", "emp-uuid");

    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith("/projects/BLI/employees/emp-uuid/contributions");
    expect(result).toEqual({ marker: "report" });
  });

  it("requests the plural sprint-scoped /contributions endpoint", async () => {
    await getSprintEmployeeContributionReport("BLI", "sprint-uuid", "emp-uuid");

    expect(get).toHaveBeenCalledWith(
      "/projects/BLI/sprints/sprint-uuid/employees/emp-uuid/contributions",
    );
  });

  it("never calls the older singular /contribution endpoint", async () => {
    await getEmployeeContributionReport("BLI", "emp-uuid");
    await getSprintEmployeeContributionReport("BLI", "sprint-uuid", "emp-uuid");

    for (const [url] of get.mock.calls) {
      expect(url).toMatch(/\/contributions$/);
      expect(url).not.toMatch(/\/contribution$/);
    }
  });
});
