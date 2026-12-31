import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  History,
  ListChecks,
  MapPin,
  Menu,
  Phone,
  Plus,
  Radio,
  Wrench,
  ArrowRight,
  AlertTriangle,
  Copy,
} from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  activityStatuses,
  activityTypes,
  type WorkEntry,
  type WorkLocation,
  type DaySubmission,
} from "@/lib/execution-field";
import { dailyWhatsApp, sortMobileWork } from "@/lib/execution-mobile";
import { fmtDate, type Plant } from "@/lib/store";
import { type ExecJob, type ExecSiteVisit, dateRange } from "@/lib/execution";
import { cn } from "@/lib/utils";
import { Button, Select, TextArea } from "./ui";
import type { FieldSearch } from "./ExecutionFieldWork";

export function ExecutionMobileNav({
  tab,
  manager,
  links,
  onSignOut,
}: {
  tab: string;
  manager: boolean;
  links: { to: string; label: string }[];
  onSignOut: () => void;
}) {
  const [more, setMore] = useState(false);
  const selected = ["overview", "daily"].includes(tab) ? "daily" : tab;
  return (
    <nav
      aria-label="Execution mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-panel px-1 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden"
    >
      {[
        { tab: "daily", label: "Today", icon: ListChecks },
        { tab: "jobs", label: "Jobs", icon: Wrench },
        { tab: "schedule", label: "Schedule", icon: CalendarDays },
        { tab: "history", label: "History", icon: History },
      ].map((item) => (
        <Link
          key={item.tab}
          to="/execution"
          search={{ tab: item.tab === "daily" && manager ? "overview" : item.tab }}
          aria-current={selected === item.tab ? "page" : undefined}
          className={cn(
            "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-[11px]",
            selected === item.tab ? "bg-signal/10 font-semibold text-signal" : "text-mute",
          )}
        >
          <item.icon className="size-5" />
          {item.label}
        </Link>
      ))}
      <Sheet open={more} onOpenChange={setMore}>
        <button
          type="button"
          aria-label="More Execution options"
          onClick={() => setMore(true)}
          className={cn(
            "flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px]",
            !["daily", "jobs", "schedule", "history"].includes(selected)
              ? "bg-signal/10 text-signal"
              : "text-mute",
          )}
        >
          <Menu className="size-5" />
          More
        </button>
        <SheetContent
          side="bottom"
          className="execution-form max-h-[85dvh] overflow-y-auto rounded-t-2xl pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          <SheetHeader>
            <SheetTitle>Execution & portal</SheetTitle>
          </SheetHeader>
          <div className="mt-4 grid gap-2">
            {[
              { tab: "daily", label: "Daily Work" },
              { tab: "customers", label: "My Customers" },
              { tab: "support", label: "Support Requests" },
              { tab: "visits", label: "Site Visits" },
              { tab: "review", label: "Meeting Review" },
              { tab: "leads", label: "Execution Leads" },
              ...(manager
                ? [
                    { tab: "overview", label: "Execution Control Center" },
                    { tab: "team", label: "Execution Team" },
                    { tab: "allocation", label: "Customer Allocation" },
                  ]
                : []),
            ].map((item) => (
              <Link
                key={item.tab}
                to="/execution"
                search={{ tab: item.tab }}
                onClick={() => setMore(false)}
                className="flex min-h-12 items-center justify-between rounded-xl bg-panel px-3 ring-1 ring-line"
              >
                {item.label}
                <ArrowRight className="size-4 text-signal" />
              </Link>
            ))}
            <div className="mt-2 text-xs text-mute">Other permitted portal pages</div>
            {links
              .filter((l) => l.to !== "/execution")
              .map((l) => (
                <Link
                  key={l.to}
                  to={l.to as "/"}
                  onClick={() => setMore(false)}
                  className="flex min-h-12 items-center rounded-lg px-3 text-sm text-signal"
                >
                  {l.label}
                </Link>
              ))}
            <Button onClick={onSignOut}>Sign out</Button>
          </div>
        </SheetContent>
      </Sheet>
    </nav>
  );
}

