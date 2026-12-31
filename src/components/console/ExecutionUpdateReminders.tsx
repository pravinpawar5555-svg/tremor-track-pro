import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import { useDomain } from "@/lib/domain";
import { useData } from "@/lib/store";
import { useExecution } from "@/lib/execution";
import { fieldEngineerFor } from "@/lib/execution-field";
import { readSubmissions } from "@/lib/execution-field-data";
import { loadLeaves, loadWorkloadSettings, useWorkloadSettings } from "@/lib/workload";
import { dailyUpdateState, indiaClock, reminderWhatsApp } from "@/lib/execution-reminders";

export function useExecutionUpdateReminders() {
  const { user } = getRouteApi("/_authenticated").useRouteContext();
  const data = useData(),
    ex = useExecution(),
    settings = useWorkloadSettings();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  const date = now ? indiaClock(now).date : "";
  const query = useQuery({
    queryKey: ["execution-field", user.id, "reminders", date],
    enabled: !!date,
    queryFn: async () => {
      const [submissions, leaves] = await Promise.all([
        readSubmissions(date, date),
        loadLeaves(),
        loadWorkloadSettings(),
      ]);
      return { submissions, leaves };
    },
  });
  const manager = data.role === "manager";
  const mine = fieldEngineerFor(ex.engineers, user.id, data.currentUserId);
  const team = ex.engineers.filter(
    (e) => e.status === "active" && e.role !== "manager" && (manager || e.id === mine?.id),
  );
  const pending =
    query.data && now && ex.ready
      ? team.filter(
          (e) =>
            dailyUpdateState(
              e.id,
              date,
              query.data.submissions,
              query.data.leaves,
              settings,
              now,
            ) === "pending",
        )
      : [];
  return { pending, date, manager, ready: ex.ready && query.isSuccess, error: query.isError };
}
export function ExecutionReminderList({ compact = false }: { compact?: boolean }) {
  const r = useExecutionUpdateReminders();
  if (r.error)
    return (
      <p role="alert" className="p-3 text-xs text-sev-high">
        Daily update reminders could not load. Refresh to retry.
      </p>
    );
  if (!r.ready || !r.pending.length) return null;
  return (
    <section
      data-testid="daily-update-reminders"
      className="rounded-lg bg-sev-medium/10 p-3 ring-1 ring-sev-medium/30"
    >
      <h3 className="text-sm font-semibold">
        {r.manager
          ? `${r.pending.length} engineer${r.pending.length === 1 ? "" : "s"} pending today`
          : "Your daily work update for today is pending"}
      </h3>
      <p className="mt-1 text-xs text-mute">
        {r.date} · Reminder from 4 PM India time. Approved leave, holidays and off days excluded.
        This is not attendance.
      </p>
      <div className="mt-2 grid gap-2">
        {r.pending.map((e) => (
          <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <Link
              to="/execution"
              search={{
                tab: "daily",
                date: r.date,
                engineer: e.id,
                ...(r.manager ? {} : { action: "review" }),
              }}
              className="min-h-10 py-2 font-medium text-signal"
            >
              {r.manager ? e.name : "Add and submit today’s update"}
            </Link>
            {r.manager && !compact ? <WhatsAppReminder engineer={e} date={r.date} /> : null}
          </div>
        ))}
      </div>
    </section>
  );
}
export function WhatsAppReminder({
  engineer,
  date,
}: {
  engineer: { id: string; name: string; mobile?: string };
  date: string;
}) {
  const href = reminderWhatsApp(
    engineer.mobile || "",
    engineer.name,
    date,
    "https://tremor-track-pro.lovable.app",
    engineer.id,
  );
  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-10 items-center rounded-md px-3 text-xs font-semibold text-signal ring-1 ring-line"
    >
      Remind via WhatsApp
    </a>
  ) : (
    <span className="text-xs text-mute">Add a valid engineer mobile number to use WhatsApp.</span>
  );
}
export function ExecutionReminderBanner() {
  const domain = useDomain(),
    data = useData();
  return domain === "execution" || data.role === "manager" ? <ExecutionReminderList /> : null;
}
