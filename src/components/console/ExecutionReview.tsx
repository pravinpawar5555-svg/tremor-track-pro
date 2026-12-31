import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Download, Printer, CalendarRange } from "lucide-react";
import { toast } from "sonner";
import { getRouteApi } from "@tanstack/react-router";
import { FM_LOGO_PNG } from "@/assets/fmLogoData";
import { Button, Field, Select, TextInput } from "./ui";
import { useData, currentUser } from "@/lib/store";
import { useExecution } from "@/lib/execution";
import { fieldEngineerFor } from "@/lib/execution-field";
import { indiaClock } from "@/lib/execution-reminders";
import {
  buildExecutionReview,
  reviewPresets,
  reviewRange,
  reviewRangeError,
} from "@/lib/execution-review";
import { readReviewData } from "@/lib/execution-review-data";
import { reviewBasis, reviewSections } from "@/lib/execution-review-document";
import type { FieldSearch } from "./ExecutionFieldWork";
const route = getRouteApi("/_authenticated/execution");
export function ExecutionReview({
  search,
  onSearch,
}: {
  search: FieldSearch;
  onSearch: (value: Partial<FieldSearch>) => void;
}) {
  const { user } = route.useRouteContext();
  const data = useData(),
    ex = useExecution(),
    manager = data.role === "manager";
  const own = fieldEngineerFor(ex.engineers, user.id, data.currentUserId);
  const engineer = manager ? search.engineer || "all" : own?.id || "";
  const [now] = useState(() => new Date());
  const preset = reviewPresets.some(([key]) => key === search.range)
    ? search.range || "month"
    : "month";
  const today = indiaClock(now).date;
  const [from, to] = reviewRange(preset, today, search.from || today, search.to || today);
  const error = reviewRangeError(from, to);
  const query = useQuery({
    queryKey: ["execution-review", user.id, from, to],
    enabled: !error,
    queryFn: () => readReviewData(from, to),
  });
  const scopedEngineers = manager ? ex.engineers : ex.engineers.filter((e) => e.id === own?.id);
  const report = useMemo(
    () =>
      query.data && ex.ready && !error
        ? buildExecutionReview({
            from,
            to,
            engineer,
            engineers: scopedEngineers,
            ...query.data,
            jobs: ex.jobs,
            visits: ex.siteVisits,
            updates: ex.updates,
            now,
          })
        : null,
    [
      query.data,
      ex.ready,
      ex.jobs,
      ex.siteVisits,
      ex.updates,
      engineer,
      from,
      to,
      error,
      own?.id,
      manager,
      ex.engineers,
      now,
    ],
  );
  const reviewer =
    currentUser(data)?.name ||
    data.profiles.find((p) => p.id === user.id)?.fullName ||
    "Portal user";
  const sections = report ? reviewSections(report, data.plants) : [];
  const [downloading, setDownloading] = useState(false);
  const failed = !!query.error || !!ex.loadError;
  const ready = !!report && !failed && report.engineers.length > 0 && !query.isFetching;
  const download = async () => {
    if (!report || !ready) return;
    setDownloading(true);
    try {
      const { downloadExecutionReview } = await import("@/lib/execution-review-pdf");
      downloadExecutionReview(report, data.plants, reviewer);
    } catch {
      toast.error("The PDF could not be created. Please try again.");
    } finally {
      setDownloading(false);
    }
  };
  return (
    <div className="grid gap-4" data-testid="execution-review">
      <div className="review-controls grid gap-4 rounded-xl bg-panel p-4 ring-1 ring-line">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold">
              <CalendarRange className="size-5 text-signal" />
              Meeting Review
            </h1>
            <p className="mt-1 text-sm text-mute">
              Review recorded work, field outputs and daily updates. Your existing Excel export
              stays in Work History.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={!ready || downloading} onClick={() => window.print()}>
              <Printer className="size-4" />
              Print / Save as PDF
            </Button>
            <Button
              variant="solid"
              disabled={!ready || downloading}
              onClick={() => void download()}
            >
              <Download className="size-4" />
              {downloading ? "Creating PDF…" : "Download PDF report"}
            </Button>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Review period">
            <Select
              aria-label="Review period"
              value={preset}
              onChange={(e) => onSearch({ range: e.target.value })}
            >
              {reviewPresets.map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Engineer">
            {manager ? (
              <Select
                aria-label="Review engineer"
                value={engineer}
                onChange={(e) => onSearch({ engineer: e.target.value })}
              >
                <option value="all">All engineers</option>
                {ex.engineers
                  .filter((e) => e.role === "engineer")
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                      {e.status === "inactive" ? " (inactive)" : ""}
                    </option>
                  ))}
              </Select>
            ) : (
              <div className="py-2 text-sm">{own?.name || "No linked Execution engineer"}</div>
            )}
          </Field>
          <Field label="Start date">
            <TextInput
              aria-label="Review start date"
              type="date"
              value={from}
              onChange={(e) => onSearch({ range: "custom", from: e.target.value, to })}
            />
          </Field>
          <Field label="End date">
            <TextInput
              aria-label="Review end date"
              type="date"
              value={to}
              onChange={(e) => onSearch({ range: "custom", from, to: e.target.value })}
            />
          </Field>
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-sev-high">
          {error}
        </p>
      ) : failed ? (
        <div role="alert" className="rounded-xl bg-panel p-4">
          The complete review could not be loaded. No partial PDF is available.
          <Button
            onClick={() => {
              void query.refetch();
              void import("@/lib/execution")
                .then((m) => m.loadExecution())
                .catch(() => toast.error("Execution records could not be loaded."));
            }}
          >
            Retry review
          </Button>
        </div>
      ) : !report ? (
        <p role="status">Loading meeting review…</p>
      ) : !report.engineers.length ? (
        <p role="status">No matching Execution engineer is available.</p>
      ) : (
        <article
          className="execution-review-document rounded-xl bg-panel ring-1 ring-line"
          data-testid="review-document"
        >
          <header className="review-brand flex flex-wrap items-center gap-4 rounded-t-xl bg-signal px-5 py-5 text-signal-foreground">
            <img
              src={FM_LOGO_PNG}
              alt="Forbes Marshall"
              width={108}
              height={28}
              className="h-7 w-auto"
            />
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-semibold">Execution Meeting Review</h2>
              <p className="mt-1 text-sm">
                {from} to {to} ·{" "}
                {preset === "quarter" || preset === "last_quarter"
                  ? `Q${Math.floor(Number(from.slice(5, 7)) / 3 - 0.01) + 1} ${from.slice(0, 4)}`
                  : reviewPresets.find(([v]) => v === preset)?.[1]}
              </p>
            </div>
          </header>
          <div className="grid gap-6 p-4 sm:p-5">
            <div className="review-metadata grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <span className="text-mute">Engineer(s)</span>
                <p className="font-semibold">
                  {report.engineers
                    .map((e) => e.name + (e.employeeId ? ` (${e.employeeId})` : ""))
                    .join(", ")}
                </p>
                <p className="text-mute">
                  Execution Engineer{report.engineers.length > 1 ? "s" : ""}
                </p>
              </div>
              <div>
                <span className="text-mute">Generated by</span>
                <p>{reviewer}</p>
                <p className="text-mute">
                  {now.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST
                </p>
              </div>
            </div>
            <div className="review-scorecards grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                ["Recorded work entries", report.entries.length],
                ["Completed jobs in period", report.completedJobs],
                ["Currently open related jobs", report.openJobs],
                ["Missing daily updates", report.summaries.reduce((n, s) => n + s.missing, 0)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-base p-3">
                  <p className="text-xs text-mute">{label}</p>
                  <p className="mt-1 text-2xl font-semibold text-signal">{value}</p>
                </div>
              ))}
            </div>
            {sections.map((section) => (
              <section key={section.title} className="min-w-0">
                <h3 className="mb-2 font-semibold text-signal">{section.title}</h3>
                {section.rows.length ? (
                  <div className="review-table-wrap overflow-x-auto rounded-lg border border-line">
                    <table className="review-table w-full text-left text-xs">
                      <thead className="bg-signal text-signal-foreground">
                        <tr>
                          {section.head.map((h) => (
                            <th key={h} className="px-3 py-2 font-medium">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {section.rows.map((row, i) => (
                          <tr key={i} className="border-t border-line">
                            {row.map((cell, j) => (
                              <td
                                key={j}
                                className="min-w-20 max-w-md px-3 py-2 align-top whitespace-pre-wrap break-words"
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-mute">No records for the selected period.</p>
                )}
              </section>
            ))}
            <section className="rounded-lg bg-base p-3 text-xs text-mute">
              <h3 className="mb-1 font-semibold text-ink">How to read this report</h3>
              <p>{reviewBasis}</p>
            </section>
          </div>
        </article>
      )}
    </div>
  );
}
