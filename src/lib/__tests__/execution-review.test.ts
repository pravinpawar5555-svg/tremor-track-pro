import { describe, expect, it } from "vitest";
import { buildExecutionReview, reviewRange, reviewRangeError } from "../execution-review";
import { blankActivity } from "../execution-field";
import { blankJob, blankSiteVisit, type ExecEngineer } from "../execution";
import type { WorkloadSettings } from "../workload";
const settings: WorkloadSettings = {
  csHigh: null,
  csOver: null,
  execHigh: null,
  execOver: null,
  nonWorkingDays: [0, 6],
  holidays: ["2026-12-29"],
  holidayNames: { "2026-12-29": "Holiday" },
};
const engineer = (id: string): ExecEngineer => ({
  id,
  name: id,
  employeeId: id,
  email: "",
  mobile: "",
  branch: "",
  role: "engineer",
  status: "active",
  linkedUserId: id,
});
const base = () => ({
  from: "2026-12-28",
  to: "2026-12-31",
  engineer: "all",
  engineers: [engineer("e1"), engineer("e2")],
  activities: [],
  visits: [],
  jobs: [],
  updates: [],
  submissions: [],
  leaves: [],
  settings,
  now: new Date("2026-12-31T12:00:00Z"),
});
describe("Execution meeting review", () => {
  it("uses Monday to Sunday for weekly review", () => {
    expect(reviewRange("week", "2026-12-31")).toEqual(["2026-12-28", "2027-01-03"]);
    expect(reviewRange("last_week", "2026-12-31")).toEqual(["2026-12-21", "2026-12-27"]);
  });
  it("uses complete monthly periods including leap February", () => {
    expect(reviewRange("month", "2028-02-10")).toEqual(["2028-02-01", "2028-02-29"]);
    expect(reviewRange("last_month", "2027-01-10")).toEqual(["2026-12-01", "2026-12-31"]);
  });
  it("uses calendar quarters across a year boundary", () => {
    expect(reviewRange("quarter", "2026-12-31")).toEqual(["2026-10-01", "2026-12-31"]);
    expect(reviewRange("last_quarter", "2027-01-03")).toEqual(["2026-10-01", "2026-12-31"]);
  });
  it("keeps valid custom dates and rejects invalid or reversed dates", () => {
    expect(reviewRange("custom", "2026-12-31", "2026-11-10", "2026-12-20")).toEqual([
      "2026-11-10",
      "2026-12-20",
    ]);
    expect(reviewRangeError("2026-02-30", "2026-03-01")).not.toBe("");
    expect(reviewRangeError("2026-12-31", "2026-12-01")).not.toBe("");
    expect(reviewRangeError("2026-01-01", "2026-12-31")).toBe("");
    expect(reviewRangeError("2026-01-01", "2027-01-02")).not.toBe("");
  });
  it("shows note-only submissions without inventing office work", () => {
    const r = buildExecutionReview({
      ...base(),
      submissions: [
        {
          id: "s",
          engineer_id: "e1",
          work_date: "2026-12-28",
          note: "Full work update",
          submitted_at: "2026-12-28T12:00:00Z",
        },
      ],
    });
    expect(r.submissions[0]?.note).toBe("Full work update");
    expect(r.summaries[0]?.submitted).toBe(1);
    expect(r.summaries[0]?.office).toBe(0);
    expect(r.summaries[0]?.missing).toBe(2);
  });
  it("counts distinct work days and mixed locations once per engineer", () => {
    const a = {
      ...blankActivity("2026-12-28", "e1"),
      id: "a",
      planned_work: "work",
      location_type: "site" as const,
    };
    const r = buildExecutionReview({
      ...base(),
      activities: [a, { ...a, id: "b", location_type: "travel" }],
    });
    expect(r.summaries[0]?.site).toBe(1);
    expect(r.summaries[0]?.travel).toBe(0);
    expect(r.summaries[0]?.entries).toBe(2);
  });
  it("excludes holidays, off days and approved leave from missing updates, but not WFH", () => {
    const r = buildExecutionReview({
      ...base(),
      leaves: [
        {
          id: "l",
          personId: "e1",
          start: "2026-12-28",
          end: "2026-12-28",
          reason: "Leave",
          note: "",
          status: "approved",
        },
        {
          id: "w",
          personId: "e1",
          start: "2026-12-30",
          end: "2026-12-30",
          reason: "Work From Home",
          note: "",
          status: "approved",
        },
      ],
    });
    expect(r.summaries[0]?.missing).toBe(2);
    expect(r.summaries[0]?.leave).toBe(1);
    expect(r.summaries[0]?.wfh).toBe(1);
    expect(r.summaries[0]?.holiday).toBe(1);
  });
  it("does not call today's update missing before 5 PM India time", () => {
    const r = buildExecutionReview({ ...base(), now: new Date("2026-12-31T11:29:00Z") });
    expect(r.summaries[0]?.missing).toBe(2);
    expect(r.summaries[0]?.awaiting).toBe(1);
  });
  it("counts shared visit outputs once and never adds lifetime job totals", () => {
    const v = {
      ...blankSiteVisit("2026-12-28", "e1", "test"),
      id: "v",
      engineerIds: ["e1", "e2"],
      sensorsInstalled: 5,
      machinesCovered: 3,
    };
    const j = {
      ...blankJob("test"),
      id: "j",
      engineerIds: ["e1"],
      assignedEngineerId: "e1",
      plannedStart: "2026-12-28",
      plannedEnd: "2026-12-28",
      sensorsInstalled: 100,
    };
    const r = buildExecutionReview({
      ...base(),
      visits: [
        v,
        { ...v, id: "outside", visitDate: "2026-12-01" },
        { ...v, id: "archived", archived: true },
      ],
      jobs: [j],
    });
    expect(r.outputs.installed).toBe(5);
    expect(r.outputs.machines).toBe(3);
    expect(r.visits).toHaveLength(1);
  });
  it("keeps selected engineer rows separate", () => {
    const r = buildExecutionReview({
      ...base(),
      engineer: "e1",
      activities: [{ ...blankActivity("2026-12-28", "e2"), id: "a", planned_work: "other" }],
      submissions: [
        {
          id: "s",
          engineer_id: "e2",
          work_date: "2026-12-28",
          note: "other",
          submitted_at: "2026-12-28T12:00:00Z",
        },
      ],
    });
    expect(r.engineers.map((e) => e.id)).toEqual(["e1"]);
    expect(r.entries).toHaveLength(0);
    expect(r.submissions).toHaveLength(0);
  });
  it("counts only completed jobs finished in the selected period", () => {
    const j = {
      ...blankJob("test"),
      id: "j",
      assignedEngineerId: "e1",
      status: "completed" as const,
      plannedStart: "2026-12-01",
      plannedEnd: "2026-12-31",
      completedAt: "2026-12-30T12:00:00Z",
    };
    const r = buildExecutionReview({
      ...base(),
      jobs: [j, { ...j, id: "old", completedAt: "2026-12-01T12:00:00Z" }],
    });
    expect(r.completedJobs).toBe(1);
    expect(r.jobs).toHaveLength(2);
  });
  it("ignores future days in totals without losing future-date register rows", () => {
    const r = buildExecutionReview({ ...base(), to: "2027-01-03" });
    expect(r.summaries[0]?.missing).toBe(3);
    expect(r.daily.filter((d) => d.state === "future")).toHaveLength(2);
  });
});
