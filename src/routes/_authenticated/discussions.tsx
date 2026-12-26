import { CustomerSupport } from "@/components/console/CustomerSupport";
import { CustomerComms } from "@/components/console/CustomerComms";
import { MachineAnalysisSection, MachinePicker, useKnownPlantMachines, type PickedMachine } from "@/components/console/TicketAnalysis";
import { analysisRows, blankAnalysis } from "@/lib/ticket-analysis";
import { DEFAULT_TICKET_FILTER, matchesTicketFilter, selectedFilteredTicket, type TicketFilter } from "@/lib/ticket-filter";
import { toast } from "sonner";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useDomain } from "@/lib/domain";
import { AppShell } from "@/components/console/AppShell";
import { Bell, ThumbsUp } from "lucide-react";
import {
  Button,
  Chip,
  Empty,
  Field,
  Kpi,
  Panel,
  PageHeader,
  Select,
  TextArea,
  TextInput,
} from "@/components/console/ui";
import { cn } from "@/lib/utils";
import {
  customerCategoryLabel,
  TODAY,
  allAskFor,
  allPriorities,
  allTicketStatuses,
  analystsOf,
  askForLabel,
  createTicket,
  currentUser,
  engineerName,
  fmtDate,
  initialsOf,
  isManager,
  managersOf,
  markThreadRead,
  toggleAck,
  chatUnread,
  plantName,
  plantThread,
  priorityLabel,
  removeTicket,
  publishTicketAnalysis,
  requestMachineInfo,
  saveTicketAnalysis,
  sendMessage,
  setTicketStatus,
  threadMessages,
  ticketKpis,
  ticketSeverity,
  ticketStatusLabel,
  ticketStatusSeverity,
  ticketThread,
  totalUnread,
  unreadCount,
  useData,
  type AskFor,
  type CustomerCategory,
  type TicketPriority,
  type TicketStatus,
} from "@/lib/store";

