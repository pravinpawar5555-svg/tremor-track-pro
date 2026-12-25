import { Link, getRouteApi } from "@tanstack/react-router";
import { useExecution, onJob } from "@/lib/execution";
import { useFieldWork } from "@/lib/execution-field-data";
import { fieldEngineerFor } from "@/lib/execution-field";
import { todayIso, useData } from "@/lib/store";
export function ExecutionAlerts() {
  const data = useData(),
    ex = useExecution();
  const { user } = getRouteApi("/_authenticated").useRouteContext();
  const today = todayIso(),
    field = useFieldWork(user.id, today, today);
  const manager = data.role === "manager",
    mine = fieldEngineerFor(ex.engineers, user.id, data.currentUserId);
  const jobs = ex.jobs.filter((j) => manager || (!!mine && onJob(j, mine.id)));
  const notes = jobs
    .filter((j) => !["completed", "cancelled"].includes(j.status))
    .flatMap((j) => {
      const due = j.plannedEnd || j.expectedDate || "";
      return due && due < today
        ? [{ id: j.id, label: `Overdue job · ${j.plantName || j.customerName}`, tab: "jobs" }]
        : j.plannedStart && j.plannedStart >= today
          ? [
              {
                id: j.id,
                label: `Upcoming assignment · ${j.plantName || j.customerName}`,
                tab: "jobs",
              },
            ]
          : j.configuration === "no" && j.actualEnd
            ? [
                {
                  id: j.id,
                  label: `Configuration verification pending · ${j.plantName || j.customerName}`,
                  tab: "jobs",
                },
              ]
            : [];
    });
  const activities = field.activities.filter(
    (a) => a.follow_up_date && a.follow_up_date <= today && a.status !== "completed",
  );
  return (
    <section className="border-b border-line p-3">
      <h3 className="font-semibold">Execution attention</h3>
      <p className="mt-1 text-xs text-mute">
        Current assignments and follow-ups, not additional unread notifications.
      </p>
      {!ex.ready || field.isPending ? (
        <p role="status" className="mt-2 text-xs">
          Loading Execution alerts…
        </p>
      ) : (
        <div className="mt-2 grid gap-1">
          {notes.map((n) => (
            <Link
              key={n.id}
              to="/execution"
              search={{ tab: n.tab, job: n.id }}
              className="flex min-h-12 items-center rounded-lg bg-base px-2 text-sm text-signal"
            >
              {n.label}
            </Link>
          ))}
          {activities.map((a) => (
            <Link
              key={a.id}
              to="/execution"
              search={{ tab: "daily", date: a.activity_date, engineer: a.engineer_id }}
              className="flex min-h-12 items-center rounded-lg bg-base px-2 text-sm text-signal"
            >
              Follow-up due · {a.customer_name || a.planned_work}
            </Link>
          ))}
          {mine &&
          !field.submissions.some((s) => s.engineer_id === mine.id) &&
          field.activities.some((a) => a.engineer_id === mine.id) ? (
            <Link
              to="/execution"
              search={{ tab: "daily", action: "review" }}
              className="min-h-12 rounded-lg bg-base px-2 py-3 text-sm text-signal"
            >
              Daily update not submitted
            </Link>
          ) : null}
          {!notes.length && !activities.length ? (
            <p className="text-xs text-mute">No job or customer follow-up exception recorded.</p>
          ) : null}
        </div>
      )}
      <Link to="/settings" className="mt-2 inline-flex min-h-12 items-center text-sm text-signal">
        Device notification preferences
      </Link>
    </section>
  );
}
