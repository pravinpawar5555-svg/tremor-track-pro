import { CustomerTodayShortcuts, CustomerCoverageSummary } from "./CustomerSupport";
import { useCustomerSupport, technicalWorkEntries } from "@/lib/customer-support";
import { useEffect, useMemo, useState } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ClipboardList,
  MapPin,
  Building2,
  ArrowRight,
  Clock3,
  Download,
  Plus,
  Plane,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button, Empty, Field, Panel, Select, TextArea, TextInput } from "./ui";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  activityTypes,
  activityStatuses,
  activityError,
  fieldEngineerFor,
  blankActivity,
  carriedActivity,
  dailyEntries,
  historyEntries,
  historyRange,
  nextWorkingDate,
  plannerDay,
  shiftDate,
  type FieldActivity,
  type WorkEntry,
  type ActivityStatus,
  type WorkLocation,
} from "@/lib/execution-field";
import { useFieldWork } from "@/lib/execution-field-data";
import { useLeaves, useWorkloadSettings, leaveOn } from "@/lib/workload";
import { useData, todayIso, fmtDate } from "@/lib/store";
import {
  useExecution,
  siteVisitTypeLabel,
  type ExecSiteVisit,
  type ExecJob,
} from "@/lib/execution";
import {
  MobileToday,
  MobileDailyReview,
  MobileAgenda,
  MobileActivityCard,
} from "./ExecutionMobile";
import { mobileStatusMatches } from "@/lib/execution-mobile";
import { ExecutionAttachment } from "./ExecutionAttachment";
import {
  ActivityCallFields,
  ActivityTechnicalFields,
  useExecutionDraft,
  useConnection,
} from "./ExecutionActivityExtras";
import { cn } from "@/lib/utils";
import { SubmittedDayNote, TeamDayUpdates, DayUpdateRegister } from "./ExecutionDayUpdates";
export interface FieldSearch {
  tab?: string;
  job?: string;
  date?: string;
  engineer?: string;
  range?: string;
  from?: string;
  to?: string;
  customer?: string;
  plant?: string;
  branch?: string;
  type?: string;
  status?: string;
  span?: string;
  action?: string;
  request?: string;
}
type Mode = "overview" | "daily" | "history" | "planner";
const locations = { site: "Site", office: "Office", remote: "Remote", travel: "Travel" };
const typeLabel = (type: string) =>
  activityTypes[type] || siteVisitTypeLabel[type as keyof typeof siteVisitTypeLabel] || type;
const statusLabel = (status: string) =>
  activityStatuses[status as ActivityStatus] || status.replaceAll("_", " ");
const tone = (status: string) =>
  status === "completed"
    ? "bg-sev-low/10 text-sev-low"
    : status === "pending" || status === "rescheduled" || status === "on_hold"
      ? "bg-sev-medium/10 text-sev-medium"
      : "bg-signal/10 text-signal";