export const Route = createFileRoute("/_authenticated/discussions")({
  validateSearch: (s: Record<string, unknown>): { unread?: boolean | undefined; thread?: string | undefined; tickets?: boolean | undefined; support?: string | undefined } => ({
    support: typeof s["support"] === "string" ? s["support"] : undefined,
    unread: s["unread"] ? true : undefined,
    tickets: s["tickets"] ? true : undefined,
    thread: typeof s["thread"] === "string" ? s["thread"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Discussion & Tickets — Forbes Marshall CM Portal" },
      {
        name: "description",
        content:
          "Internal engineer–manager chat with plant-wise channels and machine observation tickets that request an observation or recommendation.",
      },
      { property: "og:title", content: "Discussion & Tickets — Forbes Marshall CM Portal" },
      {
        property: "og:description",
        content: "Raise a ticket for a plant, area and machine, discuss internally and record the recommendation given.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DiscussionsPage,
});

const emptyTicket = {
  plantId: "",
  area: "",
  machine: "",
  machines: [] as string[],
  areas: [] as string[],
  items: [] as PickedMachine[],
  subject: "",
  observation: "",
  askFor: "both" as AskFor,
  priority: "medium" as TicketPriority,
};

function DiscussionsPage() {
  const data = useData();
  const search = Route.useSearch();
  const exec = useDomain() === "execution";
  const me = currentUser(data);
  const meId = me?.id ?? "";
  const manager = isManager(data, meId);
  const team = analystsOf(data);
  const tk = ticketKpis(data, meId);

  const [tab, setTab] = useState<"tickets" | "plants" | "comms" | "support">(search.support ? "support" : exec ? "plants" : "tickets");
  // A support alert clicked while this page is already open only changes the URL, so follow it.
  useEffect(() => { if (search.support) setTab("support"); }, [search.support]);
  const [statusFilter, setStatusFilter] = useState<TicketFilter>(DEFAULT_TICKET_FILTER);
  const [plantFilter, setPlantFilter] = useState("all");
  const [catFilter, setCatFilter] = useState<"total" | CustomerCategory>("total");
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState(emptyTicket);
  const [notice, setNotice] = useState("");
  const [reply, setReply] = useState("");
  const [showMachines, setShowMachines] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [selectedPlant, setSelectedPlant] = useState<string | null>(null);

  const lastKey = useMemo(() => {
    const m = new Map<string, string>();
    for (const x of data.messages ?? []) {
      const k = `${x.date} ${x.at}`;
      if ((m.get(x.thread) ?? "") < k) m.set(x.thread, k);
    }
    return m;
  }, [data.messages]);

  const tickets = useMemo(
    () =>
      data.tickets
        .filter((t) => manager || t.raisedBy === meId || t.assignedTo === meId)
        .filter((t) => matchesTicketFilter(t.status, statusFilter))
        .filter((t) => (plantFilter === "all" ? true : t.plantId === plantFilter))
        .map((t) => {
          const raised = `${t.raisedOn} ${t.raisedAt}`;
          const msg = lastKey.get(ticketThread(t.id)) ?? "";
          return { t, k: msg > raised ? msg : raised };
        })
        .sort((a, b) => (a.k < b.k ? 1 : a.k > b.k ? -1 : 0))
        .map((x) => x.t),
    [data.tickets, statusFilter, plantFilter, manager, meId, lastKey],
  );

  const ticket = selectedFilteredTicket(tickets, selectedTicket);
  const chatPlants = useMemo(
    () =>
      (catFilter === "total" ? data.plants : data.plants.filter((p) => (p.category ?? "order") === catFilter))
        .map((p, i) => ({ p, i, k: lastKey.get(plantThread(p.id)) ?? "" }))
        .sort((a, b) => (a.k < b.k ? 1 : a.k > b.k ? -1 : a.i - b.i))
        .map((x) => x.p),
    [data.plants, catFilter, lastKey],
  );
  const plantId = selectedPlant ?? chatPlants[0]?.id ?? data.plants[0]?.id ?? "";
  const chatCategoryCounts = {
    order: data.plants.filter((p) => (p.category ?? "order") === "order").length,
    demo: data.plants.filter((p) => (p.category ?? "order") === "demo").length,
  };
  const thread = tab === "tickets" ? (ticket ? ticketThread(ticket.id) : "") : plantId ? plantThread(plantId) : "";
  const msgs = thread ? threadMessages(data, thread) : [];

  useEffect(() => {
    if (thread && meId) markThreadRead(thread, meId);
  }, [thread, meId, msgs.length]);

  // Deep link: ?thread=... or ?unread=1 opens the newest unread conversation.
  const [jumped, setJumped] = useState(false);
  useEffect(() => {
    if (jumped || !meId) return;
    if (search.tickets) {
      setJumped(true);
      setTab("tickets");
      setStatusFilter("all");
      const t = tickets.find((x) => unreadCount(data, ticketThread(x.id), meId) > 0) ?? tickets[0];
      if (t) setSelectedTicket(t.id);
      return;
    }
    if (!(data.messages ?? []).length) return;
    let target = search.thread ?? "";
    if (!target && search.unread) {
      const unread = (data.messages ?? [])
        .filter((x) => x.thread.startsWith("plant:") && x.authorId !== meId && !x.readBy.includes(meId))
        .sort((a, b) => (`${a.date} ${a.at}` < `${b.date} ${b.at}` ? 1 : -1));
      target = unread[0]?.thread ?? "";
    }
    setJumped(true);
    if (target.startsWith("ticket:")) {
      setTab("tickets");
      setStatusFilter("all");
      setSelectedTicket(target.slice(7));
    } else if (target.startsWith("plant:")) {
      setTab("plants");
      setCatFilter("total");
      setSelectedPlant(target.slice(6));
    }
  }, [jumped, meId, data.messages, search.thread, search.unread, search.tickets, tickets]);

  const set = (k: "plantId" | "subject" | "observation" | "askFor" | "priority", v: string) => setForm((f) => ({ ...f, [k]: v }));
  const known = useKnownPlantMachines(data.tickets, form.plantId);
  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(""), 3500);
  };

  const raise = () => {
    const raisedBy = manager ? team[0]?.id ?? meId : meId;
    const res = createTicket({
      ...form,
      area: form.areas.join(", "),
      machine: form.items[0]?.machine ?? "",
      machines: form.items.map((i) => i.machine),
      areas: form.areas,
      analysis: form.items.map((i) => blankAnalysis(i.machine, i.area, i.note.trim(), known.idOf(i.area, i.machine))),
      raisedBy,
      assignedTo: managersOf(data)[0]?.id ?? "",
    });
    flash(res.message);
    if (res.ok) {
      setForm(emptyTicket);
      setShowNew(false);
      if (res.id) setSelectedTicket(res.id);
      setTab("tickets");
    }
  };

  const send = () => {
    if (!thread) return;
    const res = sendMessage(thread, meId, reply);
    if (res.ok) setReply("");
    else flash(res.message);
  };

  return (
    <AppShell>
      <PageHeader
        title="Discussion & Tickets"
        subtitle="Internal engineer–manager chat, plant-wise channels and machine observation tickets"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {notice ? <span className="text-xs text-signal">{notice}</span> : null}
            <Button variant="solid" onClick={() => setShowNew((s) => !s)}>
              {showNew ? "Close form" : "Raise ticket"}
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Open tickets" value={tk.open} tone={tk.open ? "medium" : "low"} hint={`${tk.closed} closed`} />
        <Kpi
          label="Awaiting manager reply"
          value={tk.waitingOnManager}
          tone={tk.waitingOnManager ? "high" : "low"}
          hint="Observation / recommendation pending"
        />
        <Kpi label="High or critical" value={tk.critical} tone={tk.critical ? "high" : "low"} />
        <Kpi label="Unread messages" value={chatUnread(data, meId)} hint={me ? `for ${me.name}` : ""} />
      </div>

      {showNew ? (
        <Panel className="mt-4" title="Raise a ticket" meta={`Raised ${fmtDate(TODAY)}`}>
          <div className="grid gap-3 p-4 md:grid-cols-3">
            <Field label="Plant name">
              <Select value={form.plantId} onChange={(e) => setForm((f) => ({ ...f, plantId: e.target.value, areas: [], items: [] }))}>
                <option value="">Select plant…</option>
                {data.plants.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </Select>
            </Field>
            <div className="md:col-span-3">
              <MachinePicker
                areas={form.areas}
                onAreas={(areas) => setForm((f) => ({ ...f, areas }))}
                items={form.items}
                onItems={(items) => setForm((f) => ({ ...f, items }))}
                knownAreas={known.areas}
                knownMachines={known.machines}
              />
            </div>
            <Field label="Subject">
              <TextInput value={form.subject} onChange={(e) => set("subject", e.target.value)} placeholder="Short title of the issue" />
            </Field>
            <Field label="Required from manager">
              <Select value={form.askFor} onChange={(e) => set("askFor", e.target.value)}>
                {allAskFor.map((a) => (
                  <option key={a} value={a}>{askForLabel[a]}</option>
                ))}
              </Select>
            </Field>
            <Field label="Priority">
              <Select value={form.priority} onChange={(e) => set("priority", e.target.value)}>
                {allPriorities.map((p) => (
                  <option key={p} value={p}>{priorityLabel[p]}</option>
                ))}
              </Select>
            </Field>
            <div className="md:col-span-3">
              <Field
                label="Observation by engineer"
                hint="Write it as possible / suspected / indication of — confirmation comes only after verification."
              >
                <TextArea
                  value={form.observation}
                  onChange={(e) => set("observation", e.target.value)}
                  placeholder="What was seen, what the site says, what you need from the manager"
                />
              </Field>
            </div>
            <div className="flex items-center gap-2 md:col-span-3">
              <Button variant="solid" onClick={raise} disabled={!form.plantId || !form.items.length || !form.subject.trim()}>
                Send to manager
              </Button>
              <Button variant="ghost" onClick={() => setForm(emptyTicket)}>Clear</Button>
            </div>
          </div>
        </Panel>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant={tab === "support" ? "solid" : "outline"} onClick={() => setTab("support")}>Technical Support Requests</Button>
        {!exec && (
          <Button variant={tab === "tickets" ? "solid" : "outline"} onClick={() => setTab("tickets")}>
            Tickets
          </Button>
        )}
        <Button variant={tab === "plants" ? "solid" : "outline"} onClick={() => setTab("plants")}>
          Plant-wise chat
        </Button>
        {!exec && (
          <Button variant={tab === "comms" ? "solid" : "outline"} onClick={() => setTab("comms")}>
            Customer Communication
          </Button>
        )}
      </div>

      {tab === "support" ? <CustomerSupport key={search.support||""} mode="support" requestId={search.support||""} /> : tab === "comms" ? <CustomerComms /> : (

      <div className="mt-3 grid items-start gap-4 xl:grid-cols-[20rem_1fr]">
        {tab === "tickets" ? (
          <Panel
            title="Tickets"
            meta={
              <div className="flex gap-2">
                <Select aria-label="Ticket status" className="w-28" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as TicketFilter)}>
                  {allTicketStatuses.map((s) => (
                    <option key={s} value={s}>{ticketStatusLabel[s]}</option>
                  ))}
                  <option value="all">All</option>
                </Select>
                <Select className="w-28" value={plantFilter} onChange={(e) => setPlantFilter(e.target.value)}>
                  <option value="all">All plants</option>
                  {data.plants.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </Select>
              </div>
            }
          >
            {tickets.length ? (
              <div className="max-h-[32rem] overflow-y-auto">
                {tickets.map((t) => {
                  const unread = unreadCount(data, ticketThread(t.id), meId);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTicket(t.id)}
                      className={cn(
                        "block w-full border-t border-line/60 px-4 py-2.5 text-left first:border-0",
                        ticket?.id === t.id ? "bg-signal/10" : "hover:bg-black/[0.03]",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="num text-[11px] text-mute">{t.ticketNo}</span>
                        <Chip severity={ticketStatusSeverity(t.status)} label={ticketStatusLabel[t.status]} />
                      </div>
                      <div className="mt-0.5 truncate text-sm font-medium">{t.subject}</div>
                      <div className="truncate text-[11px] text-mute">
                        {(() => { const n = t.machines?.length || (t.machine ? 1 : 0); const ar = t.areas?.length || (t.area ? 1 : 0); return `${plantName(data, t.plantId)} · ${n} machine${n === 1 ? "" : "s"} · ${ar} area${ar === 1 ? "" : "s"}`; })()}
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <Chip severity={ticketSeverity(t.priority)} label={priorityLabel[t.priority]} />
                        {unread ? (
                          <span className="num inline-flex items-center gap-1 text-[10px] font-semibold text-sev-high">
                            <span className="size-2 rounded-full bg-sev-high" aria-label="Unread" />
                            {unread} new
                          </span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <Empty>No tickets for this filter.</Empty>
            )}
          </Panel>
        ) : (
          <Panel
            title="Plant channels"
            meta={
              <span className="inline-flex rounded-md ring-1 ring-line/80 p-0.5">
                {(["total", "order", "demo"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCatFilter(c)}
                    className={`rounded px-2.5 py-1 text-xs capitalize transition-[background-color] ${
                      catFilter === c ? "bg-signal/10 text-signal" : "text-mute hover:bg-black/5"
                    }`}
                  >
                    {c === "total" ? `Total (${data.plants.length})` : `${c} (${chatCategoryCounts[c]})`}
                  </button>
                ))}
              </span>
            }
          >
            {chatPlants.length ? (
              <div className="max-h-[32rem] overflow-y-auto">
                {chatPlants.map((p) => {
                  const unread = unreadCount(data, plantThread(p.id), meId);
                  const last = threadMessages(data, plantThread(p.id)).slice(-1)[0];
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPlant(p.id)}
                      className={cn(
                        "block w-full border-t border-line/60 px-4 py-2.5 text-left first:border-0",
                        plantId === p.id ? "bg-signal/10" : "hover:bg-black/[0.03]",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn("truncate text-sm", unread ? "font-semibold" : "font-medium")}>{p.name}</span>
                        <span className="ml-2 flex shrink-0 items-center gap-2">
                          <span className="text-[10px] text-mute">{customerCategoryLabel[(p.category ?? "order") as CustomerCategory]}</span>
                          {unread ? (
                            <span className="relative inline-grid size-6 place-items-center text-sev-high" title={`${unread} new message${unread > 1 ? "s" : ""}`}>
                              <Bell className="size-4" />
                              <span className="num absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-sev-high px-1 text-[9px] font-semibold text-signal-foreground">{unread}</span>
                            </span>
                          ) : null}
                        </span>
                      </div>
                      <div className="truncate text-[11px] text-mute">
                        {last ? `${fmtDate(last.date)} ${last.at} · ${engineerName(data, last.authorId)}: ${last.text}` : "No messages yet"}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <Empty>No {catFilter} plants.</Empty>
            )}
          </Panel>
        )}

        <div className="grid gap-4">
          {tab === "tickets" && ticket ? (
            <Panel
              title={`${ticket.ticketNo} · ${ticket.subject}`}
              meta={
                <span className="flex items-center gap-2">
                  <Chip severity={ticketSeverity(ticket.priority)} label={priorityLabel[ticket.priority]} />
                  <Chip severity={ticketStatusSeverity(ticket.status)} label={ticketStatusLabel[ticket.status]} />
                </span>
              }
            >
              <div className="grid gap-3 p-4">
                <div className="panel-inset grid gap-2 p-3 text-sm sm:grid-cols-3">
                  <div>
                    <div className="label-caps">Plant</div>
                    <div>{plantName(data, ticket.plantId)}</div>
                  </div>
                  <div>
                    <div className="label-caps">Areas</div>
                    <div>{(ticket.areas?.length ? ticket.areas : ticket.area ? [ticket.area] : []).map((a) => <div key={a}>{a}</div>)}{!ticket.areas?.length && !ticket.area ? "—" : null}</div>
                  </div>
                  <div>
                    <div className="label-caps">Machines</div>
                    <div>
                      {(ticket.machines?.length || 1)} machine{(ticket.machines?.length || 1) === 1 ? "" : "s"} selected{" "}
                      <button type="button" className="text-xs text-signal hover:underline" onClick={() => setShowMachines((v) => !v)}>
                        {showMachines ? "Hide" : "View machines"}
                      </button>
                      {showMachines ? (
                        <ul className="mt-1 text-xs text-mute">
                          {analysisRows(ticket).map((a, i) => <li key={i}>{a.machine}{a.area ? ` · ${a.area}` : ""}</li>)}
                        </ul>
                      ) : null}
                    </div>
                  </div>
                  <div>
                    <div className="label-caps">Raised by</div>
                    <div>
                      {engineerName(data, ticket.raisedBy)} · <span className="num">{fmtDate(ticket.raisedOn)} {ticket.raisedAt}</span>
                    </div>
                  </div>
                  <div>
                    <div className="label-caps">Assigned to</div>
                    <div>{engineerName(data, ticket.assignedTo)}</div>
                  </div>
                  <div>
                    <div className="label-caps">Required</div>
                    <div>{askForLabel[ticket.askFor]}</div>
                  </div>
                </div>

                <div>
                  <div className="label-caps">Engineer observation / support request</div>
                  <p className="mt-1 text-sm text-mute">{ticket.observation || "—"}</p>
                </div>

                {ticket.response && !ticket.publishedOn && !ticket.analysis?.length ? (
                  <div className="panel-inset p-3">
                    <div className="label-caps">Manager's observation / recommendation</div>
                    <p className="mt-1 whitespace-pre-wrap text-sm">{ticket.response}</p>
                    <div className="num mt-1 text-[11px] text-mute">Given {fmtDate(ticket.respondedOn)}</div>
                  </div>
                ) : null}

                <MachineAnalysisSection
                  key={ticket.id}
                  rows={analysisRows(ticket)}
                  editable={manager}
                  published={!!ticket.publishedOn}
                  plantId={ticket.plantId}
                  ticketId={ticket.id}
                  tickets={data.tickets}
                  nameOf={(id) => engineerName(data, id) || id}
                  analystId={meId}
                  today={TODAY}
                  onSave={(rows) => saveTicketAnalysis(ticket.id, rows)}
                  onRequestInfo={(rows, machine, text) => {
                    const res = requestMachineInfo(ticket.id, meId, rows, machine, text);
                    flash(res.ok ? `Information requested for ${machine}.` : res.message);
                  }}
                  onPublish={async (rows) => { const result = await publishTicketAnalysis(ticket.id, meId, rows); flash(result.message); }}
                />

                <div className="flex flex-wrap items-center gap-2">
                  {ticket.publishedOn && ticket.response ? (
                    <Button
                      onClick={() => {
                        void navigator.clipboard?.writeText(ticket.response ?? "");
                        toast("Analysis copied — review and edit the wording before adding it to the customer report.");
                      }}
                    >
                      Use in report
                    </Button>
                  ) : null}
                  {ticket.status !== "closed" ? (
                    <Button onClick={() => setTicketStatus(ticket.id, "closed")}>Close ticket</Button>
                  ) : (
                    <Button onClick={() => setTicketStatus(ticket.id, "in-discussion")}>Reopen</Button>
                  )}
                  <Button variant="ghost" onClick={() => { removeTicket(ticket.id); setSelectedTicket(null); }}>
                    Delete
                  </Button>
                </div>
              </div>
            </Panel>
          ) : null}

          <Panel
            title={tab === "tickets" ? "Ticket discussion" : `Plant chat · ${plantId ? plantName(data, plantId) : "—"}`}
            meta={me ? `You are ${me.name}` : null}
          >
            {thread ? (
              <>
                <div className="flex max-h-[26rem] flex-col gap-2 overflow-y-auto p-4">
                  {msgs.length ? (
                    msgs.map((x) => {
                      const mine = x.authorId === meId;
                      return (
                        <div key={x.id} className={cn("flex gap-2", mine && "flex-row-reverse")}>
                          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-base text-[10px] font-semibold text-mute ring-1 ring-line">
                            {initialsOf(engineerName(data, x.authorId))}
                          </span>
                          <div
                            className={cn(
                              "max-w-[85%] rounded-lg px-3 py-2 text-sm ring-1",
                              mine ? "bg-signal/10 ring-signal/30" : "bg-panel ring-line/70",
                            )}
                          >
                            <div className="text-[11px] text-mute">
                              {engineerName(data, x.authorId)} · <span className="num">{fmtDate(x.date)} {x.at}</span>
                            </div>
                            <div className="mt-0.5 whitespace-pre-wrap">{x.text}</div>
                            {(() => {
                              const acks = (x.ackedBy ?? []).filter((u) => u !== x.authorId);
                              const iAcked = acks.includes(meId);
                              if (mine)
                                return (
                                  <div className={cn("mt-1 flex items-center justify-end gap-1 text-[10px]", acks.length ? "font-medium text-sev-low" : "text-mute")}>
                                    {acks.length ? (
                                      <><ThumbsUp className="size-3" /> Acknowledged by {acks.map((u) => engineerName(data, u).split(" ")[0]).join(", ")}</>
                                    ) : "Sent"}
                                  </div>
                                );
                              return (
                                <div className="mt-1 flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => toggleAck(x.id, meId)}
                                    title={iAcked ? "You acknowledged this — tap to undo" : "Acknowledge with a thumbs up"}
                                    className={cn(
                                      "inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] ring-1",
                                      iAcked ? "bg-sev-low/10 font-medium text-sev-low ring-sev-low/40" : "text-mute ring-line hover:bg-black/5",
                                    )}
                                  >
                                    <ThumbsUp className="size-3" /> {iAcked ? "Acknowledged" : "Acknowledge"}
                                  </button>
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <Empty>No messages yet — start the discussion below.</Empty>
                  )}
                </div>
                <div className="flex items-end gap-2 border-t border-line/70 p-3">
                  <TextArea
                    className="min-h-11"
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="Write a message…"
                  />
                  <Button variant="solid" onClick={send} disabled={!reply.trim()}>Send</Button>
                </div>
              </>
            ) : (
              <Empty>Select a ticket or plant to open the chat.</Empty>
            )}
          </Panel>
        </div>
      </div>
      )}
    </AppShell>
  );
}