export function MobileActivityCard({
  entry: e,
  plant,
  locked,
  onOpen,
  onStart,
  onComplete,
  onReschedule,
}: {
  entry: WorkEntry;
  plant: string;
  locked: boolean;
  onOpen: () => void;
  onStart?: () => void;
  onComplete?: () => void;
  onReschedule?: () => void;
}) {
  const unfinished = e.status !== "completed";
  return (
    <article className="min-w-0 rounded-2xl border border-line bg-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-signal">
          {activityTypes[e.type] || e.type.replaceAll("_", " ")}
        </span>
        <span
          className={cn(
            "rounded-full px-2 py-1",
            e.status === "completed"
              ? "bg-sev-low/10 text-sev-low"
              : ["pending", "on_hold", "rescheduled"].includes(e.status)
                ? "bg-sev-medium/10 text-sev-medium"
                : "bg-signal/10 text-signal",
          )}
        >
          {activityStatuses[e.status as keyof typeof activityStatuses] ||
            e.status.replaceAll("_", " ")}
        </span>
      </div>
      <h3 className="mt-2 break-words text-[16px] font-semibold text-ink">
        {plant || "Independent work"}
      </h3>
      <p className="mt-1 text-xs text-mute">
        {fmtDate(e.date)} · {e.location} work
      </p>
      <p className="mt-3 break-words text-sm">{e.planned || "Assigned execution work"}</p>
      {e.pending ? <p className="mt-2 text-sm text-sev-medium">Pending: {e.pending}</p> : null}
      {e.next ? (
        <p className="mt-2 text-sm">
          <span className="text-mute">Next: </span>
          {e.next}
        </p>
      ) : null}
      <details className="mt-3 text-sm">
        <summary className="min-h-10 cursor-pointer py-2 text-signal">Output & details</summary>
        <p className="whitespace-pre-wrap break-words py-2">
          {e.output || "Actual output not recorded yet."}
        </p>
        <p className="text-xs text-mute">
          {e.source === "activity"
            ? "Daily activity"
            : e.source === "visit"
              ? "Original site visit"
              : e.source === "support" ? "Original support action" : e.source === "communication" ? "Original communication" : "Original job record"}
          {e.lastUpdate ? ` · Updated ${new Date(e.lastUpdate).toLocaleString("en-GB")}` : ""}
        </p>
      </details>
      <div className="mt-2 flex flex-wrap gap-2 border-t border-line pt-3">
        {!locked && e.status === "planned" && onStart ? (
          <Button variant="solid" onClick={onStart}>
            Start Work
          </Button>
        ) : null}
        <Button
          variant={!locked && e.status === "in_progress" ? "solid" : "outline"}
          onClick={onOpen}
        >
          {locked
            ? "View activity"
            : e.source === "visit"
              ? "Open visit"
              : e.source === "job" || e.source === "update"
                ? "Open job"
                : e.source === "support" ? "Open support" : e.source === "communication" ? "Open communication" : unfinished
                  ? "Update"
                  : "View / correct"}
        </Button>
        {!locked && unfinished && onComplete ? (
          <Button onClick={onComplete}>{e.output ? "Mark Completed" : "Add Output"}</Button>
        ) : null}
        {!locked && unfinished && onReschedule ? (
          <Button variant="ghost" onClick={onReschedule}>
            Reschedule
          </Button>
        ) : null}
      </div>
    </article>
  );
}