export function ExecutionFieldWork({
  mode,
  search,
  onSearch,
  onJob,
  onVisit,
}: {
  mode: Mode;
  search: FieldSearch;
  onSearch: (value: Partial<FieldSearch>) => void;
  onJob: (id: string) => void;
  onVisit: (v: ExecSiteVisit) => void;
}) {
  const data = useData(),
    ex = useExecution(),
    settings = useWorkloadSettings(),
    leaves = useLeaves();
  const { user } = getRouteApi("/_authenticated").useRouteContext();
  const manager = data.role === "manager";
  const mine = fieldEngineerFor(ex.engineers, user.id, data.currentUserId);
  const today = todayIso(),
    date = search.date || today;
  const range = search.range || "month";
  const bounds =
    mode === "history" || (mode === "overview" && !!search.range && search.range !== "today")
      ? range === "custom"
        ? [search.from || today, search.to || today]
        : historyRange(range, today)
      : mode === "planner"
        ? search.span === "today"
          ? [date, date]
          : search.span === "month"
            ? historyRange("month", date)
            : historyRange("week", date)
        : [date, date];
  const from = bounds[0] || date,
    to = bounds[1] || date;
  const field = useFieldWork(user.id, from, to);
  const technical = useCustomerSupport(user.id, manager);
  const engineer = manager ? search.engineer || "all" : mine?.id || "unlinked";
  const [editing, setEditing] = useState<FieldActivity | null>(null),
    [submitting, setSubmitting] = useState(false),
    [note, setNote] = useState("");
  const [page, setPage] = useState(1),
    [exporting, setExporting] = useState(false);
  const summary = useQuery({
    queryKey: ["execution-summary", user.id, from, to, field.dataUpdatedAt],
    enabled: !!data.currentUserId,
    queryFn: async () => {
      const result = await supabase.rpc("execution_field_summary", { p_from: from, p_to: to });
      if (result.error) throw result.error;
      return result.data;
    },
  });
  const engineerList = ex.engineers.filter((e) => manager || e.id === mine?.id);
  const nameOf = (id: string) => ex.engineers.find((e) => e.id === id)?.name || "Unknown engineer";
  const plantOf = (id: string) => data.plants.find((p) => p.id === id);
  const matches = (entry: WorkEntry) =>
    (engineer === "all" || entry.engineerIds.includes(engineer)) &&
    (!search.customer ||
      [plantOf(entry.plantId)?.name, plantOf(entry.plantId)?.customer, entry.customer]
        .join(" ")
        .toLowerCase()
        .includes(search.customer.toLowerCase())) &&
    (!search.type || entry.type === search.type) &&
    mobileStatusMatches(entry.status, search.status || "") &&
    (!search.branch ||
      entry.engineerIds.some(
        (id) => ex.engineers.find((e) => e.id === id)?.branch === search.branch,
      ));
  const entries = useMemo(
    () =>
      [...technicalWorkEntries(technical.comms,technical.events,technical.requests).filter(e=>e.date>=from&&e.date<=to), ...(mode === "history" || (mode === "overview" && from !== to)
        ? historyEntries(field.activities, ex.siteVisits, ex.jobs, ex.updates).filter(
            (e) => e.date >= from && e.date <= to,
          )
        : dailyEntries(date, field.activities, ex.siteVisits, ex.jobs, ex.updates))],
    [mode, date, from, to, field.activities, ex.siteVisits, ex.jobs, ex.updates,technical.comms,technical.events,technical.requests],
  );
  const shown = entries.filter(matches);
  const dayEntries = entries.filter((e) => engineer === "all" || e.engineerIds.includes(engineer));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [preferredLocation, setPreferredLocation] = useState("office");
  const online = useConnection();
  const submission = field.submissions.find(
    (s) => s.engineer_id === engineer && s.work_date === date,
  );
  const openEntry = (entry: WorkEntry) => {
    if (entry.source === "activity")
      setEditing(field.activities.find((a) => a.id === entry.sourceId) ?? null);
    else if (entry.source === "visit") {
      const visit = ex.siteVisits.find((v) => v.id === entry.sourceId);
      if (visit) onVisit(visit);
    } else if(entry.source === "support") onSearch({tab:"support",request:entry.sourceId});
    else if(entry.source === "communication") onSearch({tab:"customers",customer:plantOf(entry.plantId)?.name||""});
    else onJob(entry.sourceId);
  };
  const setFilter = (value: Partial<FieldSearch>) => {
    setPage(1);
    onSearch(value);
  };
  const add = (type?: string, location?: WorkLocation) => {
    if (!manager && !mine) {
      toast.error("Your login needs a linked Execution engineer record.");
      return;
    }
    setEditing({
      ...blankActivity(
        date,
        engineer === "all"
          ? mine?.id || engineerList.find((e) => e.status === "active")?.id || ""
          : engineer,
      ),
      ...(type ? { activity_type: type } : {}),
      location_type:
        location ||
        (["site", "office", "remote", "travel"].includes(preferredLocation)
          ? (preferredLocation as WorkLocation)
          : "office"),
    });
  };
  useEffect(() => {
    if (search.action && ex.ready && !field.isPending) {
      if (search.action === "review") setReviewOpen(true);
      else add(search.action === "add" ? undefined : search.action);
      onSearch({ action: "" });
    }
  }, [search.action, ex.ready, field.isPending]);
  const metrics =
    summary.data?.filter((s) => engineer === "all" || s.engineer_id === engineer) ?? [];
  const total = (key: keyof (typeof metrics)[number]) =>
    metrics.reduce((n, s) => n + Number(s[key] || 0), 0);
  const filterBar = (
    <div className="grid gap-2 rounded-lg bg-panel p-3 ring-1 ring-line sm:grid-cols-2 lg:grid-cols-4">
      {mode === "history" || mode === "overview" ? (
        <Field label="Reporting period">
          <Select
            aria-label="Reporting period"
            value={mode === "overview" ? search.range || "today" : range}
            onChange={(e) => setFilter({ range: e.target.value })}
          >
            {Object.entries({
              today: "Today",
              yesterday: "Yesterday",
              week: "This week",
              last_week: "Last week",
              month: "This month",
              last_month: "Last month",
              year: "This year",
              custom: "Custom dates",
            }).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
      ) : (
        <Field label="Work date">
          <TextInput
            aria-label="Work date"
            type="date"
            value={date}
            onChange={(e) => setFilter({ date: e.target.value })}
          />
        </Field>
      )}
      {manager ? (
        <Field label="Execution engineer">
          <Select
            aria-label="Execution engineer"
            value={engineer}
            onChange={(e) => setFilter({ engineer: e.target.value })}
          >
            <option value="all">All engineers</option>
            {engineerList.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </Select>
        </Field>
      ) : (
        <div className="self-end py-2 text-sm font-medium">
          {mine?.name || "Execution identity not linked"}
        </div>
      )}
      {mode === "history" || mode === "overview" ? (
        <>
          <Field label="Customer / plant">
            <TextInput
              aria-label="Customer / plant filter"
              value={search.customer || ""}
              placeholder="Search customer or plant"
              onChange={(e) => setFilter({ customer: e.target.value })}
            />
          </Field>
          <Field label="Branch">
            <Select
              aria-label="Branch filter"
              value={search.branch || ""}
              onChange={(e) => setFilter({ branch: e.target.value })}
            >
              <option value="">All branches</option>
              {[...new Set(engineerList.map((e) => e.branch).filter(Boolean))].map((b) => (
                <option key={b}>{b}</option>
              ))}
            </Select>
          </Field>
          <Field label="Activity type">
            <Select
              aria-label="Activity type filter"
              value={search.type || ""}
              onChange={(e) => setFilter({ type: e.target.value })}
            >
              <option value="">All activity types</option>
              {[...new Set(entries.map((e) => e.type))].map((t) => (
                <option key={t} value={t}>
                  {typeLabel(t)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select
              aria-label="Status filter"
              value={search.status || ""}
              onChange={(e) => setFilter({ status: e.target.value })}
            >
              <option value="">All statuses</option>
              {[...new Set(entries.map((e) => e.status))].map((s) => (
                <option key={s} value={s}>
                  {statusLabel(s)}
                </option>
              ))}
            </Select>
          </Field>
          {range === "custom" ? (
            <>
              <Field label="From">
                <TextInput
                  aria-label="History from"
                  type="date"
                  value={from}
                  onChange={(e) => setFilter({ from: e.target.value })}
                />
              </Field>
              <Field label="To">
                <TextInput
                  aria-label="History to"
                  type="date"
                  value={to}
                  onChange={(e) => setFilter({ to: e.target.value })}
                />
              </Field>
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
  async function exportHistory(excel: boolean) {
    setExporting(true);
    try {
      const { exportFieldHistory } = await import("@/lib/execution-field-export");
      await exportFieldHistory({
        entries: shown,
        visits: ex.siteVisits.filter((v) =>
          shown.some((e) => e.source === "visit" && e.sourceId === v.id),
        ),
        jobs: ex.jobs.filter((j) => {
          const d = (
            j.completedAt ||
            j.actualStart ||
            j.plannedStart ||
            j.expectedDate ||
            j.createdAt
          ).slice(0, 10);
          return (
            d >= from &&
            d <= to &&
            matches({
              key: j.id,
              source: "job",
              sourceId: j.id,
              date: d,
              engineerIds: [j.assignedEngineerId, j.secondaryEngineerId, ...j.engineerIds].filter(
                Boolean,
              ),
              plantId: j.plantId,
              customer: j.plantName || j.customerName,
              type: j.installationType,
              planned: j.notes,
              output: "",
              location: "site",
              status: j.status,
              pending: j.pendingRemark,
              next: "",
              lastUpdate: "",
            })
          );
        }),
        summaries: metrics,
        submissions: field.submissions.filter(
          (s) =>
            s.work_date >= from &&
            s.work_date <= to &&
            (engineer === "all" || s.engineer_id === engineer),
        ),
        engineers: ex.engineers,
        plants: data.plants,
        excel,
        from,
        to,
      });
      toast.success(excel ? "Excel workbook downloaded" : "CSV downloaded");
    } catch {
      toast.error("Could not export work history.");
    } finally {
      setExporting(false);
    }
  }
  return (
    <div className="grid min-w-0 gap-4">
      <CustomerTodayShortcuts />
      {mode === "overview" && manager ? <CustomerCoverageSummary /> : null}
      {!online ? (
        <div role="status" className="rounded-xl bg-sev-medium/10 p-3 text-sm text-sev-medium">
          Offline — unsaved forms stay on this device. Reconnect before saving or submitting.
        </div>
      ) : null}
      <div className="hidden md:block">{filterBar}</div>
      <div className="flex min-w-0 items-center justify-between gap-2 md:hidden">
        <TextInput
          className="max-w-44"
          aria-label="Mobile work date"
          type="date"
          value={date}
          onChange={(e) => setFilter({ date: e.target.value })}
        />
        <Button onClick={() => setFiltersOpen(true)}>
          <SlidersHorizontal className="size-4" />
          Filters
        </Button>
      </div>
      {filtersOpen ? (
        <Sheet open onOpenChange={setFiltersOpen}>
          <SheetContent
            side="bottom"
            className="execution-form max-h-[85dvh] overflow-y-auto rounded-t-2xl"
          >
            <SheetHeader>
              <SheetTitle>
                {mode === "history" ? "Work History filters" : "Work filters"}
              </SheetTitle>
            </SheetHeader>
            <div className="my-4">{filterBar}</div>
            <Button
              variant="solid"
              className="w-full justify-center"
              onClick={() => setFiltersOpen(false)}
            >
              Show results
            </Button>
          </SheetContent>
        </Sheet>
      ) : null}
      {!ex.ready && !ex.loadError ? (
        <div role="status">Loading assigned jobs, visits and engineers…</div>
      ) : null}
      {ex.loadError ? (
        <Panel>
          <div className="p-4 text-sm text-sev-high">{ex.loadError}</div>
        </Panel>
      ) : null}
      {field.isPending ? (
        <Panel>
          <Empty>Loading daily work…</Empty>
        </Panel>
      ) : field.isError || summary.isError ? (
        <Panel>
          <div className="p-4 text-sm text-sev-high">
            Work records could not be loaded.{" "}
            <Button
              onClick={() => {
                void field.refetch();
                void summary.refetch();
              }}
            >
              Retry
            </Button>
          </div>
        </Panel>
      ) : null}
      {ex.ready && !field.isPending && !field.isError && mode === "overview" ? (
        <>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
            {[
              [
                "Execution engineers",
                engineerList.filter((e) => e.status === "active").length,
                ClipboardList,
              ],
              [
                "At customer sites",
                engineerList.filter((e) =>
                  entries.some((x) => x.engineerIds.includes(e.id) && x.location === "site"),
                ).length,
                MapPin,
              ],
              [
                "Office / remote",
                engineerList.filter((e) =>
                  entries.some(
                    (x) =>
                      x.engineerIds.includes(e.id) && ["office", "remote"].includes(x.location),
                  ),
                ).length,
                Building2,
              ],
              [
                "Travelling",
                engineerList.filter((e) =>
                  entries.some((x) => x.engineerIds.includes(e.id) && x.location === "travel"),
                ).length,
                Plane,
                SlidersHorizontal,
              ],
              [
                "Updates not submitted",
                engineerList.filter(
                  (e) =>
                    e.status === "active" &&
                    !field.submissions.some((s) => s.engineer_id === e.id && s.work_date === date),
                ).length,
                Clock3,
              ],
            ].map(([label, n, Icon]) => {
              const I = Icon as typeof ClipboardList;
              return (
                <div
                  key={String(label)}
                  className="rounded-lg border-t-2 border-signal bg-panel p-3 ring-1 ring-line"
                >
                  <I className="mb-2 size-4 text-signal" />
                  <div className="num text-2xl font-semibold">{Number(n)}</div>
                  <div className="text-xs text-mute">{String(label)}</div>
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
            {[
              ["Recorded engineer entries", total("planned")],
              ["Completed", total("completed")],
              ["Pending / blocked", total("pending")],
              ["Upcoming jobs", total("upcoming_jobs")],
              ["Overdue jobs", total("overdue_jobs")],
            ].map(([label, n]) => (
              <div key={String(label)} className="rounded-lg bg-panel p-3 ring-1 ring-line">
                <div className="num text-xl font-semibold">{n}</div>
                <div className="text-xs text-mute">{label}</div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Execution team · daily work</h2>
            <span className="text-xs text-mute">Planned / recorded work, not live attendance</span>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {engineerList
              .filter((e) => e.status === "active")
              .map((e) => {
                const work = entries.filter((x) => x.engineerIds.includes(e.id)),
                  latest = work
                    .map((x) => x.lastUpdate)
                    .filter(Boolean)
                    .sort()
                    .at(-1),
                  submitted = field.submissions.find(
                    (s) => s.engineer_id === e.id && s.work_date === date,
                  );
                return (
                  <button
                    type="button"
                    key={e.id}
                    onClick={() => onSearch({ tab: "daily", engineer: e.id, date })}
                    className="grid gap-3 rounded-lg bg-panel p-4 text-left ring-1 ring-line hover:ring-signal"
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold">{e.name}</span>
                      <ArrowRight className="size-4 shrink-0 text-signal" />
                    </div>
                    <div className="text-xs text-mute">
                      {[...new Set(work.map((x) => locations[x.location]))].join(" / ") ||
                        "Location not recorded"}{" "}
                      · {e.branch || "Branch not recorded"}
                    </div>
                    <div className="break-words text-sm">
                      {work
                        .map((x) => plantOf(x.plantId)?.name || x.customer)
                        .filter(Boolean)
                        .join(" · ") || "No customer recorded"}
                    </div>
                    <div className="line-clamp-2 text-xs text-mute">
                      {work
                        .map((x) => x.planned)
                        .filter(Boolean)
                        .join(" · ") || "No daily plan recorded — not an inactivity indicator"}
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <span>
                        Planned <b>{work.length}</b>
                      </span>
                      <span>
                        Done <b>{work.filter((x) => x.status === "completed").length}</b>
                      </span>
                      <span>
                        Pending{" "}
                        <b>
                          {
                            work.filter((x) =>
                              ["pending", "rescheduled", "on_hold"].includes(x.status),
                            ).length
                          }
                        </b>
                      </span>
                    </div>
                    <div
                      className={cn(
                        "border-t border-line pt-2 text-xs",
                        submitted ? "text-sev-low" : "text-mute",
                      )}
                    >
                      {submitted ? "Day submitted" : "Not submitted"} ·{" "}
                      {latest ? new Date(latest).toLocaleString("en-GB") : submitted ? new Date(submitted.submitted_at).toLocaleString("en-GB") : "No update time"}
                    </div>
                    {submitted?.note ? (
                      <p className="line-clamp-6 whitespace-pre-wrap break-words text-xs">
                        {submitted.note}
                      </p>
                    ) : null}
                  </button>
                );
              })}
          </div>
        </>
      ) : null}
      {ex.ready && !field.isPending && !field.isError && mode === "daily" ? (
        <>
          <MobileToday
            entries={dayEntries}
            shown={shown}
            date={date}
            today={today}
            engineer={engineer === "all" ? "Execution team" : nameOf(engineer)}
            plants={data.plants}
            jobs={ex.jobs.filter(
              (j) =>
                engineer === "all" ||
                [j.assignedEngineerId, j.secondaryEngineerId, ...j.engineerIds].includes(engineer),
            )}
            status={search.status || ""}
            location={preferredLocation}
            onLocation={setPreferredLocation}
            onFilter={(status) => setFilter({ status })}
            submission={submission}
            locked={false}
            onAdd={add}
            onVisit={() => onSearch({ tab: "visits", action: "visit" })}
            onReview={() => setReviewOpen(true)}
            onOpen={openEntry}
            onEdit={(e, status) => {
              const a = field.activities.find((a) => a.id === e.sourceId);
              if (a) setEditing({ ...a, status: status as ActivityStatus });
            }}
            onStart={async (e) => {
              const a = field.activities.find((a) => a.id === e.sourceId);
              if (!a || field.save.isPending) return;
              try {
                await field.save.mutateAsync({ ...a, status: "in_progress" });
                toast.success("Work started");
              } catch {
                toast.error("Could not start work. Try again after reconnecting.");
              }
            }}
          />
          {engineer === "all" ? (
            <TeamDayUpdates
              engineers={engineerList}
              submissions={field.submissions}
              date={date}
              onOpen={(id) => onSearch({ tab: "daily", engineer: id, date })}
            />
          ) : submission ? (
            <SubmittedDayNote
              key={submission.id + (submission.updated_at || "")}
              submission={submission}
              engineer={nameOf(engineer)}
              editable={!manager && mine?.id === engineer}
              online={online}
              busy={field.updateNote.isPending}
              onSave={(text) => field.updateNote.mutateAsync({ id: submission.id, note: text })}
            />
          ) : null}
          <div className="hidden space-y-4 md:block">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold">Daily Execution Work</h2>
                <p className="text-xs text-mute">
                  Morning plan → actual output → end-of-day submission. Jobs and visits appear
                  automatically.
                </p>
              </div>
              <Button variant="solid" onClick={() => add()}>
                <Plus className="mr-1 size-4" />
                Add Activity
              </Button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                ["In plan", shown.length],
                ["Completed", shown.filter((e) => e.status === "completed").length],
                [
                  "Pending / blocked",
                  shown.filter((e) => ["pending", "rescheduled", "on_hold"].includes(e.status))
                    .length,
                ],
              ].map(([l, n]) => (
                <div key={String(l)} className="rounded-lg bg-panel p-3 ring-1 ring-line">
                  <b className="num text-xl">{n}</b>
                  <div className="text-xs text-mute">{l}</div>
                </div>
              ))}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {shown.map((e) => (
                <WorkCard
                  key={e.key}
                  entry={e}
                  engineers={e.engineerIds.map(nameOf).join(", ")}
                  plant={plantOf(e.plantId)?.name || e.customer}
                  onOpen={() => openEntry(e)}
                  locked={false}
                />
              ))}
            </div>
            {!shown.length ? (
              <Panel>
                <Empty>
                  {field.submissions.some(
                    (s) => s.work_date === date && (engineer === "all" || s.engineer_id === engineer),
                  )
                    ? "No separate activities were added for this date — the submitted daily update is shown above."
                    : "No work planned for this date. Add office, remote or travel work without creating a job."}
                </Empty>
              </Panel>
            ) : null}
            {engineer !== "all" && !submission ? (
              <Panel title="Submit daily update">
                <div className="grid gap-3 p-4">
                  <p className="text-xs text-mute">
                    Review your actual output and pending actions first. You can still add and edit
                    activities after submitting. No manager approval is required.
                  </p>
                  <TextArea
                    aria-label="Day submission note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Day summary / next priorities"
                  />
                  <Button
                    variant="solid"
                    disabled={
                      !online || field.submit.isPending || (!shown.length && !note.trim()) || date > today
                    }
                    onClick={() => setSubmitting(true)}
                  >
                    Submit day
                  </Button>
                </div>
              </Panel>
            ) : engineer === "all" ? (
              <p className="text-xs text-mute">
                Select one engineer to review or submit their day.
              </p>
            ) : null}
            {submitting ? (
              <Panel title="Confirm day submission">
                <div className="grid gap-3 p-4 text-sm">
                  {shown.filter((e) => e.status !== "completed").length} items remain unfinished;
                  their status stays unchanged.
                  <div className="flex gap-2">
                    <Button
                      variant="solid"
                      disabled={!online || field.submit.isPending}
                      onClick={async () => {
                        if (!online || field.submit.isPending || submission) return;
                        try {
                          await field.submit.mutateAsync({ engineer, date, note });
                          setSubmitting(false);
                          toast.success("Daily update submitted");
                        } catch {
                          toast.error("Could not submit the day. Refresh and try again.");
                        }
                      }}
                    >
                      Confirm submission
                    </Button>
                    <Button onClick={() => setSubmitting(false)}>Cancel</Button>
                  </div>
                </div>
              </Panel>
            ) : null}
          </div>
        </>
      ) : null}
      {ex.ready && !field.isPending && !field.isError && mode === "history" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Work History</h2>
              <p className="text-xs text-mute">
                {fmtDate(from)} – {fmtDate(to)} · {shown.length} records · original work, visits and
                job updates
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                disabled={exporting || (!shown.length && !field.submissions.length) || summary.isPending || summary.isError}
                onClick={() => void exportHistory(false)}
              >
                <Download className="mr-1 size-4" />
                CSV
              </Button>
              <Button
                variant="solid"
                disabled={exporting || summary.isPending || summary.isError}
                onClick={() => void exportHistory(true)}
              >
                {exporting ? "Preparing…" : "Excel · 4 sheets"}
              </Button>
            </div>
          </div>
          <DayUpdateRegister
            submissions={field.submissions.filter(
              (s) =>
                s.work_date >= from &&
                s.work_date <= to &&
                (engineer === "all" || s.engineer_id === engineer),
            )}
            nameOf={nameOf}
          />
          <Panel title="Date-wise activity register">
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-mute">
                    {[
                      "Date / engineer",
                      "Customer",
                      "Activity / plan",
                      "Actual output",
                      "Location / status",
                      "Pending / next",
                      "",
                    ].map((h, i) => (
                      <th key={i} className="p-3">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.slice((page - 1) * 50, page * 50).map((e) => (
                    <tr key={e.key} className="border-b border-line/60 align-top">
                      <td className="p-3 whitespace-nowrap">
                        {fmtDate(e.date)}
                        <div className="text-mute">{e.engineerIds.map(nameOf).join(", ")}</div>
                      </td>
                      <td className="p-3">{plantOf(e.plantId)?.name || e.customer || "—"}</td>
                      <td className="max-w-64 p-3">
                        <b>{typeLabel(e.type)}</b>
                        <div className="mt-1">{e.planned}</div>
                        <span className="text-mute">
                          {e.source === "activity"
                            ? "Standalone activity"
                            : e.source === "visit"
                              ? "Site visit"
                              : e.source === "support" ? "Technical support" : e.source === "communication" ? "Customer communication" : "Job update"}
                        </span>
                      </td>
                      <td className="max-w-64 p-3 whitespace-pre-wrap">
                        {e.output || "Not recorded"}
                      </td>
                      <td className="p-3">
                        {locations[e.location]}
                        <div className={cn("mt-1 rounded px-2 py-1", tone(e.status))}>
                          {statusLabel(e.status)}
                        </div>
                      </td>
                      <td className="max-w-64 p-3">
                        {e.pending || "—"}
                        <div className="mt-1 text-mute">{e.next}</div>
                      </td>
                      <td className="p-3">
                        <Button onClick={() => openEntry(e)}>View</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid gap-3 p-3 md:hidden">
              {[...new Set(shown.slice((page - 1) * 50, page * 50).map((e) => e.date))]
                .sort()
                .reverse()
                .map((d) => (
                  <section key={d} className="grid gap-3">
                    <h3 className="font-semibold">{fmtDate(d)}</h3>
                    {shown
                      .slice((page - 1) * 50, page * 50)
                      .filter((e) => e.date === d)
                      .map((e) => (
                        <MobileActivityCard
                          key={e.key}
                          entry={e}
                          plant={plantOf(e.plantId)?.name || e.customer}
                          onOpen={() => openEntry(e)}
                          locked={true}
                        />
                      ))}
                  </section>
                ))}
            </div>
            {!shown.length ? <Empty>No work history matches these filters.</Empty> : null}
            {shown.length > 50 ? (
              <div className="flex justify-between p-3">
                <Button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <span className="text-xs">
                  Page {page} / {Math.ceil(shown.length / 50)}
                </span>
                <Button disabled={page * 50 >= shown.length} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            ) : null}
          </Panel>
          <Panel title="Engineer output summary">
            <div className="grid gap-4 p-4">
              {" "}
              <p className="text-xs text-mute">
                Period / engineer / branch summaries use all permitted recorded work, independent of
                row type/status/customer filters. Unique days are recorded work, not attendance.
                Sensor quantities below are visit outputs, not lifetime job totals.
              </p>
              {metrics
                .filter(
                  (s) =>
                    !search.branch ||
                    ex.engineers.find((e) => e.id === s.engineer_id)?.branch === search.branch,
                )
                .map((s) => {
                  const totalDays = Number(s.working_days) || 1;
                  const leaveDays = Array.from(
                    {
                      length: Math.max(
                        0,
                        Math.round(
                          (new Date(to + "T12:00Z").getTime() -
                            new Date(from + "T12:00Z").getTime()) /
                            86400000,
                        ) + 1,
                      ),
                    },
                    (_, i) => shiftDate(from, i),
                  ).filter(
                    (d) =>
                      leaveOn(leaves, s.engineer_id, d) &&
                      !settings.holidays.includes(d) &&
                      !settings.nonWorkingDays.includes(new Date(d + "T12:00Z").getUTCDay()),
                  ).length;
                  return (
                    <div key={s.engineer_id}>
                      <div className="mb-2 font-medium">{nameOf(s.engineer_id)}</div>
                      <div className="flex h-2 overflow-hidden rounded-full bg-base">
                        {[
                          ["site_days", "bg-signal"],
                          ["office_days", "bg-sev-low"],
                          ["remote_days", "bg-sev-advisory"],
                          ["travel_days", "bg-sev-medium"],
                        ].map(([k, c]) => (
                          <div
                            key={k}
                            className={c}
                            style={{
                              width: `${(Number(s[k as keyof typeof s] || 0) / totalDays) * 100}%`,
                            }}
                          />
                        ))}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute">
                        <span>Site {s.site_days}</span>
                        <span>Office {s.office_days}</span>
                        <span>Remote {s.remote_days}</span>
                        <span>Travel {s.travel_days}</span>
                        <span>Recorded work days {s.working_days}</span>
                        <span>Approved leave {leaveDays}</span>
                        <span>Calls {s.customer_calls}</span>
                        <span>Installations {s.installations}</span>
                        <span>Sensors installed {s.sensors_installed}</span>
                        <span>Issues resolved {s.issues_resolved}</span>
                        <span>Completed jobs {s.completed_jobs}</span>
                        <span>Pending {s.pending}</span>
                      </div>
                    </div>
                  );
                })}
            </div>
          </Panel>
        </>
      ) : null}
      {ex.ready && !field.isPending && !field.isError && mode === "planner" ? (
        <>
          <div className="rounded-lg bg-panel p-3 text-xs text-mute ring-1 ring-line">Site · Office · Remote support · Travel · Approved leave / WFH · Named holidays / Off. A day may have several work types; open it for details. Submitted notes alone do not identify a work type.</div>
          <MobileAgenda
            key={date + (search.span || "week")}
            from={from}
            to={to}
            date={date}
            span={search.span || "week"}
            entriesFor={(d) =>
              dailyEntries(d, field.activities, ex.siteVisits, ex.jobs, ex.updates).filter(matches)
            }
            customer={(e) => plantOf(e.plantId)?.name || e.customer}
            onSearch={onSearch}
            onOpen={openEntry}
          />
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Engineer Workload Planner</h2>
              <div className="flex gap-2">
                <Button
                  onClick={() => onSearch({ span: "week" })}
                  variant={search.span !== "month" ? "solid" : "ghost"}
                >
                  Week
                </Button>
                <Button
                  onClick={() => onSearch({ span: "month" })}
                  variant={search.span === "month" ? "solid" : "ghost"}
                >
                  Month
                </Button>
              </div>
            </div>
            <p className="text-xs text-mute">
              {fmtDate(from)} – {fmtDate(to)} · Site, office, remote, travel, approved leave and
              explicitly confirmed availability. Unplanned does not mean available.
            </p>
            <div className="grid gap-4">
              {engineerList
                .filter((e) => engineer === "all" || e.id === engineer)
                .map((e) => (
                  <Panel key={e.id} title={e.name}>
                    <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-4 lg:grid-cols-7">
                      {Array.from(
                        {
                          length:
                            Math.round(
                              (new Date(to + "T12:00Z").getTime() -
                                new Date(from + "T12:00Z").getTime()) /
                                86400000,
                            ) + 1,
                        },
                        (_, i) => shiftDate(from, i),
                      ).map((d) => {
                        const entries = dailyEntries(
                          d,
                          field.activities,
                          ex.siteVisits,
                          ex.jobs,
                          ex.updates,
                        );
                        const plan = plannerDay(e.id, d, entries, leaves, settings);
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => onSearch({ tab: "daily", engineer: e.id, date: d })}
                            className={cn(
                              "min-w-0 rounded-md p-2 text-left ring-1",
                              plan.overlap
                                ? "bg-sev-medium/10 ring-sev-medium"
                                : "bg-base ring-line",
                            )}
                          >
                            <div className="text-xs text-mute">{fmtDate(d)}</div>
                            <div className="mt-1 truncate text-xs font-semibold">{plan.label}</div>
                            <div className="mt-1 flex flex-wrap gap-1">{[...new Set(plan.work.map(w => w.location))].map(l => <span key={l} className="rounded bg-signal/10 px-1 text-[10px] text-signal">{l === "remote" ? "Remote support" : locations[l]}</span>)}</div>
                            <div className="text-[11px] text-mute">
                              {plan.work.length} planned items
                            </div>
                            {plan.overlap ? (
                              <span className="text-[10px] text-sev-medium">Possible overlap</span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </Panel>
                ))}
            </div>
          </div>
        </>
      ) : null}
      {reviewOpen ? (
        <MobileDailyReview
          entries={dayEntries}
          date={date}
          engineer={engineer === "all" ? "Execution team" : nameOf(engineer)}
          plants={data.plants}
          visits={ex.siteVisits}
          submission={submission}
          busy={field.submit.isPending}
          allowed={
            engineer !== "all" && date <= today && online && (!!dayEntries.length || !!note.trim())
          }
          note={note}
          onNote={setNote}
          onOpen={openEntry}
          onClose={() => setReviewOpen(false)}
          onSubmit={async () => {
            if (!online || field.submit.isPending || submission || engineer === "all" || date > today) return;
            try {
              await field.submit.mutateAsync({ engineer, date, note });
              toast.success("Daily update submitted");
            } catch {
              toast.error("Could not submit. Check your connection and try again.");
            }
          }}
        />
      ) : null}
      {editing ? (
        <ActivityForm
          key={editing.id || "new:" + editing.activity_type}
          activity={editing}
          engineers={engineerList}
          jobs={ex.jobs}
          manager={manager}
          submitted={field.submissions.some(
            (s) => s.engineer_id === editing.engineer_id && s.work_date === editing.activity_date,
          )}
          busy={field.save.isPending}
          onClose={() => setEditing(null)}
          onSave={async (a) => {
            await field.save.mutateAsync(a);
            setEditing(null);
            toast.success("Activity saved");
          }}
          nextDate={() => nextWorkingDate(editing.activity_date, settings)}
        />
      ) : null}
    </div>
  );
}
function WorkCard({
  entry: e,
  engineers,
  plant,
  onOpen,
  locked,
}: {
  entry: WorkEntry;
  engineers: string;
  plant: string;
  onOpen: () => void;
  locked: boolean;
}) {
  return (
    <article className="min-w-0 rounded-lg border-l-2 border-signal bg-panel p-4 ring-1 ring-line">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-signal">{typeLabel(e.type)}</span>
        <span className={cn("rounded-full px-2 py-1 text-[11px]", tone(e.status))}>
          {statusLabel(e.status)}
        </span>
      </div>
      <h3 className="mt-2 break-words font-semibold">{plant || "Independent work"}</h3>
      <p className="mt-1 text-xs text-mute">
        {fmtDate(e.date)} · {engineers} · {locations[e.location]}
      </p>
      <p className="mt-3 whitespace-pre-wrap text-sm">{e.planned || "Assigned execution work"}</p>
      <p className="mt-2 whitespace-pre-wrap text-xs">
        <span className="text-mute">Actual output: </span>
        {e.output || "Not recorded yet"}
      </p>
      {e.pending ? <p className="mt-2 text-xs text-sev-medium">Pending: {e.pending}</p> : null}
      {e.next ? <p className="mt-1 text-xs">Next: {e.next}</p> : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
        <span className="text-[11px] text-mute">
          {e.source === "activity"
            ? "Standalone activity"
            : e.source === "visit"
              ? "Linked site visit"
              : e.source === "support" ? "Linked technical support" : e.source === "communication" ? "Linked customer communication" : "Assigned job · original record"}
        </span>
        <Button onClick={onOpen}>
          {locked && e.source === "activity"
            ? "View activity"
            : e.source === "activity"
              ? "Update activity"
              : e.source === "visit"
                ? "Open visit"
                : e.source === "support" ? "Open support" : e.source === "communication" ? "Open communication" : "Open job"}
        </Button>
      </div>
    </article>
  );
}
function ActivityForm({
  activity,
  engineers,
  jobs,
  manager,
  submitted,
  busy,
  onClose,
  onSave,
  nextDate,
}: {
  activity: FieldActivity;
  engineers: { id: string; name: string }[];
  jobs: ExecJob[];
  manager: boolean;
  submitted: boolean;
  busy: boolean;
  onClose: () => void;
  onSave: (a: FieldActivity) => Promise<void>;
  nextDate: () => string;
}) {
  const data = useData();
  const [a, setA] = useState(activity),
    [carry, setCarry] = useState(false);
  const [carryDate, setCarryDate] = useState("");
  const [plantQuery, setPlantQuery] = useState("");
  const [advanced, setAdvanced] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [uploading, setUploading] = useState(false);
  const online = useConnection();
  const draft = useExecutionDraft(a, setA, data.currentUserId);
  const set = (p: Partial<FieldActivity>) => setA((a) => ({ ...a, ...p }));
  const save = async (next: FieldActivity) => {
    const error = activityError(next);
    if (error) {
      toast.error(error);
      return;
    }
    if (!online || busy || uploading) return;
    setSaveError("");
    try {
      await onSave(next);
      draft.clear();
    } catch (e) {
      setSaveError(
        e instanceof Error
          ? e.message
          : "Activity could not be saved. Your draft is retained; retry when connected.",
      );
      toast.error("Activity not saved. Your draft is retained.");
    }
  };
  return (
    <Sheet open onOpenChange={(o) => !o && !busy && !uploading && onClose()}>
      <SheetContent className="execution-form execution-full-form w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{a.id ? "Execution Activity" : "Add Execution Activity"}</SheetTitle>
        </SheetHeader>
        <div className="mt-4 grid gap-3 text-sm">
          {draft.available ? (
            <div className="rounded-xl bg-signal/10 p-3">
              <p className="text-sm">An unsaved draft is available on this device.</p>
              <div className="mt-2 flex gap-2">
                <Button onClick={draft.restore}>Restore draft</Button>
                <Button onClick={draft.clear}>Discard draft</Button>
              </div>
            </div>
          ) : null}
          <p role="status" className="text-xs text-mute">
            {draft.storageUnavailable
              ? "Device storage unavailable — keep this form open until you save."
              : online
              ? "Unsaved form · device draft only until Cloud confirms your save"
              : "Offline · draft retained on this device, not saved"}
          </p>
          {saveError ? (
            <p role="alert" className="text-sm text-sev-high">
              {saveError}
            </p>
          ) : null}
          <fieldset disabled={busy || uploading} className="grid gap-3 sm:grid-cols-2">
            <Field label="Activity date">
              <TextInput
                aria-label="Activity date"
                type="date"
                value={a.activity_date}
                onChange={(e) => set({ activity_date: e.target.value })}
              />
            </Field>
            <Field label="Engineer">
              {manager ? (
                <Select
                  aria-label="Activity engineer"
                  value={a.engineer_id}
                  onChange={(e) => set({ engineer_id: e.target.value })}
                >
                  {engineers.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </Select>
              ) : (
                <p aria-label="Activity engineer" className="py-2 font-medium">
                  {engineers.find((e) => e.id === a.engineer_id)?.name || "You"}
                </p>
              )}
            </Field>
            <div className={cn("sm:col-span-2", !advanced && "hidden md:block")}>
              <Field label="Category">
                <Select
                  aria-label="Activity category"
                  value={a.category}
                  onChange={(e) => set({ category: e.target.value })}
                >
                  <option value="technical">Technical work</option>
                  <option value="coordination">Sales / customer coordination</option>
                  <option value="site">Site service</option>
                  <option value="travel">Travel</option>
                </Select>
              </Field>
            </div>
            <Field label="Activity type">
              <Select
                aria-label="Activity type"
                value={a.activity_type}
                onChange={(e) => set({ activity_type: e.target.value })}
              >
                {Object.entries(activityTypes).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <TextInput
                aria-label="Search activity plants"
                placeholder="Find existing customer or plant…"
                value={plantQuery}
                onChange={(e) => setPlantQuery(e.target.value)}
              />
            </div>
            <Field label="Plant (optional)">
              <Select
                aria-label="Activity plant"
                value={a.plant_id || ""}
                onChange={(e) =>
                  set({
                    plant_id: e.target.value || null,
                    customer_name:
                      data.plants.find((p) => p.id === e.target.value)?.customer || a.customer_name,
                  })
                }
              >
                <option value="">Independent / new customer</option>
                {data.plants
                  .filter(
                    (p) =>
                      p.id === a.plant_id ||
                      !plantQuery ||
                      [p.name, p.customer]
                        .join(" ")
                        .toLowerCase()
                        .includes(plantQuery.toLowerCase()),
                  )
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label="Customer">
              <TextInput
                aria-label="Activity customer"
                value={a.customer_name}
                onChange={(e) => set({ customer_name: e.target.value })}
              />
            </Field>
            <div className={cn(!advanced && "hidden md:block")}>
              <Field label="Linked job (optional)">
                <Select
                  aria-label="Activity linked job"
                  value={a.related_job_id || ""}
                  onChange={(e) => set({ related_job_id: e.target.value || null })}
                >
                  <option value="">No job</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.plantName || j.customerName}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Work location">
              <Select
                aria-label="Work location"
                value={a.location_type}
                onChange={(e) => set({ location_type: e.target.value as WorkLocation })}
              >
                {Object.entries(locations).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Planned work *">
                <TextArea
                  aria-label="Planned work"
                  value={a.planned_work}
                  onChange={(e) => set({ planned_work: e.target.value })}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <ActivityCallFields activity={a} onChange={set} disabled={busy} />
              <ActivityTechnicalFields activity={a} onChange={set} disabled={busy} />
            </div>
            <button
              type="button"
              className="min-h-12 rounded-lg text-left font-medium text-signal sm:col-span-2 md:hidden"
              aria-expanded={advanced}
              onClick={() => setAdvanced(!advanced)}
            >
              {advanced ? "Hide additional details" : "Add output, timing & follow-up details"}
            </button>
            <div
              className={cn(
                "sm:col-span-2",
                !advanced && a.status === "planned" && "hidden md:block",
              )}
            >
              <Field label="Actual work completed / output">
                <TextArea
                  aria-label="Actual work completed / output"
                  value={a.actual_output}
                  onChange={(e) => set({ actual_output: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Status">
              <Select
                aria-label="Activity status"
                value={a.status}
                onChange={(e) => set({ status: e.target.value as ActivityStatus })}
              >
                {Object.entries(activityStatuses).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
            <div className={cn(!advanced && "hidden md:block")}>
              <Field label="Follow-up date">
                <TextInput
                  aria-label="Activity follow-up date"
                  type="date"
                  value={a.follow_up_date || ""}
                  onChange={(e) => set({ follow_up_date: e.target.value || null })}
                />
              </Field>
            </div>
            <div className={cn(!advanced && "hidden md:block")}>
              <Field label="Pending points">
                <TextArea
                  aria-label="Activity pending points"
                  value={a.pending_points}
                  onChange={(e) => set({ pending_points: e.target.value })}
                />
              </Field>
            </div>
            <div className={cn(!advanced && "hidden md:block")}>
              <Field label="Next action">
                <TextArea
                  aria-label="Activity next action"
                  value={a.next_action}
                  onChange={(e) => set({ next_action: e.target.value })}
                />
              </Field>
            </div>
            <div className={cn(!advanced && "hidden md:block")}>
              <Field label="Start time">
                <TextInput
                  type="time"
                  aria-label="Activity start time"
                  value={a.start_time}
                  onChange={(e) => set({ start_time: e.target.value })}
                />
              </Field>
            </div>
            <div className={cn(!advanced && "hidden md:block")}>
              <Field label="End time">
                <TextInput
                  type="time"
                  aria-label="Activity end time"
                  value={a.end_time}
                  onChange={(e) => set({ end_time: e.target.value })}
                />
              </Field>
            </div>
            <div className={cn("sm:col-span-2", !advanced && "hidden md:block")}>
              <Field label="Attachment link">
                <TextInput
                  aria-label="Activity attachment link"
                  value={a.attachments}
                  onChange={(e) => set({ attachments: e.target.value })}
                  placeholder="https://"
                />
                <ExecutionAttachment
                  value={a.attachments}
                  engineer={a.engineer_id}
                  onChange={(attachments) => set({ attachments })}
                  onBusy={setUploading}
                  disabled={busy || !online}
                />
              </Field>
            </div>
            {submitted ? (
              <div className="sm:col-span-2">
                <Field label="Change note (optional)">
                  <TextArea
                    aria-label="Activity change note"
                    value={a.correction_note}
                    onChange={(e) => set({ correction_note: e.target.value })}
                  />
                </Field>
              </div>
            ) : null}
          </fieldset>
          <p className="text-xs text-mute">
            No manager approval is required. Saved changes preserve the original date and history.
          </p>
          <div className="execution-sticky-action flex flex-wrap gap-2">
              <Button
                variant="solid"
                disabled={
                  busy ||
                  uploading ||
                  !online
                }
                onClick={() => void save(a)}
              >
                {busy ? "Saving…" : "Save activity"}
              </Button>
              {a.id && a.status !== "completed" ? (
                <Button
                  disabled={busy || uploading || !online}
                  onClick={() => {
                    try {
                      setCarryDate(nextDate());
                      setCarry(true);
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Check working-day settings.");
                    }
                  }}
                >
                  Carry forward
                </Button>
              ) : null}
              <Button disabled={busy || uploading} onClick={onClose}>Cancel</Button>
          </div>
          {carry ? (
            <div className="grid gap-2 rounded-md bg-base p-3">
              <p className="text-xs">
                Move this same activity to a later working date. Original date and previous updates
                remain in history.
              </p>
              <TextInput
                aria-label="Carry-forward date"
                type="date"
                value={carryDate}
                onChange={(e) => setCarryDate(e.target.value)}
              />
              <Button
                disabled={busy || uploading || !online}
                onClick={() => {
                  try {
                    void save(carriedActivity(a, carryDate));
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Choose a later date.");
                  }
                }}
              >
                Confirm carry forward
              </Button>
            </div>
          ) : null}
          {a.id ? (
            <div className="border-t border-line pt-3">
              <h3 className="text-xs font-semibold">
                Original date: {fmtDate(a.original_date)} · Change history
              </h3>
              {a.history.length ? (
                a.history.map((h, i) => (
                  <div key={i} className="mt-2 rounded bg-base p-2 text-xs">
                    <div>
                      {fmtDate(h.from_date)} → {fmtDate(h.to_date)} · {statusLabel(h.status)}
                    </div>
                    <div className="text-mute">
                      {new Date(h.at).toLocaleString("en-GB")}
                      {h.note ? " · " + h.note : ""}
                    </div>
                    {h.previous ? (
                      <details className="mt-1">
                        <summary>Previous work details</summary>
                        <div className="mt-1 whitespace-pre-wrap">
                          {String(h.previous["planned_work"] || "")}
                          <br />
                          {String(h.previous["actual_output"] || "")}
                        </div>
                      </details>
                    ) : null}
                  </div>
                ))
              ) : (
                <p className="mt-2 text-xs text-mute">No corrections or carry-forwards recorded.</p>
              )}
            </div>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
