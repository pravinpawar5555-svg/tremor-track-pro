import type { ExecutionReview } from "./execution-review";
import { activityTypes } from "./execution-field";
import { execStatusLabel, installTypeLabel, jobEngineerIds, siteVisitTypeLabel } from "./execution";
export const reviewBasis =
  "Day types use recorded activities, site visits and job daily updates; they are not attendance. A note-only day is submitted but has no inferred work location. Mixed-location days use Site, then WFH/Leave, Travel, Remote, Office priority. Future days are excluded from totals. Missing updates exclude approved leave, holidays and off days; today's update is due at 5 PM India time. Output totals use site-visit records only, counted once across the team. Job status is the current snapshot; completed jobs count only completions in this period.";
export function reviewSections(
  report: ExecutionReview,
  plants: { id: string; name: string; customer: string }[],
) {
  const name = (ids: string[]) =>
    [...new Set(ids)]
      .map((id) => report.engineers.find((e) => e.id === id)?.name)
      .filter(Boolean)
      .join(", ") || "-";
  const plant = (id: string, fallback: string) => {
    const p = plants.find((p) => p.id === id);
    return p ? `${p.customer} / ${p.name}` : fallback || "-";
  };
  const state = {
    submitted: "Submitted",
    pending: "Missing update",
    "due-later": "Due at 5 PM",
    "not-required": "Not required",
    future: "Future",
  };
  const rows = (data: (string | number)[][]) => data.map((row) => row.map(String));
  return [
    {
      title: "Engineer work & reporting summary",
      head: [
        "Engineer",
        "Site",
        "Office",
        "Remote",
        "Travel",
        "Leave",
        "WFH",
        "Holiday / Off",
        "Holiday work",
        "Unclassified",
        "Submitted",
        "Missing",
        "Due later",
      ],
      rows: rows(
        report.summaries.map((s) => [
          s.engineer.name,
          s.site,
          s.office,
          s.remote,
          s.travel,
          s.leave,
          s.wfh,
          `${s.holiday} / ${s.off}`,
          s.holidayWork,
          s.unclassified,
          s.submitted,
          s.missing,
          s.awaiting,
        ]),
      ),
    },
    {
      title: "Recorded field outputs",
      head: [
        "Machines covered",
        "Sensors installed",
        "Sensors removed",
        "Sensors replaced",
        "Gateways installed",
        "Issues resolved",
      ],
      rows: rows([
        [
          report.outputs.machines,
          report.outputs.installed,
          report.outputs.removed,
          report.outputs.replaced,
          report.outputs.gateways,
          report.outputs.resolved,
        ],
      ]),
    },
    {
      title: "Plant visits & deliverables",
      head: [
        "Date",
        "Engineer(s)",
        "Customer / plant",
        "Visit type",
        "Actual output",
        "Pending / next action",
      ],
      rows: rows(
        report.visits.map((v) => [
          v.visitDate,
          name(v.engineerIds),
          plant(v.plantId, v.location),
          siteVisitTypeLabel[v.visitType],
          v.actualOutput || v.notes || "-",
          [v.pendingPoints, v.nextAction].filter(Boolean).join(" / ") || "-",
        ]),
      ),
    },
    {
      title: "Jobs & coordination (current status)",
      head: [
        "Customer / plant",
        "Engineer(s)",
        "Type",
        "Planned dates",
        "Status",
        "Confirmation / materials",
        "Pending",
      ],
      rows: rows(
        report.jobs.map((j) => [
          plant(j.plantId, j.plantName || j.customerName),
          name(jobEngineerIds(j)),
          installTypeLabel[j.installationType],
          `${j.plannedStart || "-"} to ${j.plannedEnd || "-"}`,
          execStatusLabel[j.status],
          `${j.customerConfirmation || "pending"} / ${j.materialReadiness || "pending"}`,
          j.pendingRemark || "-",
        ]),
      ),
    },
    {
      title: "Blockers & next actions",
      head: ["Date", "Engineer(s)", "Customer / plant", "Pending point", "Next action"],
      rows: rows(
        report.blockers.map((e) => [
          e.date,
          name(e.engineerIds),
          plant(e.plantId, e.customer),
          e.pending || "-",
          e.next || "-",
        ]),
      ),
    },
    {
      title: "Daily work register",
      head: [
        "Date",
        "Engineer(s)",
        "Customer / plant",
        "Work type / location",
        "Planned work",
        "Actual output",
        "Status",
      ],
      rows: rows(
        report.entries.map((e) => [
          e.date,
          name(e.engineerIds),
          plant(e.plantId, e.customer),
          `${activityTypes[e.type] || siteVisitTypeLabel[e.type as keyof typeof siteVisitTypeLabel] || e.type} / ${e.location}`,
          e.planned || "-",
          e.output || "-",
          e.status.replaceAll("_", " "),
        ]),
      ),
    },
    {
      title: "Engineer daily updates",
      head: ["Date", "Engineer", "Submitted / last edited", "Full daily update"],
      rows: rows(
        report.submissions.map((s) => [
          s.work_date,
          name([s.engineer_id]),
          new Date(s.updated_at || s.submitted_at).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
          }) + " IST",
          s.note || "(No note supplied)",
        ]),
      ),
    },
    {
      title: "Missing daily updates",
      head: ["Date", "Engineer", "Recorded day type", "Status"],
      rows: rows(
        report.daily
          .filter((d) => d.state === "pending")
          .map((d) => [d.date, name([d.engineerId]), d.label, state.pending]),
      ),
    },
  ];
}