export function MobileToday({
  entries,
  shown,
  date,
  today,
  engineer,
  plants,
  jobs,
  status,
  location,
  submission,
  onLocation,
  onFilter,
  onAdd,
  onVisit,
  onReview,
  onOpen,
  onEdit,
  onStart,
  locked,
}: {
  entries: WorkEntry[];
  shown: WorkEntry[];
  date: string;
  today: string;
  engineer: string;
  plants: Plant[];
  jobs: ExecJob[];
  status: string;
  location: string;
  submission: DaySubmission | undefined;
  onLocation: (l: string) => void;
  onFilter: (s: string) => void;
  onAdd: (type?: string, location?: WorkLocation) => void;
  onVisit: () => void;
  onReview: () => void;
  onOpen: (e: WorkEntry) => void;
  onEdit: (e: WorkEntry, status: string) => void;
  onStart: (e: WorkEntry) => void;
  locked: boolean;
}) {
  const ordered = sortMobileWork(entries, today),
    done = entries.filter((e) => e.status === "completed").length;
  const attention = ordered.filter(
    (e) =>
      e.status !== "completed" &&
      (e.date < today || ["pending", "on_hold", "rescheduled"].includes(e.status)),
  );
  const next = ordered.find((e) => e.status !== "completed");
  const customer = (e: WorkEntry) => plants.find((p) => p.id === e.plantId)?.name || e.customer;
  const upcoming = jobs
    .filter(
      (j) =>
        j.status !== "completed" &&
        j.status !== "cancelled" &&
        (j.plannedStart || j.expectedDate || "") > date,
    )
    .sort((a, b) =>
      (a.plannedStart || a.expectedDate || "").localeCompare(
        b.plannedStart || b.expectedDate || "",
      ),
    )
    .slice(0, 2);
  return (
    <div className="grid gap-5 md:hidden">
      <header>
        <div className="text-xs font-medium text-mute">{fmtDate(date)} · Execution</div>
        <h1 className="mt-1 text-2xl font-semibold text-ink">
          {date === today ? "Today’s work" : "Daily work"}
        </h1>
        <p className="mt-1 text-sm text-mute">{engineer}</p>
        <Select
          aria-label="Today work location"
          value={location}
          onChange={(e) => onLocation(e.target.value)}
          className="mt-3"
        >
          <option value="site">Site Work</option>
          <option value="office">Office</option>
          <option value="remote">Remote Support</option>
          <option value="travel">Travel</option>
          <option value="leave">Leave</option>
          <option value="holiday">Holiday</option>
        </Select>
        <p className="mt-1 text-xs text-mute">
          {["leave", "holiday"].includes(location)
            ? "Leave and holidays follow existing approvals and company settings; this choice does not change them."
            : "Used for your next activity. Not GPS or live attendance."}
        </p>
      </header>
      <section aria-label="Today's work summary">
        <div className="grid grid-cols-2 gap-2">
          {[
            { l: "Today’s activities", n: entries.length, i: ListChecks },
            { l: "Completed", n: done, i: CheckCircle2 },
            {
              l: "In progress",
              n: entries.filter((e) => e.status === "in_progress").length,
              i: Clock3,
            },
            { l: "Pending", n: attention.length, i: AlertTriangle },
          ].map((m) => (
            <div key={m.l} className="rounded-xl border border-line bg-panel p-3">
              <div className="flex items-center justify-between">
                <span className="num text-2xl font-semibold">{m.n}</span>
                <m.i className="size-4 text-signal" />
              </div>
              <p className="mt-1 text-xs text-mute">{m.l}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 flex justify-between text-xs text-mute">
          <span>Daily completion</span>
          <span>
            {done} of {entries.length}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Daily activity completion"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={entries.length ? Math.round((done / entries.length) * 100) : 0}
          className="mt-2 h-2 overflow-hidden rounded-full bg-line"
        >
          <div
            className="h-full rounded-full bg-signal"
            style={{ width: `${entries.length ? (done / entries.length) * 100 : 0}%` }}
          />
        </div>
      </section>
      {attention.length ? (
        <section className="rounded-2xl border border-sev-medium/40 bg-sev-medium/10 p-4">
          <h2 className="font-semibold">Needs attention · {attention.length}</h2>
          {attention.slice(0, 2).map((e) => (
            <button
              type="button"
              key={e.key}
              onClick={() => onOpen(e)}
              className="mt-2 flex min-h-12 w-full items-center justify-between gap-2 text-left text-sm"
            >
              <span className="min-w-0 break-words">
                {customer(e) || e.planned}
                <span className="mt-1 block text-xs">{e.pending || "Review unfinished work"}</span>
              </span>
              <ArrowRight className="size-4 shrink-0" />
            </button>
          ))}
        </section>
      ) : null}
      {next ? (
        <section className="rounded-2xl bg-signal p-4 text-signal-foreground">
          <p className="text-xs opacity-80">Next action</p>
          <h2 className="mt-1 break-words text-[16px] font-semibold">
            {customer(next) || activityTypes[next.type] || "Independent work"}
          </h2>
          <p className="mt-1 text-sm opacity-90">
            {next.next || next.planned || "Review the execution plan"}
          </p>
          <button
            type="button"
            onClick={() => onOpen(next)}
            className="mt-3 flex min-h-12 items-center gap-2 rounded-lg bg-panel px-4 font-medium text-signal"
          >
            Open work
            <ArrowRight className="size-4" />
          </button>
        </section>
      ) : null}
      <section>
        <h2 className="mb-3 text-[16px] font-semibold text-ink">Quick actions</h2>
        <div className="grid grid-cols-3 gap-2">
          {[
            { l: "Add Activity", i: Plus, run: () => onAdd() },
            { l: "Log Customer Call", i: Phone, run: () => onAdd("customer_call", "office") },
            { l: "Record Site Visit", i: MapPin, run: onVisit },
            { l: "Troubleshooting", i: Wrench, run: () => onAdd("troubleshooting") },
            { l: "Sensor Installation", i: Radio, run: () => onAdd("installation", "site") },
            { l: "Submit Daily Update", i: ClipboardCheck, run: onReview },
          ].map((a) => (
            <button
              type="button"
              key={a.l}
              onClick={a.run}
              className="flex min-h-24 min-w-0 flex-col items-center justify-center gap-2 rounded-xl border border-line bg-panel px-2 py-3 text-center text-xs font-medium text-signal"
            >
              <a.i className="size-5" />
              {a.l}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-2 text-[16px] font-semibold text-ink">Today’s activity timeline</h2>
        <div aria-label="Daily activity filters" className="mb-3 flex flex-wrap gap-2">
          {[
            { v: "", l: "All" },
            { v: "planned", l: "Planned" },
            { v: "in_progress", l: "In Progress" },
            { v: "completed", l: "Completed" },
            { v: "pending", l: "Pending" },
          ].map((s) => (
            <button
              type="button"
              key={s.v}
              aria-pressed={status === s.v}
              onClick={() => onFilter(s.v)}
              className={cn(
                "min-h-12 rounded-full px-3 text-xs ring-1",
                status === s.v
                  ? "bg-signal text-signal-foreground ring-signal"
                  : "bg-panel text-mute ring-line",
              )}
            >
              {s.l}
            </button>
          ))}
        </div>
        <div className="grid gap-3">
          {sortMobileWork(shown, today).map((e) => (
            <MobileActivityCard
              key={e.key}
              entry={e}
              plant={customer(e)}
              locked={locked && e.source === "activity"}
              onOpen={() => onOpen(e)}
              {...(e.source === "activity"
                ? {
                    onStart: () => onStart(e),
                    onComplete: () => onEdit(e, "completed"),
                    onReschedule: () => onEdit(e, "rescheduled"),
                  }
                : {})}
            />
          ))}
        </div>
        {!shown.length ? (
          <div className="rounded-xl border border-dashed border-line p-5 text-sm text-mute">
            {entries.length
              ? "No activities match this status."
              : "No work planned yet. Add site, office or remote work — no job is required."}
          </div>
        ) : null}
      </section>
      {upcoming.length ? (
        <section>
          <h2 className="mb-2 text-[16px] font-semibold text-ink">Upcoming assignment</h2>
          {upcoming.map((j) => (
            <Link
              key={j.id}
              to="/execution"
              search={{ tab: "jobs", job: j.id }}
              className="mb-2 block rounded-xl border border-line bg-panel p-4"
            >
              <b className="break-words">{j.plantName || j.customerName}</b>
              <p className="mt-1 text-xs text-mute">
                {dateRange(j)} · {j.location}
              </p>
              {j.customerConfirmation !== "confirmed" ? (
                <p className="mt-2 text-xs text-sev-medium">Customer confirmation pending</p>
              ) : null}
            </Link>
          ))}
        </section>
      ) : null}
      <section className="rounded-2xl border border-line bg-panel p-4">
        <h2 className="font-semibold text-ink">Daily work submission</h2>
        <p className="mt-2 text-sm text-mute">
          {submission
            ? `Submitted ${new Date(submission.submitted_at).toLocaleString("en-GB")}. Your update is shown below and can still be edited.`
            : "Review outputs and tomorrow’s follow-ups before submitting."}
        </p>
        <Button variant="solid" className="mt-3 w-full justify-center" onClick={onReview}>
          {submission ? "View Daily Review" : "Review & Submit Daily Update"}
        </Button>
      </section>
    </div>
  );
}

export function MobileDailyReview({
  entries,
  date,
  engineer,
  plants,
  visits,
  submission,
  busy,
  allowed,
  note,
  onNote,
  onSubmit,
  onOpen,
  onClose,
}: {
  entries: WorkEntry[];
  date: string;
  engineer: string;
  plants: Plant[];
  visits: ExecSiteVisit[];
  submission: DaySubmission | undefined;
  busy: boolean;
  allowed: boolean;
  note: string;
  onNote: (n: string) => void;
  onSubmit: () => Promise<void>;
  onOpen: (e: WorkEntry) => void;
  onClose: () => void;
}) {
  const relevantVisits = visits.filter((v) =>
    entries.some((e) => e.source === "visit" && e.sourceId === v.id),
  );
  return (
    <Sheet open onOpenChange={(open) => !open && !busy && onClose()}>
      <SheetContent className="execution-form execution-full-form w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>End-of-Day Review</SheetTitle>
        </SheetHeader>
        <p className="mt-2 text-sm text-mute">
          {fmtDate(date)} · {engineer}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {[
            ["Total activities", entries.length],
            ["Completed", entries.filter((e) => e.status === "completed").length],
            ["Pending / unfinished", entries.filter((e) => e.status !== "completed").length],
            [
              "Customer calls",
              entries.filter((e) => ["customer_call", "cold_call"].includes(e.type)).length,
            ],
            ["Site visits", relevantVisits.length],
            [
              "Sensors installed",
              relevantVisits.reduce((n, v) => n + (v.sensorsInstalled || 0), 0),
            ],
            ["Issues resolved", relevantVisits.reduce((n, v) => n + (v.issuesResolved || 0), 0)],
          ].map(([l, n]) => (
            <div key={l} className="rounded-xl border border-line bg-panel p-3">
              <b className="num text-xl">{n}</b>
              <p className="text-xs text-mute">{l}</p>
            </div>
          ))}
        </div>
        <h2 className="mt-5 font-semibold">Review work & next actions</h2>
        <div className="mt-2 grid gap-2">
          {entries.map((e) => (
            <button
              key={e.key}
              type="button"
              onClick={() => {
                onClose();
                onOpen(e);
              }}
              className="rounded-xl border border-line bg-panel p-3 text-left"
            >
              <b className="break-words text-sm">
                {plants.find((p) => p.id === e.plantId)?.name ||
                  e.customer ||
                  activityTypes[e.type] ||
                  "Independent work"}
              </b>
              <p className="mt-1 whitespace-pre-wrap text-sm">
                {e.output || "Output not recorded"}
              </p>
              {e.next ? <p className="mt-1 text-xs text-mute">Next: {e.next}</p> : null}
            </button>
          ))}
        </div>
        {!submission ? (
          <TextArea
            className="mt-4"
            aria-label="Daily review note"
            placeholder="Optional next priorities"
            value={note}
            onChange={(e) => onNote(e.target.value)}
          />
        ) : (
          <div className="mt-4 text-sm">
            <p className="text-sev-low">
              Submitted {new Date(submission.submitted_at).toLocaleString("en-GB")}
            </p>
            <p className="mt-1 whitespace-pre-wrap break-words">{submission.note}</p>
          </div>
        )}
        <p className="mt-4 text-xs text-mute">
          Unfinished work stays unfinished. You can still add and edit activities after submission,
          without manager approval. Changes preserve history. Copying a summary does not submit the day.
        </p>
        <div className="execution-sticky-action mt-5 grid gap-2">
          <Button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  dailyWhatsApp(
                    entries,
                    date,
                    engineer,
                    (e) => plants.find((p) => p.id === e.plantId)?.name || e.customer,
                    submission?.note || note,
                  ),
                );
                toast.success("Daily WhatsApp summary copied");
              } catch {
                toast.error("Could not copy. Allow clipboard access and try again.");
              }
            }}
          >
            <Copy className="size-4" />
            Copy WhatsApp Summary
          </Button>
          {!submission ? (
            <Button variant="solid" disabled={busy || !allowed} onClick={() => void onSubmit()}>
              {busy ? "Submitting…" : "Submit Daily Update"}
            </Button>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function MobileAgenda({
  from,
  to,
  date,
  span,
  entriesFor,
  customer,
  onSearch,
  onOpen,
}: {
  from: string;
  to: string;
  date: string;
  span: string;
  entriesFor: (d: string) => WorkEntry[];
  customer: (e: WorkEntry) => string;
  onSearch: (s: Partial<FieldSearch>) => void;
  onOpen: (e: WorkEntry) => void;
}) {
  const days: string[] = [];
  for (let d = from; d <= to;) {
    days.push(d);
    const next = new Date(d + "T12:00Z");
    next.setUTCDate(next.getUTCDate() + 1);
    d = next.toISOString().slice(0, 10);
  }
  const [selected, setSelected] = useState(date);
  const display =
    span === "month"
      ? days.filter((d) => d === selected)
      : days.filter((d) => entriesFor(d).length || d === date);
  return (
    <section className="grid gap-3 md:hidden">
      <h2 className="text-xl font-semibold">Schedule</h2>
      <div className="flex flex-wrap gap-2">
        {[
          { v: "today", l: "Today" },
          { v: "week", l: "This Week" },
          { v: "month", l: "Month" },
        ].map((s) => (
          <Button
            key={s.v}
            variant={span === s.v ? "solid" : "outline"}
            onClick={() => {
              setSelected(date);
              onSearch({ span: s.v });
            }}
          >
            {s.l}
          </Button>
        ))}
      </div>
      {span === "month" ? (
        <div className="grid grid-cols-7 gap-1 rounded-xl bg-panel p-2 ring-1 ring-line">
          {days.map((d) => (
            <button
              key={d}
              type="button"
              aria-label={`Schedule ${d}`}
              aria-pressed={selected === d}
              onClick={() => setSelected(d)}
              className={cn(
                "grid min-h-12 place-items-center rounded-lg text-xs",
                selected === d ? "bg-signal text-signal-foreground" : "text-ink",
              )}
            >
              <span>{Number(d.slice(-2))}</span>
              <span
                className={cn(
                  "size-1 rounded-full",
                  entriesFor(d).length ? "bg-sev-medium" : "bg-transparent",
                )}
              />
            </button>
          ))}
        </div>
      ) : null}
      {display.map((d) => {
        const work = sortMobileWork(entriesFor(d), date);
        return (
          <div key={d}>
            <h3 className="my-2 font-semibold">{fmtDate(d)}</h3>
            {work.length > 1 && work.filter((e) => e.location === "site").length > 1 ? (
              <p className="mb-2 text-xs text-sev-medium">
                Possible overlapping site assignments — review timing.
              </p>
            ) : null}
            <div className="grid gap-2">
              {work.map((e) => (
                <MobileActivityCard
                  key={e.key}
                  entry={e}
                  plant={customer(e)}
                  locked={true}
                  onOpen={() => onOpen(e)}
                />
              ))}
            </div>
            {!work.length ? (
              <p className="rounded-xl border border-dashed border-line p-4 text-sm text-mute">
                No assignment recorded. This is not an availability or attendance status.
              </p>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}
