import { describe, expect, it } from "vitest";
import { dailyUpdateState, indiaClock, reminderWhatsApp } from "../execution-reminders";
import type { DaySubmission } from "../execution-field";
import type { Leave, WorkloadSettings } from "../workload";
const settings: WorkloadSettings = {
  csHigh: null,
  csOver: null,
  execHigh: null,
  execOver: null,
  nonWorkingDays: [0, 6],
  holidays: [],
  holidayNames: {},
};
const date = "2026-12-31";
const after = new Date("2026-12-31T11:30:00Z");
const state = (
  submissions: DaySubmission[] = [],
  leaves: Leave[] = [],
  rules = settings,
  now = after,
  d = date,
) => dailyUpdateState("e1", d, submissions, leaves, rules, now);
describe("Execution daily-update reminders", () => {
  it("reminds even when no activity has been entered", () => expect(state()).toBe("pending"));
  it("starts at 5 PM India time, not before", () => {
    expect(state([], [], settings, new Date("2026-12-31T11:29:00Z"))).toBe("due-later");
    expect(state([], [], settings, new Date("2026-12-31T10:30:00Z"))).toBe("due-later");
    expect(state()).toBe("pending");
  });
  it("uses the India date across UTC midnight", () =>
    expect(indiaClock(new Date("2026-12-30T19:00:00Z")).date).toBe(date));
  it("clears when this engineer submits for this date", () =>
    expect(state([{ engineer_id: "e1", work_date: date } as DaySubmission])).toBe("submitted"));
  it("does not clear for another engineer or date", () =>
    expect(
      state([
        { engineer_id: "e2", work_date: date },
        { engineer_id: "e1", work_date: "2026-12-30" },
      ] as DaySubmission[]),
    ).toBe("pending"));
  it("excludes configured holidays", () =>
    expect(state([], [], { ...settings, holidays: [date] })).toBe("not-required"));
  it("excludes configured off days", () =>
    expect(state([], [], settings, after, "2026-12-26")).toBe("not-required"));
  const leave: Leave = {
    id: "l1",
    personId: "e1",
    start: date,
    end: date,
    reason: "Annual leave",
    note: "",
    status: "approved",
  };
  it("excludes approved leave", () => expect(state([], [leave])).toBe("not-required"));
  it("does not exclude unapproved leave", () =>
    expect(state([], [{ ...leave, status: "pending" }])).toBe("pending"));
  it("still reminds approved WFH engineers", () =>
    expect(state([], [leave, { ...leave, id: "w1", reason: "Work From Home" }])).toBe("pending"));
  it("does not remind for a future working date", () =>
    expect(state([], [], settings, after, "2027-01-01")).toBe("future"));
  it("creates a manual WhatsApp link with the engineer, date and portal", () => {
    const url = reminderWhatsApp("98765 43210", "Engineer", date, "https://portal.example", "e1");
    expect(url).toContain("https://wa.me/919876543210?text=");
    expect(decodeURIComponent(url || "")).toContain(
      "https://portal.example/execution?tab=daily&date=2026-12-31&engineer=e1&action=review",
    );
  });
  it("does not invent a phone number when missing", () =>
    expect(reminderWhatsApp("", "Engineer", date, "https://portal.example", "e1")).toBeNull());
});
