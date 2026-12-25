import { describe, it, expect } from "vitest";
import {
  activityError,
  fieldEngineerFor,
  blankActivity,
  carriedActivity,
  dailyEntries,
  historyRange,
  nextWorkingDate,
  plannerDay,
  visitOutputFields,
  visitWhatsApp,
} from "../execution-field";
import type { ExecJob, ExecSiteVisit } from "../execution";
const settings = {
  csHigh: null,
  csOver: null,
  execHigh: null,
  execOver: null,
  nonWorkingDays: [0, 6],
  holidays: ["2026-12-28"],
  holidayNames: { "2026-12-28": "Holiday" },
};
const a = {
  ...blankActivity("2026-12-25", "engineer-1"),
  id: "a1",
  planned_work: "Configure dashboard",
};
const job = {
  id: "job-1",
  engineerIds: ["engineer-1"],
  assignedEngineerId: "engineer-1",
  secondaryEngineerId: "",
  status: "scheduled",
  plannedStart: "2026-12-25",
  plannedEnd: "2026-12-25",
  plantName: "Plant",
} as ExecJob;
const visit = {
  id: "v1",
  engineerIds: ["engineer-1"],
  visitDate: "2026-12-25",
  relatedJobId: "job-1",
  outcome: "completed",
  archived: false,
  visitType: "installation",
  sensorsInstalled: 4,
  sensorsCollected: 0,
  sensorsDelivered: 0,
} as ExecSiteVisit;
describe("Execution daily field-service rules", () => {
  it("selects the authenticated engineer even when the portal person ID differs", () => {
    const team = [
      { id: "wrong", linkedUserId: "someone-else" },
      { id: "exec-1", linkedUserId: "auth-1" },
    ];
    expect(fieldEngineerFor(team, "auth-1", "person-1")?.id).toBe("exec-1");
    expect(fieldEngineerFor(team, "unknown", "person-1")).toBeUndefined();
  });
  it("requires actual output before completing an activity", () => {
    expect(activityError({ ...a, status: "completed" })).toBe(
      "Completed activities require actual output.",
    );
    expect(
      activityError({ ...a, status: "completed", actual_output: "Configured 4 sensors" }),
    ).toBeNull();
  });
  it("keeps original date and identity when carrying unresolved work", () => {
    const next = carriedActivity(a, "2026-12-29");
    expect(next.id).toBe(a.id);
    expect(next.original_date).toBe("2026-12-25");
    expect(next.activity_date).toBe("2026-12-29");
    expect(next.status).toBe("rescheduled");
    expect(() => carriedActivity({ ...a, status: "completed" }, "2026-12-29")).toThrow(
      "Completed work",
    );
  });
  it("proposes the next working date excluding weekends and holidays", () =>
    expect(nextWorkingDate("2026-12-25", settings)).toBe("2026-12-29"));
  it("rejects reversed optional times", () =>
    expect(activityError({ ...a, start_time: "15:00", end_time: "09:00" })).toBe(
      "End time must follow start time.",
    ));
  it("reuses linked visits instead of adding a duplicate job placeholder", () => {
    const rows = dailyEntries("2026-12-25", [], [visit], [job], []);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.source).toBe("visit");
  });
  it("reuses linked activities instead of adding another job placeholder", () => {
    const rows = dailyEntries("2026-12-25", [{ ...a, related_job_id: "job-1" }], [], [job], []);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.source).toBe("activity");
  });
  it("shows independent office work even without a job", () => {
    const rows = dailyEntries("2026-12-25", [a], [], [], []);
    expect(plannerDay("engineer-1", "2026-12-25", rows, [], settings).label).toBe("Office");
    expect(plannerDay("engineer-2", "2026-12-25", rows, [], settings).label).toBe("Unplanned");
  });
  it("warns about overlapping site assignments", () => {
    const rows = dailyEntries(
      "2026-12-25",
      [],
      [visit, { ...visit, id: "v2", relatedJobId: "" }],
      [],
      [],
    );
    expect(plannerDay("engineer-1", "2026-12-25", rows, [], settings).overlap).toBe(true);
  });
  it("holiday overrides approved leave", () =>
    expect(
      plannerDay(
        "engineer-1",
        "2026-12-28",
        [],
        [
          {
            id: "leave",
            personId: "engineer-1",
            start: "2026-12-28",
            end: "2026-12-28",
            reason: "Leave",
            note: "",
            status: "approved",
          },
        ],
        settings,
      ).label,
    ).toBe("Holiday"));
  it("uses Monday through Sunday report windows", () =>
    expect(historyRange("week", "2026-12-25")).toEqual(["2026-12-21", "2026-12-27"]));
  it("shows relevant output fields by visit type and formats WhatsApp output", () => {
    expect(visitOutputFields("installation")).toEqual([
      "machinesCovered",
      "sensorsInstalled",
      "gatewaysInstalled",
    ]);
    expect(visitOutputFields("sensor_collection")).not.toContain("gatewaysInstalled");
    expect(visitWhatsApp(visit, "Plant", "Engineer")).toContain("Sensors installed: 4");
  });
});
