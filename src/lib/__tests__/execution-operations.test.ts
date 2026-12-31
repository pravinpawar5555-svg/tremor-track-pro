import { describe, it, expect } from "vitest";
import { blankJob } from "../execution";
import {
  equipmentProgress,
  operationMatches,
  operationRows,
  operationStage,
  weeklyCompletions,
} from "../execution-operations";
const job = () => ({ ...blankJob("test"), id: "j1" });
describe("Execution operations control center", () => {
  it("counts every team member as assigned, including tertiary members", () => {
    expect(operationMatches({ ...job(), engineerIds: ["e3"] }, "unassigned", "2026-12-31")).toBe(
      false,
    );
    expect(operationMatches(job(), "unassigned", "2026-12-31")).toBe(true);
  });
  it("does not report missing targets as zero percent", () => {
    expect(equipmentProgress([job()]).percent).toBeNull();
  });
  it("caps progress per job and excludes unplanned equipment from percent", () => {
    const p = equipmentProgress([
      { ...job(), plannedSensors: 10, sensorsInstalled: 20 },
      { ...job(), plannedMachines: 10, machinesCovered: 5 },
      { ...job(), sensorsInstalled: 100 },
    ]);
    expect(p.percent).toBe(75);
    expect(p.sensors).toBe(120);
  });
  it("uses existing ready-to-close rules in exclusive pipeline stages", () => {
    expect(
      operationStage({
        ...job(),
        status: "in_progress",
        sensorsInstalled: 1,
        machinesCovered: 1,
        configuration: "yes",
      }),
    ).toBe("ready");
    expect(operationStage({ ...job(), status: "on_hold" })).toBe("pending");
  });
  it("never counts completed or cancelled work as overdue", () => {
    for (const status of ["completed", "cancelled"] as const)
      expect(
        operationMatches({ ...job(), status, plannedEnd: "2026-12-01" }, "overdue", "2026-12-31"),
      ).toBe(false);
    expect(
      operationMatches(
        { ...job(), status: "scheduled", plannedEnd: "2026-12-30" },
        "overdue",
        "2026-12-31",
      ),
    ).toBe(true);
  });
  it("keeps not-applicable checks out of pending gaps", () => {
    const j = { ...job(), configuration: "na", kickoff: "na", aip: "na" } as ReturnType<typeof job>;
    expect(operationMatches(j, "configuration", "2026-12-31")).toBe(false);
    expect(operationMatches(j, "kickoff", "2026-12-31")).toBe(false);
    expect(operationMatches(j, "aip", "2026-12-31")).toBe(false);
  });
  it("weekly charts and drilldowns use completion dates, not planned dates", () => {
    const j = {
      ...job(),
      status: "completed" as const,
      plannedStart: "2026-11-01",
      completedAt: "2026-12-29T10:00:00Z",
    };
    expect(weeklyCompletions([j], "2026-12-31")[3]?.jobs).toEqual([j]);
    expect(operationRows([j], "completed", "2026-12-31", "2026-12-28", "2027-01-03")).toEqual([j]);
  });
  it("undated records are excluded from dated commitment drilldowns", () => {
    expect(operationRows([job()], "all", "2026-12-31", "2026-12-31", "2027-01-06")).toEqual([]);
  });
  it("stage drilldowns do not include ready jobs in ongoing counts", () => {
    const j = {
      ...job(),
      status: "in_progress" as const,
      sensorsInstalled: 1,
      machinesCovered: 1,
      configuration: "yes" as const,
    };
    expect(operationMatches(j, "in_progress", "2026-12-31")).toBe(false);
    expect(operationMatches(j, "ready", "2026-12-31")).toBe(true);
  });
});
