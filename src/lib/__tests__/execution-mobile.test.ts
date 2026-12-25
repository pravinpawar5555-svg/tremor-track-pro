import { executionJobType } from "../execution";
import { describe, it, expect } from "vitest";
import {
  sortMobileWork,
  dailyWhatsApp,
  callActivity,
  mobileStatusMatches,
  newChatAlert,
} from "../execution-mobile";
import { blankActivity, activityEntries, type WorkEntry } from "../execution-field";
const row = (id: string, status: string, date = "2026-12-25") =>
  ({
    ...activityEntries([
      {
        ...blankActivity(date, "e1"),
        id,
        planned_work: "Configure sensors",
        customer_name: "Factory",
      },
    ])[0],
    status,
  }) as WorkEntry;
describe("Execution phone work rules", () => {
  it("sorts blocked and overdue first, then in-progress, planned and completed", () => {
    const work = [
      row("done", "completed"),
      row("plan", "planned"),
      row("active", "in_progress"),
      row("blocked", "pending"),
      row("old", "planned", "2026-12-24"),
    ];
    expect(sortMobileWork(work, "2026-12-25").map((e) => e.sourceId)).toEqual([
      "old",
      "blocked",
      "active",
      "plan",
      "done",
    ]);
    expect(work[0]?.sourceId).toBe("done");
  });
  it("builds daily summaries from actual outputs and unfinished next actions without marking them complete", () => {
    const work = [
      { ...row("done", "completed"), output: "Installed 4 sensors" },
      { ...row("pending", "pending"), pending: "Awaiting machine details", next: "Call tomorrow" },
    ];
    const text = dailyWhatsApp(work, "2026-12-25", "Engineer", (e) => e.customer);
    expect(text).toContain("2 activities · 1 completed · 1 unfinished");
    expect(text).toContain("Output: Installed 4 sensors");
    expect(text).toContain("Pending: Awaiting machine details");
    expect(text).toContain("Next: Call tomorrow");
    expect(work[1]?.status).toBe("pending");
  });
  it("records a call in the same daily activity, keeping follow-up and customer identity", () => {
    const a = {
      ...blankActivity("2026-12-25", "e1"),
      id: "same-id",
      activity_type: "customer_call",
      plant_id: "plant1",
      follow_up_date: "2026-12-26",
    };
    const saved = callActivity(a, {
      person: "Site manager",
      phone: "+91 12345",
      purpose: "Confirm installation",
      outcome: "Visit confirmed",
    });
    expect(saved.id).toBe("same-id");
    expect(saved.plant_id).toBe("plant1");
    expect(saved.follow_up_date).toBe("2026-12-26");
    expect(saved.planned_work).toBe(
      "Confirm installation\nContact: Site manager\nPhone: +91 12345",
    );
    expect(saved.actual_output).toBe("Call outcome: Visit confirmed");
  });
});

it("Pending includes blocked, on-hold and rescheduled work, not completed work", () => {
  expect(mobileStatusMatches("rescheduled", "pending")).toBe(true);
  expect(mobileStatusMatches("on_hold", "pending")).toBe(true);
  expect(mobileStatusMatches("pending", "pending")).toBe(true);
  expect(mobileStatusMatches("completed", "pending")).toBe(false);
});
it("does not replay loaded historical chats as new alerts", () => {
  expect(newChatAlert(undefined, 14, false)).toBe(false);
  expect(newChatAlert(undefined, 14, true)).toBe(false);
  expect(newChatAlert(14, 14, true)).toBe(false);
  expect(newChatAlert(14, 15, true)).toBe(true);
  expect(newChatAlert(0, 1, true)).toBe(true);
});

it("preserves all six supported job types when reading saved jobs", () => {
  for (const type of [
    "demo",
    "order",
    "troubleshooting",
    "demo_removal",
    "site_survey",
    "technical_support",
  ])
    expect(executionJobType(type)).toBe(type);
  expect(executionJobType("unknown")).toBe("demo");
});
