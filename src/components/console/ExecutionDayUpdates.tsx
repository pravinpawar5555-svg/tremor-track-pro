import { WhatsAppReminder } from "./ExecutionUpdateReminders";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button, Empty, Panel, TextArea } from "./ui";
import type { DaySubmission } from "@/lib/execution-field";
import { fmtDate } from "@/lib/store";

const at = (value: string) => new Date(value).toLocaleString("en-GB");

/** The engineer's submitted daily update: always shown in full, and editable by its own engineer. */
export function SubmittedDayNote({
  submission,
  engineer,
  editable,
  online,
  busy,
  onSave,
}: {
  submission: DaySubmission;
  engineer: string;
  editable: boolean;
  online: boolean;
  busy: boolean;
  onSave: (note: string) => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false),
    [text, setText] = useState(submission.note);
  return (
    <section
      data-testid="submitted-day-update"
      className="rounded-lg bg-sev-low/10 p-3 text-sm ring-1 ring-sev-low/30"
    >
      <p className="text-sev-low">
        <CheckCircle2 className="mr-2 inline size-4" />
        Submitted {at(submission.submitted_at)}
        {submission.updated_at ? ` · updated ${at(submission.updated_at)}` : ""}. You can still add
        and edit activities; changes are recorded in history.
      </p>
      <h3 className="mt-3 text-xs font-semibold text-mute">Daily update — {engineer}</h3>
      {editing ? (
        <div className="mt-2 grid gap-2">
          <TextArea
            aria-label="Edit daily update"
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="solid"
              disabled={busy || !online || text === submission.note}
              onClick={async () => {
                try {
                  await onSave(text);
                  setEditing(false);
                  toast.success("Daily update saved");
                } catch {
                  toast.error("Could not save the daily update. Check your connection and try again.");
                }
              }}
            >
              {busy ? "Saving…" : "Save daily update"}
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                setText(submission.note);
                setEditing(false);
              }}
            >
              Cancel
            </Button>
          </div>
          {!online ? <p className="text-xs text-sev-high">Offline — reconnect before saving.</p> : null}
        </div>
      ) : (
        <>
          <p className="mt-1 whitespace-pre-wrap break-words text-ink">
            {submission.note || "No summary text was written for this day."}
          </p>
          {editable ? (
            <Button className="mt-2" onClick={() => setEditing(true)}>
              Edit daily update
            </Button>
          ) : null}
        </>
      )}
    </section>
  );
}

/** Every engineer's submitted update for one date — the manager's team view. */
export function TeamDayUpdates({
  engineers,
  submissions,
  date,
  onOpen,
  compact = false,
}: {
  engineers: { id: string; name: string; status: string; mobile?: string }[];
  submissions: DaySubmission[];
  date: string;
  onOpen?: (engineerId: string) => void;
  compact?: boolean;
}) {
  const team = engineers.filter((e) => e.status === "active");
  return (
    <Panel title="Team daily updates" meta={fmtDate(date)}>
      <div data-testid="team-day-updates" className="divide-y divide-line/60">
        {team.map((e) => {
          const s = submissions.find((x) => x.engineer_id === e.id && x.work_date === date);
          return (
            <div key={e.id} className="px-4 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <b>{e.name}</b>
                <span className={s ? "text-xs text-sev-low" : "text-xs text-mute"}>
                  {s
                    ? `Submitted ${at(s.submitted_at)}${s.updated_at ? ` · updated ${at(s.updated_at)}` : ""}`
                    : "Not submitted yet"}
                </span>
              </div>
              {s ? (
                <p className={"mt-1 whitespace-pre-wrap break-words" + (compact ? " text-xs text-mute" : "")}>
                  {s.note || "No summary text was written."}
                </p>
              ) : null}
              {!s ? <div className="mt-2"><WhatsAppReminder engineer={e} date={date}/></div> : null}
              {onOpen ? (
                <Button className="mt-2" onClick={() => onOpen(e.id)}>
                  Open {e.name.split(" ")[0]}'s day
                </Button>
              ) : null}
            </div>
          );
        })}
        {!team.length ? <Empty>No active Execution engineer.</Empty> : null}
      </div>
    </Panel>
  );
}

/** Submitted daily updates across a date range, for Work History. */
export function DayUpdateRegister({
  submissions,
  nameOf,
}: {
  submissions: DaySubmission[];
  nameOf: (id: string) => string;
}) {
  if (!submissions.length) return null;
  const rows = [...submissions].sort(
    (a, b) => b.work_date.localeCompare(a.work_date) || a.engineer_id.localeCompare(b.engineer_id),
  );
  return (
    <Panel title={`Submitted daily updates (${rows.length})`}>
      <div data-testid="day-update-register" className="divide-y divide-line/60">
        {rows.map((s) => (
          <div key={s.id} className="px-4 py-3 text-sm">
            <div className="flex flex-wrap justify-between gap-2 text-xs text-mute">
              <b className="text-ink">
                {fmtDate(s.work_date)} · {nameOf(s.engineer_id)}
              </b>
              <span>Submitted {at(s.submitted_at)}</span>
            </div>
            <p className="mt-1 whitespace-pre-wrap break-words">
              {s.note || "No summary text was written."}
            </p>
          </div>
        ))}
      </div>
    </Panel>
  );
}
