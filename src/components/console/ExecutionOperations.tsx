import { Link, getRouteApi, useNavigate } from "@tanstack/react-router";
import {
  ArrowUpRight,
  CalendarDays,
  Layers3,
  Wrench,
  AlertTriangle,
  CheckCircle2,
  Users,
} from "lucide-react";
import { useData, todayIso, fmtDate } from "@/lib/store";
import { useExecution, installTypeLabel, siteVisitTypeLabel } from "@/lib/execution";
import { onJob, jobEngineerIds } from "@/lib/exec-team";
import { useFieldWork } from "@/lib/execution-field-data";
import { dailyEntries, plannerDay, shiftDate, fieldEngineerFor } from "@/lib/execution-field";
import { useLeaves, useWorkloadSettings } from "@/lib/workload";
import {
  equipmentProgress,
  operationDate,
  operationLabels,
  operationMatches,
  operationRows,
  operationStage,
  operationStages,
  openOperation,
  weeklyCompletions,
} from "@/lib/execution-operations";
import { TeamDayUpdates } from "./ExecutionDayUpdates";
import { CustomerCoverageSummary } from "./CustomerSupport";
import { Panel, Empty, Select } from "./ui";
import { cn } from "@/lib/utils";
import { daysBetween, isOverdue } from "@/lib/exec-today";
import type { FieldSearch } from "./ExecutionFieldWork";

