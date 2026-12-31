import {
  historyEntries,
  historyRange,
  plannerDay,
  shiftDate,
  type FieldActivity,
  type DaySubmission,
} from "./execution-field";
import { dailyUpdateState, indiaClock } from "./execution-reminders";
import {
  jobEngineerIds,
  type ExecEngineer,
  type ExecJob,
  type ExecSiteVisit,
  type ExecUpdate,
} from "./execution";
import type { Leave, WorkloadSettings } from "./workload";

export const reviewPresets = [
  ["week", "This week"],
  ["last_week", "Last week"],
  ["month", "This month"],
  ["last_month", "Last month"],
  ["quarter", "This quarter"],
  ["last_quarter", "Last quarter"],
  ["custom", "Custom dates"],
] as const;
export function validReviewDate(value: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value + "T12:00:00Z")) &&
    new Date(value + "T12:00:00Z").toISOString().slice(0, 10) === value
  );
}
export function reviewRange(preset: string, today: string, from = "", to = ""): [string, string] {
  if (preset === "custom") return [from, to];
  if (preset === "quarter" || preset === "last_quarter") {
    const date = new Date(today + "T12:00:00Z");
    const month = Math.floor(date.getUTCMonth() / 3) * 3 - (preset === "last_quarter" ? 3 : 0);
    return [
      new Date(Date.UTC(date.getUTCFullYear(), month, 1)).toISOString().slice(0, 10),
      new Date(Date.UTC(date.getUTCFullYear(), month + 3, 0)).toISOString().slice(0, 10),
    ];
  }
  return historyRange(preset, today);
}
export function reviewRangeError(from: string, to: string) {
  if (!validReviewDate(from) || !validReviewDate(to)) return "Choose valid start and end dates.";
  if (to < from) return "End date must follow start date.";
  if ((Date.parse(to) - Date.parse(from)) / 86400000 >= 366)
    return "Choose a period of up to 366 days.";
  return "";
}
export function buildExecutionReview(input: {
  from: string;
  to: string;
  engineer: string;
  engineers: ExecEngineer[];
  activities: FieldActivity[];
  submissions: DaySubmission[];
  visits: ExecSiteVisit[];
  jobs: ExecJob[];
  updates: ExecUpdate[];
  leaves: Leave[];
  settings: WorkloadSettings;
  now: Date;
}) {
  const { from, to, now } = input;
  const error = reviewRangeError(from, to);
  if (error) throw new Error(error);
  const within = (date: string) => date >= from && date <= to;
  const engineers = input.engineers.filter((e) =>
    input.engineer === "all"
      ? e.status === "active" && e.role === "engineer"
      : e.id === input.engineer,
  );
  const ids = new Set(engineers.map((e) => e.id));
  const relevant = (owners: string[]) => owners.some((id) => ids.has(id));
  const activities = input.activities.filter(
    (a) => within(a.activity_date) && ids.has(a.engineer_id),
  );
  const submissions = input.submissions
    .filter((s) => within(s.work_date) && ids.has(s.engineer_id))
    .sort(
      (a, b) =>
        b.work_date.localeCompare(a.work_date) || a.engineer_id.localeCompare(b.engineer_id),
    );
  const visits = input.visits.filter(
    (v) => !v.archived && within(v.visitDate) && relevant(v.engineerIds),
  );
  const updates = input.updates.filter((u) => within(u.workDate));
  const jobs = input.jobs.filter(
    (j) =>
      relevant(jobEngineerIds(j)) &&
      (within((j.completedAt || j.actualEnd || "").slice(0, 10)) ||
        updates.some((u) => u.jobId === j.id) ||
        ((j.plannedStart || j.expectedDate || "") <= to &&
          (j.plannedEnd || j.plannedStart || j.expectedDate || "") >= from)),
  );
  const entries = historyEntries(
    activities,
    visits,
    input.jobs.filter((j) => relevant(jobEngineerIds(j))),
    updates,
  ).filter((e) => relevant(e.engineerIds) && within(e.date));
  const days: string[] = [];
  for (let d = from; d <= to; d = shiftDate(d, 1)) days.push(d);
  const clock = indiaClock(now);
  const daily = engineers.flatMap((engineer) =>
    days.map((date) => {
      const state = dailyUpdateState(
        engineer.id,
        date,
        submissions,
        input.leaves,
        input.settings,
        now,
      );
      const plan = plannerDay(engineer.id, date, entries, input.leaves, input.settings);
      const label =
        plan.label === "Remote"
          ? "Remote support"
          : input.settings.holidays.includes(date) && !plan.work.length
            ? "Holiday"
            : plan.label;
      return {
        engineerId: engineer.id,
        date,
        state,
        label,
        note:
          submissions.find((s) => s.engineer_id === engineer.id && s.work_date === date)?.note ||
          "",
      };
    }),
  );
  const summaries = engineers.map((engineer) => {
    const ds = daily.filter((d) => d.engineerId === engineer.id && d.date <= clock.date);
    const work = entries.filter((e) => e.engineerIds.includes(engineer.id));
    const count = (label: string) => ds.filter((d) => d.label === label).length;
    return {
      engineer,
      site: count("Site"),
      office: count("Office"),
      remote: count("Remote support"),
      travel: count("Travel"),
      leave: count("Leave"),
      wfh: count("WFH"),
      holiday: count("Holiday"),
      off: count("Off"),
      holidayWork: count("Holiday work"),
      unclassified: count("Unplanned"),
      submitted: ds.filter((d) => d.state === "submitted").length,
      missing: ds.filter((d) => d.state === "pending").length,
      awaiting: ds.filter((d) => d.state === "due-later").length,
      entries: work.length,
    };
  });
  const sum = (
    key:
      | "machinesCovered"
      | "sensorsInstalled"
      | "sensorsRemoved"
      | "sensorsReplaced"
      | "gatewaysInstalled"
      | "issuesResolved",
  ) => visits.reduce((n, v) => n + (v[key] || 0), 0);
  return {
    from,
    to,
    engineers,
    summaries,
    daily,
    entries,
    submissions,
    visits,
    jobs,
    completedJobs: jobs.filter(
      (j) => j.status === "completed" && within((j.completedAt || j.actualEnd || "").slice(0, 10)),
    ).length,
    openJobs: jobs.filter((j) => !["completed", "cancelled"].includes(j.status)).length,
    outputs: {
      machines: sum("machinesCovered"),
      installed: sum("sensorsInstalled"),
      removed: sum("sensorsRemoved"),
      replaced: sum("sensorsReplaced"),
      gateways: sum("gatewaysInstalled"),
      resolved: sum("issuesResolved"),
    },
    blockers: entries.filter((e) => e.pending.trim() || e.next.trim()),
  };
}
export type ExecutionReview = ReturnType<typeof buildExecutionReview>;
