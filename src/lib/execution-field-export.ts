import type { WorkEntry } from "./execution-field";
import { activityTypes } from "./execution-field";
import type { ExecEngineer, ExecJob, ExecSiteVisit } from "./execution";
import type { Plant } from "./store";
import { siteVisitTypeLabel } from "./execution";
type Summary = { engineer_id: string; [key: string]: string | number };
export function csvText(rows: (string | number)[][]) {
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((value) => {
            let s = String(value);
            if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
            return '"' + s.replaceAll('"', '""') + '"';
          })
          .join(","),
      )
      .join("\r\n")
  );
}
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function exportFieldHistory(input: {
  entries: WorkEntry[];
  visits: ExecSiteVisit[];
  jobs: ExecJob[];
  summaries: Summary[];
  submissions?: { engineer_id: string; work_date: string; note: string }[];
  engineers: ExecEngineer[];
  plants: Plant[];
  excel: boolean;
  from: string;
  to: string;
}) {
  const { entries, visits, jobs, summaries, engineers, plants } = input;
  const eng = (ids: string[]) =>
      ids.map((id) => engineers.find((e) => e.id === id)?.name || id).join(", "),
    plant = (id: string) => plants.find((p) => p.id === id)?.name || "";
  const rows: (string | number)[][] = [
    [
      "Date",
      "Engineer",
      "Customer / plant",
      "Activity",
      "Planned work",
      "Actual output",
      "Location",
      "Status",
      "Pending points",
      "Next action",
      "Source",
    ],
    ...entries.map((e) => [
      e.date,
      eng(e.engineerIds),
      plant(e.plantId) || e.customer,
      activityTypes[e.type] ||
        siteVisitTypeLabel[e.type as keyof typeof siteVisitTypeLabel] ||
        e.type,
      e.planned,
      e.output,
      e.location,
      e.status,
      e.pending,
      e.next,
      e.source,
    ]),
    ...(input.submissions ?? []).map((s) => [
      s.work_date,
      eng([s.engineer_id]),
      "",
      "Daily update",
      "",
      s.note,
      "",
      "submitted",
      "",
      "",
      "daily update",
    ]),
  ];
  if (!input.excel) {
    download(
      new Blob([csvText(rows)], { type: "text/csv;charset=utf-8" }),
      `Execution-${input.from}-${input.to}.csv`,
    );
    return;
  }
  const visitRows: (string | number)[][] = [
    [
      "Date",
      "Engineers",
      "Plant / location",
      "Visit type",
      "Actual output",
      "Machines",
      "Sensors installed",
      "Sensors removed",
      "Sensors replaced",
      "Gateways",
      "Issues resolved",
      "Pending",
      "Next action",
    ],
    ...visits.map((v) => [
      v.visitDate,
      eng(v.engineerIds),
      plant(v.plantId) || v.location,
      siteVisitTypeLabel[v.visitType],
      v.actualOutput || v.notes,
      v.machinesCovered ?? 0,
      v.sensorsInstalled ?? 0,
      v.sensorsRemoved ?? 0,
      v.sensorsReplaced ?? 0,
      v.gatewaysInstalled ?? 0,
      v.issuesResolved ?? 0,
      v.pendingPoints || "",
      v.nextAction || "",
    ]),
  ];
  const jobRows: (string | number)[][] = [
    [
      "Customer",
      "Plant",
      "Engineer(s)",
      "Type",
      "Planned start",
      "Planned end",
      "Status",
      "Lifetime sensors installed",
      "Machines covered",
      "Customer confirmation",
      "Material readiness",
      "Pending reason",
    ],
    ...jobs.map((j) => [
      j.customerName,
      j.plantName,
      eng([j.assignedEngineerId, j.secondaryEngineerId, ...j.engineerIds].filter(Boolean)),
      j.installationType,
      j.plannedStart || "",
      j.plannedEnd || "",
      j.status,
      j.sensorsInstalled,
      j.machinesCovered,
      j.customerConfirmation || "pending",
      j.materialReadiness || "pending",
      j.pendingRemark,
    ]),
  ];
  const keys = [
    "planned",
    "completed",
    "pending",
    "site_days",
    "office_days",
    "remote_days",
    "travel_days",
    "working_days",
    "customer_calls",
    "installations",
    "sensors_installed",
    "issues_resolved",
    "completed_jobs",
  ];
  const summaryIds = [
    ...new Set([
      ...entries.flatMap((e) => e.engineerIds),
      ...jobs.flatMap((j) =>
        [j.assignedEngineerId, j.secondaryEngineerId, ...j.engineerIds].filter(Boolean),
      ),
    ]),
  ];
  const selectedSummaries = summaryIds.map((id) => {
    const work = entries.filter((e) => e.engineerIds.includes(id));
    const dayLocations = new Map<string, Set<string>>();
    for (const e of work) {
      const set = dayLocations.get(e.date) || new Set<string>();
      set.add(e.location);
      dayLocations.set(e.date, set);
    }
    const days = [...dayLocations.values()].map((s) =>
      s.has("site") ? "site" : s.has("travel") ? "travel" : s.has("remote") ? "remote" : "office",
    );
    return {
      engineer_id: id,
      planned: work.length,
      completed: work.filter((e) => e.status === "completed").length,
      pending: work.filter((e) => ["pending", "rescheduled", "on_hold"].includes(e.status)).length,
      site_days: days.filter((d) => d === "site").length,
      office_days: days.filter((d) => d === "office").length,
      remote_days: days.filter((d) => d === "remote").length,
      travel_days: days.filter((d) => d === "travel").length,
      working_days: days.length,
      customer_calls: work.filter(
        (e) => ["customer_call", "cold_call"].includes(e.type) && e.status === "completed",
      ).length,
      installations: work.filter((e) => e.type === "installation" && e.status === "completed")
        .length,
      sensors_installed: visits
        .filter((v) => v.engineerIds.includes(id))
        .reduce((n, v) => n + (v.sensorsInstalled || 0), 0),
      issues_resolved: visits
        .filter((v) => v.engineerIds.includes(id))
        .reduce((n, v) => n + (v.issuesResolved || 0), 0),
      completed_jobs: jobs.filter(
        (j) =>
          j.status === "completed" &&
          [j.assignedEngineerId, j.secondaryEngineerId, ...j.engineerIds].includes(id),
      ).length,
    } as Summary;
  });
  const summaryRows: (string | number)[][] = [
    ["Engineer", ...keys],
    ...selectedSummaries.map((s) => [eng([s.engineer_id]), ...keys.map((k) => s[k] ?? 0)]),
  ];
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const names = [
    "Daily Activity Register",
    "Site Visit Register",
    "Execution Job Register",
    "Engineer Summary",
  ];
  const sheets = [rows, visitRows, jobRows, summaryRows].map((rows, index) => ({
    sheet: names[index] ?? "Sheet",
    data: rows.map((row, i) =>
      row.map((value) => ({
        value,
        ...(i === 0
          ? { fontWeight: "bold" as const, backgroundColor: "#182C54", textColor: "#FFFFFF" }
          : {}),
      })),
    ),
  }));
  const blob = await writeXlsxFile(sheets).toBlob();
  download(blob, `Execution-${input.from}-${input.to}.xlsx`);
}
