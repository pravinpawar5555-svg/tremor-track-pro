import type { ExecJob } from "./execution";
import { jobEngineerIds } from "./exec-team";
import { isOverdue, jobBucket } from "./exec-today";
import { shiftDate } from "./execution-field";
export const operationStages = [
  "lead",
  "planning",
  "scheduled",
  "in_progress",
  "pending",
  "ready",
  "completed",
  "cancelled",
] as const;
export const operationLabels: Record<string, string> = {
  all: "Total jobs",
  lead: "New leads",
  planning: "Planning",
  unassigned: "Awaiting assignment",
  scheduled: "Scheduled",
  in_progress: "In progress",
  pending: "Blocked / on hold",
  ready: "Ready to close",
  completed: "Completed",
  cancelled: "Cancelled",
  overdue: "Overdue",
  configuration: "Configuration pending",
  kickoff: "Kickoff pending",
  aip: "AIP pending",
  documentation: "Documentation pending",
  customer: "Customer action pending",
  missing_plan: "Missing plan quantities",
  sensors: "Sensors installed",
  machines: "Machines covered",
};
export const openOperation = (j: ExecJob) => !["completed", "cancelled"].includes(j.status);
export const operationDate = (j: ExecJob) =>
  j.plannedStart || j.expectedDate || j.nextPlannedDate || "";
export function operationStage(j: ExecJob): string {
  return jobBucket(j) === "ready" ? "ready" : j.status === "on_hold" ? "pending" : j.status;
}
/** Equipment completion: only planned dimensions count; no invented targets or status-based percentage. */
export function equipmentProgress(jobs: ExecJob[]) {
  const plannedSensors = jobs.reduce((s, j) => s + Math.max(0, j.plannedSensors), 0),
    plannedMachines = jobs.reduce((s, j) => s + Math.max(0, j.plannedMachines), 0);
  const sensors = jobs.reduce((s, j) => s + Math.max(0, j.sensorsInstalled), 0),
    machines = jobs.reduce((s, j) => s + Math.max(0, j.machinesCovered), 0);
  const achieved = jobs.reduce(
    (s, j) =>
      s +
      Math.min(Math.max(0, j.sensorsInstalled), Math.max(0, j.plannedSensors)) +
      Math.min(Math.max(0, j.machinesCovered), Math.max(0, j.plannedMachines)),
    0,
  );
  const total = plannedSensors + plannedMachines;
  return {
    plannedSensors,
    plannedMachines,
    sensors,
    machines,
    percent: total ? Math.round((100 * achieved) / total) : null,
  };
}
export function operationMatches(j: ExecJob, filter: string, today: string) {
  switch (filter) {
    case "all":
    case "":
      return true;
    case "unassigned":
      return openOperation(j) && jobEngineerIds(j).length === 0;
    case "overdue":
      return isOverdue(j, today);
    case "configuration":
      return openOperation(j) && j.configuration === "no";
    case "kickoff":
      return openOperation(j) && j.kickoff === "no";
    case "aip":
      return openOperation(j) && j.installationType !== "troubleshooting" && j.aip === "no";
    case "documentation":
      return openOperation(j) && !j.reportLink.trim();
    case "customer":
      return (
        openOperation(j) &&
        (j.customerConfirmation === "pending" ||
          j.pendingReason === "Customer Confirmation Pending")
      );
    case "missing_plan":
      return (
        openOperation(j) &&
        ["demo", "order"].includes(j.installationType) &&
        j.plannedSensors <= 0 &&
        j.plannedMachines <= 0
      );
    case "sensors":
      return j.sensorsInstalled > 0;
    case "machines":
      return j.machinesCovered > 0;
    default:
      return operationStages.includes(filter as (typeof operationStages)[number])
        ? operationStage(j) === filter
        : j.installationType === filter;
  }
}
export function weeklyCompletions(jobs: ExecJob[], today: string) {
  const monday = shiftDate(today, -((new Date(today + "T12:00:00Z").getUTCDay() + 6) % 7));
  return Array.from({ length: 4 }, (_, i) => {
    const from = shiftDate(monday, (i - 3) * 7),
      to = shiftDate(from, 6);
    return {
      from,
      to,
      jobs: jobs.filter(
        (j) =>
          j.status === "completed" &&
          (j.completedAt || j.actualEnd || "").slice(0, 10) >= from &&
          (j.completedAt || j.actualEnd || "").slice(0, 10) <= to,
      ),
    };
  });
}
export function operationRows(jobs: ExecJob[], filter: string, today: string, from = "", to = "") {
  return jobs
    .filter((j) => operationMatches(j, filter, today))
    .filter((j) => {
      if (!from && !to) return true;
      const date =
        filter === "completed"
          ? (j.completedAt || j.actualEnd || "").slice(0, 10)
          : operationDate(j);
      return !!date && (!from || date >= from) && (!to || date <= to);
    });
}
