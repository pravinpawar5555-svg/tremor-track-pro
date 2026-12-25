import { ExecutionAttachment } from "./ExecutionAttachment";
import { useConnection, useRecordDraft } from "./ExecutionActivityExtras";
import { visitOutputFields, visitWhatsApp } from "@/lib/execution-field";
import { useMemo, useState } from "react";
import { Archive, MoreHorizontal, Trash2, Undo2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { jobEngineerIds, useExecution } from "@/lib/execution";
import { toast } from "sonner";
import {
  Button,
  Empty,
  Field,
  Kpi,
  Panel,
  Select,
  TextArea,
  TextInput,
} from "@/components/console/ui";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { fmtDate, plantName, todayIso, type AppData } from "@/lib/store";
import {
  blankSiteVisit,
  deleteSiteVisit,
  saveSiteVisit,
  setSiteVisitArchived,
  siteVisitOutcomeLabel,
  siteVisitTypeLabel,
  type ExecEngineer,
  type ExecJob,
  type ExecSiteVisit,
  type SiteVisitOutcome,
  type SiteVisitType,
} from "@/lib/execution";

const outcomeTone: Record<SiteVisitOutcome, string> = {
  completed: "bg-sev-low/10 text-sev-low ring-sev-low/30",
  follow_up: "bg-sev-medium/10 text-sev-medium ring-sev-medium/30",
  blocked: "bg-sev-high/10 text-sev-high ring-sev-high/30",
};

export function ExecSiteVisits({
  data,
  visits,
  engineers,
  jobs,
  meId,
  myName,
  manager,
}: {
  data: AppData;
  visits: ExecSiteVisit[];
  engineers: ExecEngineer[];
  jobs: ExecJob[];
  meId: string;
  myName: string;
  manager: boolean;
}) {
  const today = todayIso();
  const [eng, setEng] = useState("all");
  const [type, setType] = useState("all");
  const [q, setQ] = useState("");
  const [from, setFrom] = useState(today.slice(0, 8) + "01");
  const [to, setTo] = useState("");
  const [editing, setEditing] = useState<ExecSiteVisit | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const archived = useExecution().archivedSiteVisits ?? [];
  const source = showArchived ? archived : visits;
  const nameOf = (id: string) => engineers.find((e) => e.id === id)?.name ?? "—";
  const where = (v: ExecSiteVisit) =>
    [v.plantId ? plantName(data, v.plantId) : "", v.location].filter(Boolean).join(" · ") || "—";

  const list = useMemo(
    () =>
      source.filter(
        (v) =>
          (eng === "all" || v.engineerIds.includes(eng)) &&
          (type === "all" || v.visitType === type) &&
          (!from || v.visitDate >= from) &&
          (!to || v.visitDate <= to) &&
          (!q || `${where(v)} ${v.purpose} ${v.notes}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [source, eng, type, from, to, q],
  ); // eslint-disable-line react-hooks/exhaustive-deps

  const siteDays = new Set(list.flatMap((v) => v.engineerIds.map((e) => `${e}|${v.visitDate}`)))
    .size;
  const count = (t: SiteVisitType) => list.filter((v) => v.visitType === t).length;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-end gap-2">
        {manager ? (
          <Select
            className="w-full sm:w-48"
            value={eng}
            onChange={(e) => setEng(e.target.value)}
            aria-label="Engineer"
          >
            <option value="all">All engineers</option>
            {engineers
              .filter((e) => e.status === "active")
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
          </Select>
        ) : null}
        <Select
          className="w-full sm:w-52"
          value={type}
          onChange={(e) => setType(e.target.value)}
          aria-label="Visit type"
        >
          <option value="all">All visit types</option>
          {Object.entries(siteVisitTypeLabel).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </Select>
        <TextInput
          type="date"
          className="w-full sm:w-40"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          aria-label="From"
        />
        <TextInput
          type="date"
          className="w-full sm:w-40"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          aria-label="To"
        />
        <TextInput
          className="w-full sm:w-48"
          placeholder="Search plant / purpose"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <label className="flex items-center gap-1.5 text-xs text-mute">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />{" "}
          Show archived ({archived.length})
        </label>
        <div className="ml-auto">
          <Button variant="solid" onClick={() => setEditing(blankSiteVisit(today, meId, myName))}>
            + Add Site Visit
          </Button>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Site visits" value={list.length} />
        <Kpi label="Site days" value={siteDays} />
        <Kpi label="Factory inspections" value={count("factory_inspection")} />
        <Kpi label="Sensor collections" value={count("sensor_collection")} />
        <Kpi label="Sensors collected" value={list.reduce((s, v) => s + v.sensorsCollected, 0)} />
        <Kpi
          label="Follow-ups pending"
          value={list.filter((v) => v.outcome !== "completed").length}
        />
      </div>

      <Panel title="Site Visit Register" meta={<span>{list.length} shown</span>}>
        {list.length ? (
          <div className="divide-y divide-line/60">
            {list.map((v) => (
              <div
                key={v.id}
                className="grid min-w-0 gap-3 px-4 py-4 text-sm md:flex md:flex-wrap md:items-start"
              >
                <div className="w-24 shrink-0">
                  <div className="font-medium">{fmtDate(v.visitDate)}</div>
                  <div className="text-[11px] text-mute">
                    {[v.startTime, v.endTime].filter(Boolean).join("–")}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-signal/10 px-1.5 py-0.5 text-[11px] font-semibold text-signal">
                      {siteVisitTypeLabel[v.visitType]}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] ring-1",
                        outcomeTone[v.outcome],
                      )}
                    >
                      {siteVisitOutcomeLabel[v.outcome]}
                    </span>
                  </div>
                  <div className="mt-1 break-words font-medium">{where(v)}</div>
                  {v.actualOutput ? (
                    <div className="mt-1 whitespace-pre-wrap text-xs">{v.actualOutput}</div>
                  ) : null}
                  {v.pendingPoints ? (
                    <div className="mt-1 text-xs text-sev-medium">Pending: {v.pendingPoints}</div>
                  ) : null}
                  {v.nextAction ? (
                    <div className="text-xs text-mute">Next: {v.nextAction}</div>
                  ) : null}
                  {v.purpose ? <div className="text-xs text-mute">{v.purpose}</div> : null}
                  <div className="mt-1 text-[11px] text-mute">
                    {v.engineerIds.map(nameOf).join(", ")}
                    {v.sensorsCollected ? ` · ${v.sensorsCollected} sensors collected` : ""}
                    {v.sensorsDelivered ? ` · ${v.sensorsDelivered} delivered` : ""}
                    {v.relatedJobId
                      ? ` · Job: ${jobs.find((j) => j.id === v.relatedJobId)?.plantName ?? "linked"}`
                      : ""}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          visitWhatsApp(v, where(v), v.engineerIds.map(nameOf).join(", ")),
                        );
                        toast.success("WhatsApp update copied");
                      } catch {
                        toast.error("Could not copy. Allow clipboard access and try again.");
                      }
                    }}
                  >
                    Copy WhatsApp Update
                  </Button>
                  {!v.archived ? <Button onClick={() => setEditing(v)}>Edit</Button> : null}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label="More actions"
                        className="rounded p-1.5 text-mute hover:bg-base"
                      >
                        <MoreHorizontal className="size-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {v.archived ? (
                        <DropdownMenuItem
                          onClick={async () => {
                            try {
                              await setSiteVisitArchived(v.id, false);
                              toast.success("Visit restored");
                            } catch {
                              toast.error("Could not restore");
                            }
                          }}
                        >
                          <Undo2 className="size-4" /> Restore
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem
                          onClick={async () => {
                            try {
                              await setSiteVisitArchived(v.id, true);
                              toast.success("Visit archived — removed from counts");
                            } catch {
                              toast.error("Could not archive");
                            }
                          }}
                        >
                          <Archive className="size-4" /> Archive
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem
                        className="text-destructive"
                        onClick={async () => {
                          if (confirm("Delete this site visit permanently?")) {
                            await deleteSiteVisit(v.id);
                            toast.success("Visit deleted");
                          }
                        }}
                      >
                        <Trash2 className="size-4" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Empty>No site visits in this range.</Empty>
        )}
      </Panel>

      {editing ? (
        <VisitForm
          v={editing}
          data={data}
          engineers={engineers}
          jobs={jobs}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  );
}

export function VisitForm({
  v,
  data,
  engineers,
  jobs,
  onClose,
}: {
  v: ExecSiteVisit;
  data: AppData;
  engineers: ExecEngineer[];
  jobs: ExecJob[];
  onClose: () => void;
}) {
  const [f, setF] = useState(v);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [uploading, setUploading] = useState(false);
  const online = useConnection();
  const draft = useRecordDraft(
    `execution-visit-draft:${data.currentUserId}:${v.id || v.visitDate}`,
    f,
    setF,
    JSON.stringify(f) !== JSON.stringify(v),
  );
  const set = <K extends keyof ExecSiteVisit>(k: K, val: ExecSiteVisit[K]) =>
    setF((p) => ({ ...p, [k]: val }));
  const toggleEng = (id: string) =>
    set(
      "engineerIds",
      f.engineerIds.includes(id) ? f.engineerIds.filter((x) => x !== id) : [...f.engineerIds, id],
    );
  const valid =
    f.visitDate &&
    f.engineerIds.length &&
    (f.plantId || f.location.trim()) &&
    (f.visitType !== "other" || f.purpose.trim());

  return (
    <Sheet open onOpenChange={(o) => !o && !busy && !uploading && onClose()}>
      <SheetContent className="execution-form execution-full-form w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{v.id ? "Edit Site Visit" : "Add Site Visit"}</SheetTitle>
        </SheetHeader>
        {draft.available ? (
          <div className="my-3 rounded-xl bg-signal/10 p-3">
            <p>Unsaved site visit draft available.</p>
            <Button onClick={draft.restore}>Restore draft</Button>
            <Button onClick={draft.clear}>Discard draft</Button>
          </div>
        ) : null}
        {draft.storageUnavailable ? (
          <p role="alert" className="my-3 text-sm text-sev-medium">
            Device storage unavailable — keep this form open until you save.
          </p>
        ) : !online ? (
          <p role="status" className="my-3 text-sm text-sev-medium">
            Offline — draft retained on this device. Reconnect before saving.
          </p>
        ) : null}
        <div className="my-4 flex gap-2 md:hidden" aria-label="Site visit steps">
          {["Details", "Work", "Outputs", "Review"].map((l, i) => (
            <button
              key={l}
              type="button"
              disabled={i > step}
              onClick={() => setStep(i)}
              className={cn(
                "min-h-12 min-w-0 flex-1 rounded-lg text-xs",
                i === step
                  ? "bg-signal text-signal-foreground"
                  : "bg-panel text-mute ring-1 ring-line",
              )}
            >
              {i + 1}. {l}
            </button>
          ))}
        </div>
        <div className="space-y-3 pb-6">
          <div className={cn("space-y-3", step !== 0 && "hidden md:block")}>
            <Field label="Visit type">
              <div className="grid grid-cols-2 gap-1.5">
                {Object.entries(siteVisitTypeLabel).map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    aria-label={l}
                    aria-pressed={f.visitType === k}
                    onClick={() => set("visitType", k as SiteVisitType)}
                    className={cn(
                      "rounded-md px-2.5 py-2 text-left text-xs font-medium ring-1",
                      f.visitType === k
                        ? "bg-signal text-signal-foreground ring-signal"
                        : "ring-line text-ink hover:bg-base",
                    )}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </Field>
            <div className="grid gap-2 sm:grid-cols-3">
              <Field label="Date">
                <TextInput
                  type="date"
                  value={f.visitDate}
                  onChange={(e) => set("visitDate", e.target.value)}
                />
              </Field>
              <Field label="Start">
                <TextInput
                  type="time"
                  value={f.startTime}
                  onChange={(e) => set("startTime", e.target.value)}
                />
              </Field>
              <Field label="End">
                <TextInput
                  type="time"
                  value={f.endTime}
                  onChange={(e) => set("endTime", e.target.value)}
                />
              </Field>
            </div>
            <Field label="Engineer(s)">
              <div className="flex flex-wrap gap-1.5">
                {engineers
                  .filter((e) => e.status === "active" || f.engineerIds.includes(e.id))
                  .map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      aria-label={e.name}
                      aria-pressed={f.engineerIds.includes(e.id)}
                      onClick={() => toggleEng(e.id)}
                      className={cn(
                        "rounded-full px-2.5 py-1 text-xs ring-1",
                        f.engineerIds.includes(e.id)
                          ? "bg-signal text-signal-foreground ring-signal"
                          : "ring-line text-mute",
                      )}
                    >
                      {e.name}
                    </button>
                  ))}
              </div>
            </Field>
            <Field label="Customer / plant" hint="Optional if a location is given">
              <Select value={f.plantId} onChange={(e) => set("plantId", e.target.value)}>
                <option value="">— None (e.g. own factory) —</option>
                {data.plants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.customer}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Location">
              <TextInput
                placeholder="e.g. Chakan factory"
                value={f.location}
                onChange={(e) => set("location", e.target.value)}
              />
            </Field>
            <Field label={f.visitType === "other" ? "Purpose (required)" : "Purpose"}>
              <TextInput value={f.purpose} onChange={(e) => set("purpose", e.target.value)} />
            </Field>
          </div>
          <div className={cn("space-y-3", step !== 1 && "hidden md:block")}>
            <Field
              label="Notes"
              hint="Include machine details collected, troubleshooting actions and dashboard/connectivity verification where relevant."
            >
              <TextArea value={f.notes} onChange={(e) => set("notes", e.target.value)} />
            </Field>
            <Field label="Actual work completed / output">
              <TextArea
                aria-label="Visit actual output"
                value={f.actualOutput ?? ""}
                onChange={(e) => set("actualOutput", e.target.value)}
              />
            </Field>
          </div>
          <div className={cn("space-y-3", step !== 2 && "hidden md:block")}>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["machinesCovered", "Machines covered"],
                  ["sensorsInstalled", "Sensors installed"],
                  ["sensorsRemoved", "Sensors removed"],
                  ["sensorsReplaced", "Sensors replaced"],
                  ["gatewaysInstalled", "Gateways installed"],
                  ["issuesResolved", "Issues resolved"],
                  ["sensorsCollected", "Sensors collected"],
                  ["sensorsDelivered", "Sensors / material delivered"],
                ] as const
              )
                .filter(([key]) => visitOutputFields(f.visitType).includes(key))
                .map(([key, label]) => (
                  <Field key={key} label={label}>
                    <TextInput
                      aria-label={label}
                      type="number"
                      min={0}
                      value={f[key] ?? 0}
                      onChange={(e) => set(key, Math.max(0, Number(e.target.value) || 0))}
                    />
                  </Field>
                ))}
            </div>
            <Field label="Pending points">
              <TextArea
                aria-label="Visit pending points"
                value={f.pendingPoints ?? ""}
                onChange={(e) => set("pendingPoints", e.target.value)}
              />
            </Field>
            <Field label="Next action">
              <TextArea
                aria-label="Visit next action"
                value={f.nextAction ?? ""}
                onChange={(e) => set("nextAction", e.target.value)}
              />
            </Field>
            <Field label="Outcome">
              <Select
                value={f.outcome}
                onChange={(e) => set("outcome", e.target.value as SiteVisitOutcome)}
              >
                {Object.entries(siteVisitOutcomeLabel).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Link to execution job (optional)">
              <Select
                value={f.relatedJobId}
                onChange={(e) => {
                  const id = e.target.value;
                  const j = jobs.find((x) => x.id === id);
                  setF((p) => ({
                    ...p,
                    relatedJobId: id,
                    ...(j
                      ? {
                          plantId: p.plantId || j.plantId,
                          location: p.location || j.location,
                          engineerIds: p.engineerIds.length ? p.engineerIds : jobEngineerIds(j),
                        }
                      : {}),
                  }));
                }}
              >
                <option value="">— Not linked —</option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.plantName || j.customerName || "Job"} · {j.status}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Photo / file link">
              <TextInput
                placeholder="https://"
                value={f.attachmentLink}
                onChange={(e) => set("attachmentLink", e.target.value)}
              />
              <ExecutionAttachment
                value={f.attachmentLink}
                engineer={f.engineerIds[0] || ""}
                onChange={(value) => set("attachmentLink", value)}
                onBusy={setUploading}
                disabled={busy || !online}
              />
            </Field>
          </div>
          {step === 3 ? (
            <div className="grid gap-3 rounded-xl border border-line bg-panel p-4 md:hidden">
              <h3 className="font-semibold">Review site visit</h3>
              <p>{data.plants.find((p) => p.id === f.plantId)?.name || f.location}</p>
              <p>
                {fmtDate(f.visitDate)} · {siteVisitTypeLabel[f.visitType]}
              </p>
              <p className="whitespace-pre-wrap">
                {f.actualOutput || f.notes || "No output entered"}
              </p>
              {f.pendingPoints ? <p>Pending: {f.pendingPoints}</p> : null}
              {f.nextAction ? <p>Next: {f.nextAction}</p> : null}
              <p className="text-xs text-mute">
                {siteVisitOutcomeLabel[f.outcome]} · Same original site visit; no duplicate daily
                activity is created.
              </p>
            </div>
          ) : null}
          <div className="execution-sticky-action flex flex-wrap justify-end gap-2 pt-2">
            <div className="flex w-full gap-2 md:hidden">
              {step > 0 ? <Button onClick={() => setStep(step - 1)}>Back</Button> : null}
              {step < 3 ? (
                <Button
                  variant="solid"
                  disabled={step === 0 && !valid}
                  onClick={() => setStep(step + 1)}
                >
                  Next step
                </Button>
              ) : null}
            </div>
            <Button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    visitWhatsApp(
                      f,
                      data.plants.find((p) => p.id === f.plantId)?.name ?? f.location,
                      f.engineerIds
                        .map((id) => engineers.find((e) => e.id === id)?.name ?? id)
                        .join(", "),
                    ),
                  );
                  toast.success("WhatsApp update copied");
                } catch {
                  toast.error("Could not copy. Allow clipboard access and try again.");
                }
              }}
            >
              Copy WhatsApp Update
            </Button>
            <Button disabled={busy || uploading} onClick={onClose}>Cancel</Button>
            <Button
              variant="solid"
              className={cn(step !== 3 && "hidden md:inline-flex")}
              disabled={!valid || busy || uploading || !online}
              onClick={async () => {
                setBusy(true);
                try {
                  await saveSiteVisit(f);
                  draft.clear();
                  toast.success("Site visit saved");
                  onClose();
                } catch {
                  toast.error("Could not save visit");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Save visit
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
