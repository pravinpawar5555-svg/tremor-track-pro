import { attachmentValid } from "./execution-attachments";
import type { ExecJob, ExecSiteVisit, ExecUpdate } from "./execution";
import { onJob } from "./exec-team";
import type { Leave, WorkloadSettings } from "./workload";
import { leaveOn, wfhOn } from "./workload";
export const activityTypes: Record<string, string> = {
  customer_call: "Customer call",
  cold_call: "Cold call",
  branch_coordination: "Branch coordination",
  site_survey: "Site survey",
  installation: "Sensor / gateway installation",
  demo_removal: "Demo removal",
  troubleshooting: "Troubleshooting",
  sensor_replacement: "Sensor replacement",
  material_collection: "Material collection",
  dashboard_mapping: "Dashboard configuration / sensor mapping",
  documentation: "Documentation / technical handover",
  remote_support: "Remote support",
  travel: "Travel",
  available: "Confirmed availability",
  other: "Other work",
};
export const activityStatuses = {
  planned: "Planned",
  in_progress: "In Progress",
  completed: "Completed",
  pending: "Pending / Blocked",
  rescheduled: "Rescheduled",
};
export type ActivityStatus = keyof typeof activityStatuses;
export type WorkLocation = "site" | "office" | "remote" | "travel";
export interface FieldActivity {
  id: string;
  activity_date: string;
  original_date: string;
  engineer_id: string;
  category: string;
  activity_type: string;
  plant_id: string | null;
  customer_name: string;
  related_job_id: string | null;
  location_type: WorkLocation;
  planned_work: string;
  actual_output: string;
  status: ActivityStatus;
  pending_points: string;
  next_action: string;
  follow_up_date: string | null;
  start_time: string;
  end_time: string;
  attachments: string;
  correction_note: string;
  history: {
    at: string;
    by: string;
    from_date: string;
    to_date: string;
    status: string;
    note: string;
    previous?: Record<string, unknown>;
  }[];
  created_at: string;
  updated_at: string;
}
export interface DaySubmission {
  id: string;
  engineer_id: string;
  work_date: string;
  note: string;
  submitted_at: string;
  updated_at?: string | null;
  history?: unknown;
}
export interface WorkEntry {
  key: string;
  source: "activity" | "visit" | "job" | "update" | "communication" | "support";
  sourceId: string;
  date: string;
  engineerIds: string[];
  plantId: string;
  customer: string;
  type: string;
  planned: string;
  output: string;
  location: WorkLocation;
  status: string;
  pending: string;
  next: string;
  lastUpdate: string;
}
export function fieldEngineerFor<T extends { id: string; linkedUserId: string }>(
  engineers: T[],
  userId: string,
  personId: string,
) {
  return (
    engineers.find((e) => e.linkedUserId === userId) ?? engineers.find((e) => e.id === personId)
  );
}
export function blankActivity(date: string, engineer: string): FieldActivity {
  return {
    id: "",
    activity_date: date,
    original_date: date,
    engineer_id: engineer,
    category: "technical",
    activity_type: "remote_support",
    plant_id: null,
    customer_name: "",
    related_job_id: null,
    location_type: "office",
    planned_work: "",
    actual_output: "",
    status: "planned",
    pending_points: "",
    next_action: "",
    follow_up_date: null,
    start_time: "",
    end_time: "",
    attachments: "",
    correction_note: "",
    history: [],
    created_at: "",
    updated_at: "",
  };
}
export function activityError(a: FieldActivity) {
  if (!a.engineer_id || !a.activity_date || !a.planned_work.trim())
    return "Select an engineer, date and planned work.";
  if (a.status === "completed" && !a.actual_output.trim())
    return "Completed activities require actual output.";
  if (a.start_time && a.end_time && a.end_time < a.start_time)
    return "End time must follow start time.";
  if (!attachmentValid(a.attachments))
    return "Use a full https:// or http:// attachment link.";
  return null;
}
export function shiftDate(d: string, n: number) {
  const v = new Date(d + "T12:00:00Z");
  v.setUTCDate(v.getUTCDate() + n);
  return v.toISOString().slice(0, 10);
}
export function nextWorkingDate(date: string, settings: WorkloadSettings) {
  let d = shiftDate(date, 1);
  for (let i = 0; i < 370; i++, d = shiftDate(d, 1))
    if (
      !settings.holidays.includes(d) &&
      !settings.nonWorkingDays.includes(new Date(d + "T12:00:00Z").getUTCDay())
    )
      return d;
  throw new Error("No working date is configured in the next year.");
}
export function carriedActivity(a: FieldActivity, date: string) {
  if (a.status === "completed") throw new Error("Completed work cannot be carried forward.");
  if (date <= a.activity_date)
    throw new Error("Carry-forward date must be later than the activity date.");
  return { ...a, activity_date: date, status: "rescheduled" as const };
}
export function activityEntries(rows: FieldActivity[]): WorkEntry[] {
  return rows.map((a) => ({
    key: "activity:" + a.id,
    source: "activity",
    sourceId: a.id,
    date: a.activity_date,
    engineerIds: [a.engineer_id],
    plantId: a.plant_id ?? "",
    customer: a.customer_name,
    type: a.activity_type,
    planned: a.planned_work,
    output: a.actual_output,
    location: a.location_type,
    status: a.status,
    pending: a.pending_points,
    next: a.next_action,
    lastUpdate: a.updated_at,
  }));
}
export function visitEntries(visits: ExecSiteVisit[]): WorkEntry[] {
  return visits
    .filter((v) => !v.archived)
    .map((v) => ({
      key: "visit:" + v.id,
      source: "visit",
      sourceId: v.id,
      date: v.visitDate,
      engineerIds: v.engineerIds,
      plantId: v.plantId,
      customer: v.location,
      type: v.visitType,
      planned: v.purpose,
      output: v.actualOutput || v.notes,
      location: "site",
      status: v.outcome === "completed" ? "completed" : "pending",
      pending: v.pendingPoints || (v.outcome !== "completed" ? v.notes : ""),
      next: v.nextAction || "",
      lastUpdate: "",
    }));
}
/** Jobs and visits stay references. A linked activity/visit replaces the job planning placeholder, never creates another saved row. */
export function dailyEntries(
  date: string,
  rows: FieldActivity[],
  visits: ExecSiteVisit[],
  jobs: ExecJob[],
  updates: ExecUpdate[],
): WorkEntry[] {
  const dayRows = rows.filter((a) => a.activity_date === date),
    dayVisits = visits.filter((v) => v.visitDate === date && !v.archived);
  const represented = new Set([
    ...dayRows.flatMap((a) => (a.related_job_id ? [a.related_job_id] : [])),
    ...dayVisits.flatMap((v) => (v.relatedJobId ? [v.relatedJobId] : [])),
  ]);
  const jobRows: WorkEntry[] = jobs
    .filter(
      (j) =>
        !represented.has(j.id) &&
        j.status !== "cancelled" &&
        (j.plannedStart ?? j.expectedDate ?? "") <= date &&
        (j.plannedEnd ?? j.plannedStart ?? j.expectedDate ?? "") >= date,
    )
    .map((j) => {
      const u = updates.filter((u) => u.jobId === j.id && u.workDate === date).at(-1);
      return {
        key: "job:" + j.id,
        source: "job",
        sourceId: j.id,
        date,
        engineerIds: [
          ...new Set(
            [j.assignedEngineerId, j.secondaryEngineerId, ...j.engineerIds].filter(Boolean),
          ),
        ],
        plantId: j.plantId,
        customer: j.plantName || j.customerName,
        type: j.installationType,
        planned: j.scheduleNotes || j.notes || "Assigned execution job",
        output: u?.workCompleted || u?.remark || "",
        location: "site",
        status: j.status,
        pending: j.pendingRemark,
        next: u?.pendingNextAction || "",
        lastUpdate: u?.createdAt || "",
      };
    });
  return [...activityEntries(dayRows), ...visitEntries(dayVisits), ...jobRows];
}
export function historyEntries(
  rows: FieldActivity[],
  visits: ExecSiteVisit[],
  jobs: ExecJob[],
  updates: ExecUpdate[],
): WorkEntry[] {
  const result = [...activityEntries(rows), ...visitEntries(visits)];
  for (const u of updates) {
    const j = jobs.find((j) => j.id === u.jobId);
    if (!j) continue;
    result.push({
      key: "update:" + u.id,
      source: "update",
      sourceId: j.id,
      date: u.workDate,
      engineerIds: [
        ...new Set([j.assignedEngineerId, j.secondaryEngineerId, ...j.engineerIds].filter(Boolean)),
      ],
      plantId: j.plantId,
      customer: j.plantName || j.customerName,
      type: j.installationType,
      planned: "Job daily update",
      output: u.workCompleted || u.remark,
      location: "site",
      status: j.status,
      pending: "",
      next: u.pendingNextAction,
      lastUpdate: u.createdAt,
    });
  }
  return result.sort((a, b) => b.date.localeCompare(a.date) || a.key.localeCompare(b.key));
}
export function plannerDay(
  id: string,
  date: string,
  entries: WorkEntry[],
  ls: Leave[],
  settings: WorkloadSettings,
) {
  const work = entries.filter((e) => e.engineerIds.includes(id) && e.date === date);
  const holiday = settings.holidays.includes(date),
    off = settings.nonWorkingDays.includes(new Date(date + "T12:00:00Z").getUTCDay());
  const locations = [...new Set(work.map((e) => e.location))];
  const label =
    holiday || off
      ? work.length
        ? "Holiday work"
        : holiday
          ? settings.holidayNames[date] || "Holiday"
          : "Off"
      : locations.includes("site")
        ? "Site"
        : wfhOn(ls, id, date)
          ? "WFH"
          : leaveOn(ls, id, date)
            ? "Leave"
            : locations.includes("travel")
              ? "Travel"
              : locations.includes("remote")
                ? "Remote"
                : locations.includes("office")
                  ? work.every((e) => e.type === "available")
                    ? "Available"
                    : "Office"
                  : "Unplanned";
  const timed = work.filter((e) => e.source !== "job");
  return {
    label,
    work,
    overlap:
      work.filter((e) => e.source === "job" || e.source === "visit").length > 1 ||
      (timed.some((e) => e.location === "travel") && locations.includes("site")),
  };
}
export function historyRange(preset: string, today: string): [string, string] {
  const date = new Date(today + "T12:00:00Z");
  const week = shiftDate(today, -((date.getUTCDay() + 6) % 7));
  const month = today.slice(0, 7) + "-01";
  switch (preset) {
    case "yesterday":
      return [shiftDate(today, -1), shiftDate(today, -1)];
    case "week":
      return [week, shiftDate(week, 6)];
    case "last_week":
      return [shiftDate(week, -7), shiftDate(week, -1)];
    case "month":
      return [
        month,
        shiftDate(
          today.slice(0, 7) +
            "-" +
            new Date(date.getUTCFullYear(), date.getUTCMonth() + 1, 0).getUTCDate(),
          0,
        ),
      ];
    case "last_month": {
      const end = shiftDate(month, -1);
      return [end.slice(0, 7) + "-01", end];
    }
    case "year":
      return [today.slice(0, 4) + "-01-01", today.slice(0, 4) + "-12-31"];
    default:
      return [today, today];
  }
}
export function visitWhatsApp(v: ExecSiteVisit, plant: string, engineers: string) {
  return [
    `Forbes Marshall · Site update`,
    `${v.visitDate} · ${plant || v.location}`,
    `Engineer(s): ${engineers}`,
    `Work: ${v.actualOutput || v.notes || v.purpose || "—"}`,
    `Machines: ${v.machinesCovered ?? 0} · Sensors installed: ${v.sensorsInstalled ?? 0} · Removed: ${v.sensorsRemoved ?? 0} · Replaced: ${v.sensorsReplaced ?? 0}`,
    `Gateways: ${v.gatewaysInstalled ?? 0} · Issues resolved: ${v.issuesResolved ?? 0}`,
    `Collected: ${v.sensorsCollected} · Delivered: ${v.sensorsDelivered}`,
    `Pending: ${v.pendingPoints || "None recorded"}`,
    `Next action: ${v.nextAction || "None recorded"}`,
  ].join("\n");
}
export function visitOutputFields(type: string): string[] {
  if (type === "sensor_collection" || type === "material")
    return ["sensorsCollected", "sensorsDelivered", "sensorsRemoved"];
  if (type === "installation") return ["machinesCovered", "sensorsInstalled", "gatewaysInstalled"];
  if (type === "service_support") return ["machinesCovered", "sensorsReplaced", "issuesResolved"];
  if (type === "demo_removal") return ["sensorsRemoved", "sensorsCollected"];
  if (type === "factory_inspection" || type === "customer_meeting") return ["machinesCovered"];
  return [
    "machinesCovered",
    "sensorsInstalled",
    "sensorsRemoved",
    "sensorsReplaced",
    "gatewaysInstalled",
    "issuesResolved",
    "sensorsCollected",
    "sensorsDelivered",
  ];
}