export function ExecutionOperations({
  management = false,
  search = {},
  horizon = 7,
}: {
  management?: boolean;
  search?: FieldSearch;
  horizon?: number;
}) {
  const data = useData(),
    ex = useExecution(),
    today = todayIso(),
    navigate = useNavigate();
  const { user } = getRouteApi("/_authenticated").useRouteContext();
  const manager = data.role === "manager",
    mine = fieldEngineerFor(ex.engineers, user.id, data.currentUserId);
  const eng = manager ? search.engineer || "all" : mine?.id || "unlinked";
  const jobs = ex.jobs.filter(
    (j) => (manager || (!!mine && onJob(j, mine.id))) && (eng === "all" || onJob(j, eng)),
  );
  const visits = ex.siteVisits.filter(
    (v) =>
      (manager || (!!mine && v.engineerIds.includes(mine.id))) &&
      (eng === "all" || v.engineerIds.includes(eng)),
  );
  const engineers = ex.engineers.filter(
    (e) =>
      e.status === "active" &&
      e.role === "engineer" &&
      (manager || e.id === mine?.id) &&
      (eng === "all" || e.id === eng),
  );
  const field = useFieldWork(user.id, shiftDate(today, -27), shiftDate(today, 29)),
    leaves = useLeaves(),
    settings = useWorkloadSettings();
  const filter = search.status || "all";
  const selected = operationRows(jobs, filter, today, search.from || "", search.to || "")
    .filter(
      (j) =>
        !search.plant ||
        (j.plantId || j.plantName || j.customerName || "Unspecified") === search.plant,
    )
    .filter(
      (j) =>
        !search.customer ||
        [j.plantName, j.customerName]
          .join(" ")
          .toLowerCase()
          .includes(search.customer.toLowerCase()),
    )
    .filter((j) => !search.type || j.installationType === search.type);
  const progress = equipmentProgress(jobs.filter((j) => j.status !== "cancelled"));
  const range = search.span === "30" ? 30 : search.span === "7" ? 7 : Math.max(7, horizon);
  const days = Array.from({ length: Math.max(1, range) }, (_, i) => shiftDate(today, i));
  const upcoming = jobs
    .filter(
      (j) =>
        openOperation(j) && operationDate(j) >= today && operationDate(j) <= days[days.length - 1]!,
    )
    .sort((a, b) => operationDate(a).localeCompare(operationDate(b)));
  const upcomingVisits = visits
    .filter((v) => v.visitDate >= today && v.visitDate <= days[days.length - 1]!)
    .sort((a, b) => a.visitDate.localeCompare(b.visitDate));
  const counts = (f: string) => jobs.filter((j) => operationMatches(j, f, today)).length;
  const target = (status: string, extra: FieldSearch = {}) => ({
    tab: "overview",
    engineer: eng === "all" ? "" : eng,
    status,
    ...extra,
  });
  const name = (ids: string[]) =>
    ids
      .map(
        (id) =>
          ex.engineers.find((e) => e.id === id)?.name ||
          data.engineers.find((e) => e.id === id)?.name ||
          "Assigned team member",
      )
      .join(", ") || "Unassigned";
  const priorities = [
    "overdue",
    "unassigned",
    "customer",
    "kickoff",
    "configuration",
    "aip",
    "documentation",
    "missing_plan",
  ].filter((f) => counts(f) > 0);
  const plantGroups = [
    ...new Set(
      jobs
        .filter(openOperation)
        .map((j) => j.plantId || j.plantName || j.customerName || "Unspecified"),
    ),
  ].map((key) => ({
    key,
    list: jobs.filter(
      (j) =>
        (j.plantId || j.plantName || j.customerName || "Unspecified") === key && openOperation(j),
    ),
  }));
  const weeks = weeklyCompletions(jobs, today),
    maxWeek = Math.max(1, ...weeks.map((w) => w.jobs.length));
  const entries = days.flatMap((day) =>
    dailyEntries(day, field.activities, visits, jobs, ex.updates),
  );
  const jobLink = (j: (typeof jobs)[number]) => ({ tab: "jobs", job: j.id });
  const row = (j: (typeof jobs)[number]) => {
    const p = equipmentProgress([j]);
    return (
      <Link
        key={j.id}
        to="/execution"
        search={jobLink(j)}
        className="grid gap-2 border-t border-line/60 px-4 py-3 text-sm first:border-t-0 hover:bg-muted/60 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center"
      >
        <div className="min-w-0">
          <div className="truncate font-semibold">
            {j.plantName || j.customerName || "Plant not set"}
          </div>
          <div className="text-xs text-mute">
            {j.customerName} · {installTypeLabel[j.installationType]}
          </div>
        </div>
        <div className="min-w-0">
          <div className="truncate text-xs">{name(jobEngineerIds(j))}</div>
          <div className="text-xs text-mute">
            {j.pendingReason || j.pendingRemark || operationLabels[operationStage(j)]} ·{" "}
            {operationDate(j) ? fmtDate(operationDate(j)) : "Date not set"}
            {isOverdue(j, today) && j.plannedEnd ? (
              <span className="ml-1 font-medium text-sev-high">
                · {daysBetween(j.plannedEnd, today)}{" "}
                {daysBetween(j.plannedEnd, today) === 1 ? "day" : "days"} overdue
              </span>
            ) : null}
          </div>
        </div>
        <div className="text-xs font-medium text-signal">
          {p.percent === null ? "Plan not set" : `${p.percent}% equipment`}{" "}
          <ArrowUpRight className="inline size-3" />
        </div>
      </Link>
    );
  };
  if (ex.loadError)
    return (
      <Panel title="Execution records unavailable">
        <p className="p-4 text-sm">
          Could not load Execution records. Refresh to try again; totals are not available.
        </p>
      </Panel>
    );
  if (!ex.ready)
    return (
      <p role="status" className="p-4 text-sm text-mute">
        Loading Execution operations…
      </p>
    );
  return (
    <div
      data-testid={management ? "execution-management-center" : "execution-operations-center"}
      className="grid min-w-0 gap-5"
    >
      <div className="grid gap-3 rounded-xl border border-line bg-signal/5 p-4 sm:flex sm:items-center sm:justify-between">
        <div>
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-signal">
            Forbes Marshall / Execution operations
          </div>
          <h2 className="text-xl font-semibold tracking-tight">
            {management ? "Management command summary" : "Execution Operations Control Center"}
          </h2>
          <p className="mt-1 text-xs text-mute">
            {management
              ? "Exceptions first. Commitments next."
              : "Assignments, installation progress and field commitments."}{" "}
            Live saved records · {fmtDate(today)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {manager ? (
            <Select
              aria-label="Operations engineer"
              value={eng}
              onChange={(e) => {
                void navigate({
                  to: management ? "/" : "/execution",
                  search: management
                    ? { view: "execution", engineer: e.target.value, span: search.span || "" }
                    : { ...search, tab: "overview", engineer: e.target.value },
                });
              }}
            >
              <option value="all">All Execution engineers</option>
              {ex.engineers
                .filter((e) => e.status === "active" && e.role === "engineer")
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
            </Select>
          ) : null}
          <Link
            to="/execution"
            search={{ tab: "review", engineer: eng === "all" ? "" : eng }}
            className="rounded-md border border-line bg-panel px-3 py-2 text-xs font-medium text-signal"
          >
            Meeting review ↗
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 xl:grid-cols-8">
        {[
          ["all", Layers3],
          ["unassigned", Users],
          ["scheduled", CalendarDays],
          ["in_progress", Wrench],
          ["pending", AlertTriangle],
          ["ready", CheckCircle2],
          ["completed", CheckCircle2],
          ["overdue", AlertTriangle],
        ].map(([key, Icon]) => {
          const k = key as string,
            I = Icon as typeof Layers3;
          return (
            <Link
              key={k}
              to="/execution"
              search={target(k)}
              className={cn(
                "group grid gap-2 rounded-lg border border-line border-t-2 bg-panel p-3 transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-signal",
                k === "overdue" && counts(k) > 0 ? "border-t-sev-high" : "border-t-signal",
              )}
            >
              <div className="flex items-center justify-between text-signal">
                <I className="size-4" />
                <ArrowUpRight className="size-3" />
              </div>
              <span className="num text-3xl font-semibold">{counts(k)}</span>
              <span className="text-[11px] leading-4 text-mute">{operationLabels[k]}</span>
            </Link>
          );
        })}
      </div>
      {(!management && !!search.status) ||
      (!management &&
        (search.plant || search.customer || search.type || search.from || search.to)) ? (
        <Panel
          title={`${operationLabels[filter] || installTypeLabel[filter as keyof typeof installTypeLabel] || filter} — ${selected.length} records`}
          meta={
            <Link
              to="/execution"
              search={{ tab: "overview", engineer: eng }}
              className="text-signal"
            >
              Clear filters
            </Link>
          }
        >
          <p className="px-4 py-2 text-xs text-mute">
            {search.customer || search.type || ""}{" "}
            {search.from && `${fmtDate(search.from)} – ${fmtDate(search.to || search.from)}`}
          </p>
          {selected.map(row)}
          {!selected.length ? <Empty>No matching records.</Empty> : null}
        </Panel>
      ) : null}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <Panel title="Execution pipeline" meta="Exclusive stages · all saved jobs">
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
            {operationStages.map((s) => (
              <Link
                key={s}
                to="/execution"
                search={target(s)}
                className="rounded-lg border border-line bg-base p-3 hover:bg-muted"
              >
                <span className="num text-2xl font-semibold text-signal">{counts(s)}</span>
                <div className="mt-1 text-xs text-mute">{operationLabels[s]}</div>
                <div className="mt-2 h-1.5 rounded-full bg-line">
                  <div
                    className="h-full rounded-full bg-signal"
                    style={{ width: `${jobs.length ? (100 * counts(s)) / jobs.length : 0}%` }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </Panel>
        <Panel title="Today's priority action queue" meta="Counts can overlap">
          <div className="divide-y divide-line/60">
            {priorities.map((f) => (
              <Link
                key={f}
                to="/execution"
                search={target(f)}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-muted"
              >
                <span>{operationLabels[f]}</span>
                <span className="num rounded-md bg-signal/10 px-2 py-1 font-semibold text-signal">
                  {counts(f)} ↗
                </span>
              </Link>
            ))}
            {!priorities.length ? <Empty>No recorded exceptions.</Empty> : null}
          </div>
        </Panel>
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Panel title="Recorded installation output" meta="All non-cancelled jobs">
          <div className="grid grid-cols-2 gap-3 p-4">
            {[
              ["sensors", progress.sensors, progress.plannedSensors],
              ["machines", progress.machines, progress.plannedMachines],
            ].map(([key, value, plan]) => (
              <Link
                key={key}
                to="/execution"
                search={target(String(key))}
                className="rounded-lg bg-base p-3"
              >
                <div className="num text-2xl font-semibold text-signal">{value}</div>
                <div className="mt-1 text-xs text-mute">
                  {operationLabels[String(key)]} / {plan} planned ↗
                </div>
              </Link>
            ))}
          </div>
          <p className="px-4 pb-4 text-xs text-mute">
            {progress.percent === null
              ? "Equipment completion unavailable: no quantities planned."
              : `${progress.percent}% of planned equipment complete. Capped per job; unplanned output is excluded from percentage.`}
          </p>
        </Panel>
        <Panel title="Weekly job completions" meta="Four calendar weeks">
          <div className="grid gap-3 p-4">
            {weeks.map((w) => (
              <Link
                key={w.from}
                to="/execution"
                search={target("completed", { from: w.from, to: w.to })}
                className="grid grid-cols-[90px_minmax(0,1fr)_auto] items-center gap-2 text-xs"
              >
                <span className="text-mute">{fmtDate(w.from)}</span>
                <div className="h-5 rounded bg-line/40">
                  <div
                    className="h-full rounded bg-signal"
                    style={{ width: `${(100 * w.jobs.length) / maxWeek}%` }}
                  />
                </div>
                <span className="num font-semibold">{w.jobs.length} ↗</span>
              </Link>
            ))}
          </div>
          <p className="px-4 pb-4 text-xs text-mute">
            Completion dates only. Daily equipment increments are not recorded, so no invented
            weekly sensor totals.
          </p>
        </Panel>
        <Panel title="Job mix" meta="All saved job types">
          <div className="grid grid-cols-2 gap-2 p-4">
            {Object.entries(installTypeLabel).map(([key, label]) => (
              <Link
                key={key}
                to="/execution"
                search={target("all", { type: key })}
                className="rounded-md border border-line p-2 text-xs hover:bg-muted"
              >
                <div className="num text-xl font-semibold text-signal">
                  {jobs.filter((j) => j.installationType === key).length}
                </div>
                {label} ↗
              </Link>
            ))}
          </div>
        </Panel>
      </div>
      <Panel
        title={`Upcoming commitments — next ${range} days`}
        meta={
          <div className="flex gap-2">
            {[7, 30].map((n) => (
              <Link
                key={n}
                to={management ? "/" : "/execution"}
                search={
                  management
                    ? { view: "execution", engineer: eng, span: String(n) }
                    : { ...search, tab: "overview", span: String(n) }
                }
                className={cn(
                  "rounded border border-line px-2 py-1",
                  range === n ? "bg-signal text-signal-foreground" : "text-signal",
                )}
              >
                {n} days
              </Link>
            ))}
            <Link
              to="/execution"
              search={{ tab: "schedule", span: range === 30 ? "month" : "week", engineer: eng }}
            >
              Calendar ↗
            </Link>
          </div>
        }
      >
        <div className="grid gap-4 p-4 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-mute">
              Installations / jobs · {upcoming.length} ·{" "}
              {upcoming.filter((j) => operationDate(j) === today).length} today
            </h3>
            {upcoming.slice(0, management ? 5 : 10).map(row)}
            {!upcoming.length ? <Empty>No jobs scheduled in this window.</Empty> : null}
            {upcoming.length > (management ? 5 : 10) ? (
              <Link
                to="/execution"
                search={target("all", { from: today, to: days[days.length - 1] || today })}
                className="text-xs text-signal"
              >
                View all {upcoming.length} commitments ↗
              </Link>
            ) : null}
          </div>
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-mute">
              Site visits · {upcomingVisits.length} ·{" "}
              {upcomingVisits.filter((v) => v.visitDate === today).length} today
            </h3>
            {upcomingVisits.slice(0, management ? 5 : 10).map((v) => (
              <Link
                key={v.id}
                to="/execution"
                search={{ tab: "daily", date: v.visitDate, engineer: eng }}
                className="block border-t border-line/60 py-3 text-sm hover:bg-muted"
              >
                <div className="font-medium">
                  {data.plants.find((p) => p.id === v.plantId)?.name || v.location || "Site visit"}
                </div>
                <div className="text-xs text-mute">
                  {fmtDate(v.visitDate)} · {siteVisitTypeLabel[v.visitType]} · {name(v.engineerIds)}
                </div>
                <p className="text-xs">{v.purpose || v.nextAction || "Open daily plan"} ↗</p>
              </Link>
            ))}
            {!upcomingVisits.length ? <Empty>No site visits scheduled.</Empty> : null}
            {upcomingVisits.length > (management ? 5 : 10) ? (
              <Link
                to="/execution"
                search={{ tab: "visits", engineer: eng }}
                className="text-xs text-signal"
              >
                Open all site visits ↗
              </Link>
            ) : null}
          </div>
        </div>
      </Panel>
      {management ? (
        <Panel title="Engineer commitments today" meta="Planned work, not attendance">
          <div className="grid gap-2 p-4 sm:grid-cols-3">
            {engineers.map((e) => {
              const plan = plannerDay(e.id, today, entries, leaves, settings);
              return (
                <Link
                  key={e.id}
                  to="/execution"
                  search={{ tab: "daily", date: today, engineer: e.id }}
                  className="rounded-lg border border-line p-3 text-sm hover:bg-muted"
                >
                  <div className="font-semibold">{e.name}</div>
                  <div className="mt-1 text-xs text-signal">
                    {plan.label === "Remote" ? "Remote support" : plan.label}
                    {plan.overlap ? " · overlapping commitments" : ""}
                  </div>
                  <div className="mt-1 text-xs text-mute">
                    {jobs.filter((j) => openOperation(j) && onJob(j, e.id)).length} open assignments
                    · {plan.work.length} planned entries ↗
                  </div>
                </Link>
              );
            })}
          </div>
          {field.isError ? (
            <p className="px-4 pb-3 text-xs text-sev-high">
              Daily work unavailable; commitments may be incomplete.
            </p>
          ) : null}
        </Panel>
      ) : null}
      {!management ? (
        <>
          <Panel title="Engineer workload — next 7 days" meta="Planned work, not attendance">
            <div className="overflow-x-auto p-4">
              <div className="min-w-[650px]">
                <div className="grid grid-cols-[180px_repeat(7,minmax(0,1fr))] gap-1 text-[10px] text-mute">
                  <span>Engineer / assignments</span>
                  {days.slice(0, 7).map((d) => (
                    <span key={d} className="text-center">
                      {fmtDate(d)}
                    </span>
                  ))}
                </div>
                {engineers.map((e) => (
                  <div
                    key={e.id}
                    className="mt-2 grid grid-cols-[180px_repeat(7,minmax(0,1fr))] gap-1"
                  >
                    <Link
                      to="/execution"
                      search={{ tab: "daily", engineer: e.id, date: today }}
                      className="pr-2 text-xs font-medium"
                    >
                      {e.name}
                      <div className="mt-1 text-[10px] font-normal text-mute">
                        {jobs.filter((j) => openOperation(j) && onJob(j, e.id)).length} open
                        assignments
                      </div>
                    </Link>
                    {days.slice(0, 7).map((d) => {
                      const plan = plannerDay(e.id, d, entries, leaves, settings);
                      return (
                        <Link
                          key={d}
                          to="/execution"
                          search={{ tab: "daily", engineer: e.id, date: d }}
                          title={`${e.name}: ${plan.label}; ${plan.work.length} planned entries${plan.overlap ? "; overlapping commitments" : ""}`}
                          className={cn(
                            "grid min-h-12 place-items-center rounded border border-line px-1 text-center text-[10px]",
                            plan.work.length ? "bg-signal/10 text-signal" : "bg-base text-mute",
                          )}
                        >
                          <span>
                            {plan.label === "Remote" ? "Remote support" : plan.label}
                            {plan.overlap ? " · overlap" : ""}
                          </span>
                          <span>{plan.work.length ? `${plan.work.length} entries` : "—"}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
            <p className="px-4 pb-3 text-xs text-mute">
              Site · Office · Remote support · Travel · Leave · WFH · Holiday / Off · Unplanned.
              Open a day for details; unplanned does not mean absent.
            </p>
            {field.isError ? (
              <p className="px-4 pb-3 text-xs text-sev-high">
                Daily work could not be loaded; workload cells may be incomplete.
              </p>
            ) : null}
          </Panel>
          <Panel
            title="Plant-wise installation progress"
            meta={`${plantGroups.length} plants with open jobs`}
          >
            <div className="grid gap-3 p-4 md:grid-cols-2">
              {plantGroups.map(({ key, list }) => {
                const p = equipmentProgress(list),
                  first = list[0];
                return (
                  <Link
                    key={key}
                    to="/execution"
                    search={target("all", {
                      plant: key,
                    })}
                    className="rounded-lg border border-line p-3 hover:bg-muted"
                  >
                    <div className="flex justify-between gap-3 text-sm">
                      <span className="font-semibold">
                        {first?.plantName || first?.customerName || "Plant not set"}
                      </span>
                      <span className="shrink-0 text-signal">
                        {p.percent === null ? "No plan" : `${p.percent}%`}
                      </span>
                    </div>
                    <div className="my-2 h-2 rounded bg-line/50">
                      <div
                        className="h-full rounded bg-signal"
                        style={{ width: `${p.percent || 0}%` }}
                      />
                    </div>
                    <div className="text-xs text-mute">
                      {list.length} open jobs · Sensors {p.sensors}/{p.plannedSensors} · Machines{" "}
                      {p.machines}/{p.plannedMachines}
                    </div>
                  </Link>
                );
              })}
              {!plantGroups.length ? <Empty>No plants with open execution jobs.</Empty> : null}
            </div>
          </Panel>
          <Panel title="Operational job register" meta={`${jobs.length} scoped records`}>
            {jobs.slice(0, 10).map(row)}
            {jobs.length > 10 ? (
              <Link
                to="/execution"
                search={{ tab: "jobs", engineer: eng }}
                className="block p-4 text-xs text-signal"
              >
                Open full job register ({jobs.length}) ↗
              </Link>
            ) : null}
            {!jobs.length ? <Empty>No execution jobs.</Empty> : null}
          </Panel>
        </>
      ) : null}
      {field.isPending ? (
        <p role="status" className="text-xs text-mute">
          Loading written daily updates…
        </p>
      ) : field.isError ? (
        <p role="alert" className="text-sm text-sev-high">
          Written daily updates could not be loaded. Refresh to retry.
        </p>
      ) : (
        <TeamDayUpdates
          compact={management}
          engineers={engineers}
          submissions={field.submissions.filter((s) => s.work_date === today)}
          date={today}
        />
      )}
      {manager ? <CustomerCoverageSummary /> : null}
    </div>
  );
}
