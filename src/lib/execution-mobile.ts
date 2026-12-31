import {
  activityStatuses,
  activityTypes,
  type WorkEntry,
  type FieldActivity,
} from "./execution-field";

/** Exceptions first; stable keys keep the daily timeline predictable. */
export function sortMobileWork(entries: WorkEntry[], today: string) {
  const priority = (e: WorkEntry) =>
    e.status === "completed"
      ? 4
      : e.date < today || ["pending", "rescheduled", "on_hold"].includes(e.status)
        ? 0
        : e.status === "in_progress"
          ? 1
          : 2;
  return [...entries].sort(
    (a, b) =>
      priority(a) - priority(b) || a.date.localeCompare(b.date) || a.key.localeCompare(b.key),
  );
}
export function dailyWhatsApp(
  entries: WorkEntry[],
  date: string,
  engineer: string,
  customer: (e: WorkEntry) => string,
  note = "",
) {
  const done = entries.filter((e) => e.status === "completed").length;
  return [
    "FORBES MARSHALL · DAILY EXECUTION UPDATE",
    `${date} | ${engineer}`,
    `${entries.length} activities · ${done} completed · ${entries.length - done} unfinished`,
    "",
    ...(note.trim() ? ["Summary:", note.trim(), ""] : []),
    ...entries.flatMap((e, i) => [
      `${i + 1}. ${customer(e) || "Independent work"} — ${activityTypes[e.type] || e.type.replaceAll("_", " ")}`,
      `Status: ${activityStatuses[e.status as keyof typeof activityStatuses] || e.status.replaceAll("_", " ")}`,
      e.output ? `Output: ${e.output}` : `Plan: ${e.planned || "Assigned work"}`,
      e.pending ? `Pending: ${e.pending}` : "",
      e.next ? `Next: ${e.next}` : "",
      "",
    ]),
  ]
    .filter((line, i, all) => line || all[i - 1])
    .join("\n")
    .trim();
}
export const callOutcomes = [
  "Connected",
  "No response",
  "Visit confirmed",
  "Awaiting customer confirmation",
  "Awaiting machine details",
  "Issue resolved",
  "Follow-up required",
];
export function callActivity(
  a: FieldActivity,
  call: { person: string; phone: string; purpose: string; outcome: string },
) {
  return {
    ...a,
    planned_work: [
      call.purpose.trim() || a.planned_work,
      call.person ? `Contact: ${call.person}` : "",
      call.phone ? `Phone: ${call.phone}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
    actual_output: [a.actual_output, `Call outcome: ${call.outcome}`].filter(Boolean).join("\n"),
  };
}

export function mobileStatusMatches(actual: string, selected: string) {
  return (
    !selected ||
    (selected === "pending"
      ? ["pending", "rescheduled", "on_hold"].includes(actual)
      : actual === selected)
  );
}
export function newChatAlert(previousCount: number | undefined, count: number, loaded: boolean) {
  return loaded && previousCount !== undefined && count > previousCount;
}
