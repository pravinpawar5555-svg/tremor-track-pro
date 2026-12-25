import { PlantSpocLabel } from "./CustomerSupport";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ChevronRight, Download, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button, Empty, Field, Select, TextArea, TextInput } from "@/components/console/ui";
import { TODAY, engineerName, fmtDate, useData, type Plant } from "@/lib/store";
import { allConditions, conditionLabel } from "@/lib/ticket-analysis";
import { groupByMachine, showCondition, showFault, showText } from "@/lib/machine-history";
import { TechnicalImport } from "@/components/console/TechnicalImport";
import {
  GATEWAY_ISSUES, GATEWAY_STATUS, MACHINE_STATUS, MACHINE_TYPES, SENSOR_ISSUES, SENSOR_STATUS, SENSOR_TYPES, STANDARD_POINTS,
  buildTechCsv, faultHistory, gatewaySensorCount, hasIssue, isActiveSensor, moveSensor, pointSensors, replaceSensor, reportIssue,
  resolveIssue, saveRecord, removeRecord, removeBlocker, removeDevice, deviceBlocker, findSerialOwner, normSerial, pointSerialHistory, REPLACE_REASONS, searchTech, sensorPath, techTotals, useTechnical,
  type Area, type Gateway, type Machine, type Point, type Sensor, type TechData,
} from "@/lib/technical";

type Tab = "monitor" | "overview" | "machines" | "sensors" | "gateways" | "history";
type Form =
  | { kind: "area"; row: Partial<Area> }
  | { kind: "machine"; row: Partial<Machine> }
  | { kind: "point"; row: Partial<Point> }
  | { kind: "sensor"; row: Partial<Sensor> }
  | { kind: "gateway"; row: Partial<Gateway> };

const tone = (s: string) =>
  ["installed", "online", "running", "active"].includes(s) ? "bg-sev-low/10 text-sev-low"
  : ["faulty", "troubleshooting", "offline"].includes(s) ? "bg-sev-high/10 text-sev-high"
  : "bg-black/5 text-mute";
const label = (map: Record<string, string>, s: string) => map[s] ?? s;
function Pill({ s, map }: { s: string; map: Record<string, string> }) {
  return <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ${tone(s)}`}>{label(map, s)}</span>;
}
function Stat({ n, l, warn }: { n: number; l: string; warn?: boolean }) {
  return <div className="rounded-md px-3 py-2 ring-1 ring-line"><div className={`num text-xl font-semibold ${warn && n ? "text-sev-high" : ""}`}>{n}</div><div className="text-xs text-mute">{l}</div></div>;
}

export function PlantTechnical({ plant, onClose }: { plant: Plant | null; onClose: () => void }) {
  return (
    <Sheet open={!!plant} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-screen max-w-none overflow-y-auto p-3 sm:max-w-none sm:p-6">
        <div className="mx-auto w-full max-w-6xl">
        {plant ? <Body plant={plant} /> : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Body({ plant }: { plant: Plant }) {
  const app = useData();
  const by = engineerName(app, app.currentUserId);
  const { data, loading, error, refresh } = useTechnical(plant.id);
  const [tab, setTab] = useState<Tab>("monitor");
  const [q, setQ] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [machineId, setMachineId] = useState<string | null>(null);
  const [sensorId, setSensorId] = useState<string | null>(null);
  const [sensorMode, setSensorMode] = useState<"" | "replace">("");
  const [gatewayId, setGatewayId] = useState<string | null>(null);
  const t = techTotals(data);
  const hits = useMemo(() => searchTech(data, q), [data, q]);
  const ctx = { plant, data, by, refresh, setForm, openMachine: setMachineId, openSensor: (id: string) => { setSensorMode(""); setSensorId(id); }, replaceSensorNow: (id: string) => { setSensorMode("replace"); setSensorId(id); }, openGateway: setGatewayId };

  const exportCsv = (areaId?: string) => {
    const blob = new Blob(["\uFEFF" + buildTechCsv(data, plant.name, areaId)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${plant.name.replace(/[^\w-]+/g, "_")}_technical_${TODAY}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const openHit = (h: ReturnType<typeof searchTech>[number]) => {
    setQ("");
    if (h.kind === "machine" || h.kind === "point") setMachineId(h.id);
    else if (h.kind === "sensor") setSensorId(h.id);
    else if (h.kind === "gateway") setGatewayId(h.id);
    else setTab("machines");
  };

  return (
    <>
      <SheetHeader>
        <SheetTitle className="pr-8 text-left text-base sm:text-lg"><span className="block truncate">{plant.name}</span><span className="block text-xs font-normal text-mute">Technical register</span></SheetTitle>
        <PlantSpocLabel id={plant.id}/>
        <p className="text-xs text-mute">{plant.customer}{plant.location ? ` · ${plant.location}` : ""}</p>
      </SheetHeader>
      <div className="sticky -top-3 z-30 -mx-3 bg-background px-3 pb-1 pt-2 sm:-top-6 sm:mx-0 sm:px-0">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-2 size-4 text-mute" />
        <TextInput className="pl-8" placeholder="Search machine, tag, sensor serial…" value={q} onChange={(e) => setQ(e.target.value)} />
        {q ? (
          <div className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-md bg-panel p-1 shadow-lg ring-1 ring-line">
            {hits.length ? hits.map((h) => (
              <button key={h.kind + h.id + h.label} type="button" onClick={() => openHit(h)} className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-black/5">
                <span className="min-w-0 truncate"><span className="font-medium">{h.label}</span> <span className="text-xs text-mute">{h.sub}</span></span>
                <span className="label-caps shrink-0">{h.kind}</span>
              </button>
            )) : <p className="px-2 py-2 text-sm text-mute">No match</p>}
          </div>
        ) : null}
      </div>
      <div className="-mx-3 mt-2 flex gap-1 overflow-x-auto border-b border-line px-3 pb-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {([["monitor", "Monitoring"], ["overview", "Overview"], ["machines", "Areas & Machines"], ["sensors", "Sensors"], ["gateways", "Gateways"], ["history", "Analysis History"]] as [Tab, string][]).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${tab === k ? "bg-signal/10 text-signal" : "text-mute hover:bg-black/5"}`}>{l}</button>
        ))}
      </div>
      </div>
      {error ? <p className="mt-3 text-sm text-sev-high">Could not load: {error.message}</p> : loading ? <p className="mt-3 text-sm text-mute">Loading…</p> : (
        <div className="mt-3 text-sm">
          {tab === "monitor" ? <MonitorTab {...ctx} /> : tab === "overview" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                <Stat n={t.areas} l="Areas" /><Stat n={t.machines} l="Machines" /><Stat n={t.points} l="Points" />
                <Stat n={t.sensors} l="Sensors" /><Stat n={t.gateways} l="Gateways" /><Stat n={t.issues} l="Issues" warn />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap [&>button]:justify-center">
                <Button onClick={() => setForm({ kind: "area", row: { plant_id: plant.id } })}><Plus className="size-3.5" />Area</Button>
                <Button onClick={() => data.areas.length ? setForm({ kind: "machine", row: { plant_id: plant.id, area_id: data.areas[0]!.id } }) : toast.error("Add an area first")}><Plus className="size-3.5" />Machine</Button>
                <Button onClick={() => setForm({ kind: "sensor", row: { plant_id: plant.id } })}><Plus className="size-3.5" />Sensor</Button>
                <Button onClick={() => setForm({ kind: "gateway", row: { plant_id: plant.id } })}><Plus className="size-3.5" />Gateway</Button>
                <Button variant="ghost" onClick={() => exportCsv()}><Download className="size-3.5" />Export CSV</Button>
                <TechnicalImport plantId={plant.id} data={data} by={by} onDone={refresh} />
              </div>
              <div>
                <div className="label-caps mb-1">Open issues</div>
                {[...data.sensors.filter(hasIssue).map((s) => ({ id: s.id, t: `Sensor ${s.serial_no}`, f: () => setSensorId(s.id) })), ...data.gateways.filter((g) => ["offline", "troubleshooting", "faulty"].includes(g.status)).map((g) => ({ id: g.id, t: `Gateway ${g.name}`, f: () => setGatewayId(g.id) }))].map((x) => (
                  <button key={x.id} type="button" onClick={x.f} className="block text-left text-signal hover:underline">{x.t}</button>
                ))}
                {!t.issues ? <p className="text-mute">No open sensor or gateway issues.</p> : null}
              </div>
              <RecentEvents data={data} />
            </div>
          ) : tab === "machines" ? <MachinesTab {...ctx} onExport={exportCsv} />
            : tab === "sensors" ? <SensorsTab {...ctx} />
            : tab === "gateways" ? <GatewaysTab {...ctx} />
            : <HistoryTab entries={faultHistory(app.tickets, plant.id)} data={data} nameOf={(id) => engineerName(app, id)} />}
        </div>
      )}
      {form ? <RecordForm form={form} ctx={ctx} onClose={() => setForm(null)} /> : null}
      {machineId ? <MachineDetail id={machineId} ctx={ctx} onClose={() => setMachineId(null)} /> : null}
      {sensorId ? <SensorDetail key={sensorId + sensorMode} id={sensorId} initialMode={sensorMode} ctx={ctx} onClose={() => setSensorId(null)} /> : null}
      {gatewayId ? <GatewayDetail id={gatewayId} ctx={ctx} onClose={() => setGatewayId(null)} /> : null}
    </>
  );
}

type Ctx = {
  plant: Plant; data: TechData; by: string; refresh: () => Promise<void>;
  setForm: (f: Form) => void; openMachine: (id: string) => void; openSensor: (id: string) => void; openGateway: (id: string) => void; replaceSensorNow: (id: string) => void;
};

function RecentEvents({ data, entityId }: { data: TechData; entityId?: string }) {
  const ev = data.events.filter((e) => !entityId || e.entity_id === entityId).slice(0, entityId ? 50 : 8);
  return (
    <div>
      <div className="label-caps mb-1">{entityId ? "History" : "Recent changes"}</div>
      {ev.length ? (
        <ol className="space-y-1.5 border-l border-line pl-3">
          {ev.map((e) => {
            const d = (e.detail ?? {}) as { old?: string; new?: string; from?: string; to?: string };
            return (
              <li key={e.id} className="text-xs">
                <span className="num text-mute">{fmtDate(e.event_date)}</span> · <span className="font-medium capitalize">{e.kind}</span>
                {e.issue_type ? ` · ${e.issue_type}` : ""}{e.remark ? ` — ${e.remark}` : ""}
                {d?.old && d?.new ? <span className="text-mute"> ({d.old} → {d.new})</span> : null}
                {d?.from && d?.to ? <span className="text-mute"> ({d.from} → {d.to})</span> : null}
                <span className="text-mute"> · {e.by_user || "—"}</span>
              </li>
            );
          })}
        </ol>
      ) : <p className="text-xs text-mute">No history yet.</p>}
    </div>
  );
}

function MachinesTab({ plant, data, by, refresh, setForm, openMachine, onExport }: Ctx & { onExport: (areaId?: string) => void }) {
  const [area, setArea] = useState("");
  const [showRemoved, setShowRemoved] = useState(false);
  const [del, setDel] = useState<{ kind: "area" | "machine"; id: string; name: string } | null>(null);
  const [reason, setReason] = useState("Added by mistake");
  const areas = data.areas.filter((a) => (!area || a.id === area) && (showRemoved || a.status !== "inactive"));
  const removedCount = data.areas.filter((a) => a.status === "inactive").length + data.machines.filter((m) => m.status === "inactive").length;
  const askDelete = (kind: "area" | "machine", id: string, name: string) => {
    const b = removeBlocker(data, kind, id);
    if (b) { toast.error(b); return; }
    setReason("Added by mistake"); setDel({ kind, id, name });
  };
  const doRemove = async (kind: "area" | "machine", id: string, name: string, restore: boolean) => {
    try { await removeRecord(kind, { id, plant_id: plant.id, name }, restore ? "" : reason, by, restore); await refresh(); toast.success(restore ? `${name} restored` : `${name} deleted — kept in history`); setDel(null); }
    catch (e) { toast.error((e as Error).message); }
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={area} onChange={(e) => setArea(e.target.value)} className="w-full sm:max-w-56"><option value="">All areas</option>{data.areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>
        <Button onClick={() => setForm({ kind: "area", row: { plant_id: plant.id } })}><Plus className="size-3.5" />Add Area</Button>
        <Button variant="ghost" onClick={() => onExport(area || undefined)}><Download className="size-3.5" />{area ? "Export filtered" : "Export CSV"}</Button>
        {removedCount ? <label className="ml-auto flex items-center gap-1.5 text-xs text-mute"><input type="checkbox" checked={showRemoved} onChange={(e) => setShowRemoved(e.target.checked)} />Show deleted ({removedCount})</label> : null}
      </div>
      {del ? (
        <div className="rounded-md bg-sev-high/5 p-3 ring-1 ring-sev-high/30">
          <div className="text-sm font-semibold">Delete {del.kind} "{del.name}"?</div>
          <p className="mt-0.5 text-xs text-mute">It disappears from lists, counts and ticket pickers. Past tickets and history stay, and you can restore it with "Show deleted".</p>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <Field label="Reason"><TextInput value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
            <Button variant="solid" onClick={() => doRemove(del.kind, del.id, del.name, false)}><Trash2 className="size-3.5" />Delete</Button>
            <Button variant="ghost" onClick={() => setDel(null)}>Cancel</Button>
          </div>
        </div>
      ) : null}
      {!data.areas.length ? <Empty>No areas yet. Add the first area, e.g. Boiler House.</Empty> : areas.map((a) => {
        const ms = data.machines.filter((m) => m.area_id === a.id && (showRemoved || m.status !== "inactive"));
        return (
          <div key={a.id} className="rounded-md ring-1 ring-line">
            <div className="flex flex-col gap-2 border-b border-line/70 bg-black/[0.02] px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
              <div><span className="font-semibold">{a.name}</span>{a.code ? <span className="text-xs text-mute"> · {a.code}</span> : null} <Pill s={a.status} map={{ active: "Active", inactive: "Inactive" }} /></div>
              <div className="flex flex-wrap gap-1">
                {a.status === "inactive" ? <Button variant="ghost" onClick={() => doRemove("area", a.id, a.name, true)}><RotateCcw className="size-3.5" />Restore</Button> : <>
                <Button variant="ghost" onClick={() => setForm({ kind: "area", row: a })}>Edit</Button>
                <Button variant="ghost" onClick={() => askDelete("area", a.id, a.name)}><Trash2 className="size-3.5 text-sev-high" /></Button></>}
                <Button onClick={() => setForm({ kind: "machine", row: { plant_id: plant.id, area_id: a.id } })}><Plus className="size-3.5" />Machine</Button>
              </div>
            </div>
            {ms.length ? ms.map((m) => {
              const pts = data.points.filter((p) => p.machine_id === m.id);
              const sens = pts.filter((p) => pointSensors(data, p.id).current).length;
              return (
                <div key={m.id} className="flex items-center border-t border-line/40 first:border-t-0 hover:bg-black/5">
                <button type="button" onClick={() => openMachine(m.id)} className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-2 text-left">
                  <span className="min-w-0"><span className="block truncate font-medium">{m.name}</span><span className="block truncate text-xs text-mute">{[m.tag, m.machine_type].filter(Boolean).join(" · ") || "—"}</span><span className="num mt-0.5 block text-xs text-mute sm:hidden">{pts.length} pts · {sens} sensors</span></span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-mute"><span className="num hidden sm:inline">{pts.length} pts · {sens} sensors</span><Pill s={m.status} map={MACHINE_STATUS} /><ChevronRight className="size-4" /></span>
                </button>
                {m.status === "inactive"
                  ? <button type="button" className="px-3 py-2 text-xs text-signal hover:underline" onClick={() => doRemove("machine", m.id, m.name, true)}>Restore</button>
                  : <button type="button" aria-label={`Delete machine ${m.name}`} title="Delete machine" className="px-3 py-2 text-mute hover:text-sev-high" onClick={() => askDelete("machine", m.id, m.name)}><Trash2 className="size-4" /></button>}
                </div>
              );
            }) : <p className="px-3 py-2 text-xs text-mute">No machines in this area.</p>}
          </div>
        );
      })}
    </div>
  );
}

function SensorsTab({ plant, data, setForm, openSensor }: Ctx) {
  const [st, setSt] = useState("active");
  const rows = data.sensors.filter((s) => st === "all" || (st === "active" ? isActiveSensor(s) : st === "issue" ? hasIssue(s) : !isActiveSensor(s)));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Select value={st} onChange={(e) => setSt(e.target.value)} className="max-w-48"><option value="active">Active</option><option value="issue">With issues</option><option value="history">Retired / history</option><option value="all">All</option></Select>
        <Button onClick={() => setForm({ kind: "sensor", row: { plant_id: plant.id } })}><Plus className="size-3.5" />Add Sensor</Button>
      </div>
      {rows.length ? rows.map((s) => {
        const p = sensorPath(data, s);
        return (
          <button key={s.id} type="button" onClick={() => openSensor(s.id)} className="flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left ring-1 ring-line hover:bg-black/5">
            <span className="min-w-0 flex-1"><span className="num font-medium">{s.serial_no}</span> <span className="text-xs text-mute">{s.sensor_type}</span>
              <span className="block truncate text-xs text-mute">{[p.area?.name, p.machine?.name, p.point?.name].filter(Boolean).join(" / ") || "Not mapped to a point"}</span></span>
            <Pill s={s.status} map={SENSOR_STATUS} />
          </button>
        );
      }) : <Empty>No sensors in this view.</Empty>}
    </div>
  );
}

function GatewaysTab({ plant, data, setForm, openGateway }: Ctx) {
  return (
    <div className="space-y-3">
      <Button onClick={() => setForm({ kind: "gateway", row: { plant_id: plant.id } })}><Plus className="size-3.5" />Add Gateway</Button>
      {data.gateways.length ? data.gateways.map((g) => (
        <button key={g.id} type="button" onClick={() => openGateway(g.id)} className="flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left ring-1 ring-line hover:bg-black/5">
          <span className="min-w-0"><span className="font-medium">{g.name}</span> <span className="num text-xs text-mute">{g.serial_no}</span>
            <span className="block text-xs text-mute">{gatewaySensorCount(data, g.id)} connected sensors{g.location ? ` · ${g.location}` : ""}</span></span>
          <Pill s={g.status} map={GATEWAY_STATUS} />
        </button>
      )) : <Empty>No gateways yet.</Empty>}
    </div>
  );
}

function HistoryList({ entries, showMachine }: { entries: ReturnType<typeof faultHistory>; showMachine?: boolean }) {
  if (!entries.length) return <p className="text-xs text-mute">No reviewed ticket analysis yet.</p>;
  return (
    <ol className="space-y-2">
      {entries.map((e, i) => (
        <li key={e.ticketId + i} className="rounded-md px-3 py-2 text-xs ring-1 ring-line">
          <div className="flex flex-wrap items-center gap-2">
            <span className="num font-medium">{fmtDate(e.date)}</span>
            {showMachine ? <span className="font-semibold">{e.machine}</span> : null}
            {e.area ? <span className="text-mute">{e.area}</span> : null}
            <span className="rounded-full bg-signal/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-signal">{showCondition(e.a.condition)}</span>
            <span className="num ml-auto text-mute">Ticket {e.ticketNo}</span>
          </div>
          <div className="mt-1 font-medium">{showFault(e.a.fault)}</div>
          <div className="mt-1 grid gap-1 sm:grid-cols-2">
            <div><div className="label-caps">Observation</div><div className="text-mute">{showText(e.a.observation)}</div></div>
            <div><div className="label-caps">Recommendation</div><div className="text-mute">{showText(e.a.recommendation)}</div></div>
          </div>
        </li>
      ))}
    </ol>
  );
}

function HistoryTab({ entries, data, nameOf }: { entries: ReturnType<typeof faultHistory>; data: TechData; nameOf: (id: string) => string }) {
  const [view, setView] = useState<"timeline" | "machine">("timeline");
  const [q, setQ] = useState("");
  const [area, setArea] = useState("");
  const [machine, setMachine] = useState("");
  const [cond, setCond] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [oldest, setOldest] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  void nameOf;
  const areas = [...new Set(entries.map((e) => e.area).filter(Boolean))].sort();
  const machines = [...new Set(entries.filter((e) => !area || e.area === area).map((e) => e.machine))].sort();
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = entries.filter((e) => {
      if (area && e.area !== area) return false;
      if (machine && e.machine !== machine) return false;
      if (cond && e.a.condition !== cond) return false;
      if (from && e.date < from) return false;
      if (to && e.date > to) return false;
      if (!s) return true;
      const m = data.machines.find((x) => x.name.trim().toLowerCase() === e.machine.trim().toLowerCase());
      const serials = [...(e.a.sensors ?? []), ...(m ? data.sensors.filter((sn) => data.points.some((p) => p.id === sn.point_id && p.machine_id === m.id)).map((sn) => sn.serial_no) : [])];
      return [e.machine, m?.tag ?? "", e.a.fault, e.ticketNo, e.a.observation, e.a.recommendation, ...serials].some((v) => v.toLowerCase().includes(s));
    });
    return oldest ? [...list].reverse() : list;
  }, [entries, q, area, machine, cond, from, to, oldest, data]);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-md ring-1 ring-line">
          {(["timeline", "machine"] as const).map((v) => (
            <button key={v} type="button" onClick={() => setView(v)} className={`px-3 py-1 text-xs ${view === v ? "bg-signal text-primary-foreground" : "text-mute"}`}>{v === "timeline" ? "Timeline view" : "By machine"}</button>
          ))}
        </div>
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-mute" />
          <TextInput className="h-8 pl-7 text-xs" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Machine, tag, fault, ticket, keyword or sensor serial" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
        <Select value={area} onChange={(e) => { setArea(e.target.value); setMachine(""); }}><option value="">All areas</option>{areas.map((a) => <option key={a}>{a}</option>)}</Select>
        <Select value={machine} onChange={(e) => setMachine(e.target.value)}><option value="">All machines</option>{machines.map((m) => <option key={m}>{m}</option>)}</Select>
        <Select value={cond} onChange={(e) => setCond(e.target.value)}><option value="">All conditions</option>{allConditions.map((c) => <option key={c} value={c}>{conditionLabel[c]}</option>)}</Select>
        <TextInput type="date" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <TextInput type="date" aria-label="To date" value={to} onChange={(e) => setTo(e.target.value)} />
        <Select value={oldest ? "old" : "new"} onChange={(e) => setOldest(e.target.value === "old")}><option value="new">Newest first</option><option value="old">Oldest first</option></Select>
      </div>
      {view === "timeline" ? <HistoryList entries={shown} showMachine /> : (
        groupByMachine(shown).length ? (
          <div className="grid gap-2">
            {groupByMachine(shown).map((g) => (
              <div key={g.key} className="rounded-md ring-1 ring-line">
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                  <span><span className="font-semibold">{g.machine}</span> <span className="text-mute">{g.area}</span>
                    <span className="block text-mute">{g.entries.length} analys{g.entries.length === 1 ? "is" : "es"} · Last: {showCondition(g.entries[0]!.a.condition)}</span></span>
                  <Button variant="ghost" onClick={() => setOpenGroup(openGroup === g.key ? null : g.key)}>{openGroup === g.key ? "Hide history" : "Open history"}</Button>
                </div>
                {openGroup === g.key ? <div className="border-t border-line p-2"><HistoryList entries={g.entries} /></div> : null}
              </div>
            ))}
          </div>
        ) : <p className="text-xs text-mute">No reviewed ticket analysis yet.</p>
      )}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader><SheetTitle>{title}</SheetTitle></SheetHeader>
        <div className="mt-4 text-sm">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
const Info = ({ l, v }: { l: string; v: ReactNode }) => <div><div className="label-caps">{l}</div><div>{v || "—"}</div></div>;

function MachineDetail({ id, ctx, onClose }: { id: string; ctx: Ctx; onClose: () => void }) {
  const app = useData();
  const { data, plant, setForm, openSensor } = ctx;
  const m = data.machines.find((x) => x.id === id);
  if (!m) return null;
  const area = data.areas.find((a) => a.id === m.area_id);
  const pts = data.points.filter((p) => p.machine_id === m.id);
  const hist = faultHistory(app.tickets, plant.id, m.name);
  return (
    <Modal title={m.name} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Info l="Area" v={area?.name} /><Info l="Tag" v={m.tag} /><Info l="Type" v={m.machine_type} />
        <Info l="Status" v={<Pill s={m.status} map={MACHINE_STATUS} />} />
      </div>
      <div className="mt-3 flex gap-2"><Button variant="ghost" onClick={() => setForm({ kind: "machine", row: m })}>Edit machine</Button><Button onClick={() => setForm({ kind: "point", row: { plant_id: plant.id, machine_id: m.id } })}><Plus className="size-3.5" />Measurement point</Button></div>
      <div className="label-caps mb-1 mt-4">Measurement points</div>
      {pts.length ? pts.map((p) => {
        const s = pointSensors(data, p.id);
        const ph = hist.filter((h) => h.a.note.toLowerCase().includes(p.name.toLowerCase()) || h.a.observation.toLowerCase().includes(p.name.toLowerCase()));
        return (
          <div key={p.id} className="mb-2 rounded-md px-3 py-2 ring-1 ring-line">
            <div className="flex items-center justify-between gap-2"><span className="font-medium">{p.name}</span><Button variant="ghost" onClick={() => setForm({ kind: "point", row: p })}>Edit</Button></div>
            <div className="text-xs">
              {s.current ? <>Current sensor: <button type="button" className="num text-signal hover:underline" onClick={() => openSensor(s.current!.id)}>{s.current.serial_no}</button> · installed {fmtDate(s.current.install_date ?? undefined)} <Pill s={s.current.status} map={SENSOR_STATUS} /></>
                : <span className="text-mute">No sensor installed · <button type="button" className="text-signal hover:underline" onClick={() => setForm({ kind: "sensor", row: { plant_id: plant.id, point_id: p.id } })}>Add sensor</button></span>}
            </div>
            {s.previous.length ? <div className="text-xs text-mute">Previous: {s.previous.map((x) => `${x.serial_no} (${label(SENSOR_STATUS, x.status)}${x.removed_date ? ` ${fmtDate(x.removed_date)}` : ""})`).join(", ")}</div> : null}
            {ph.length ? <div className="text-xs text-mute">Analysis: {ph.map((h) => `${h.a.fault || h.a.condition} ${fmtDate(h.date)}`).join(" · ")}</div> : null}
          </div>
        );
      }) : <p className="text-xs text-mute">No measurement points yet (e.g. Motor DE, Pump NDE).</p>}
      <div className="label-caps mb-1 mt-4">Analysis & fault history</div>
      <HistoryList entries={hist} />
    </Modal>
  );
}

function IssueBox({ entity, issues, onDone }: { entity: "sensor" | "gateway"; issues: string[]; onDone: (issue: string, remark: string) => Promise<void> }) {
  const [issue, setIssue] = useState(issues[0]!);
  const [remark, setRemark] = useState("");
  return (
    <div className="mt-3 space-y-2 rounded-md p-3 ring-1 ring-line">
      <Field label="Issue type"><Select value={issue} onChange={(e) => setIssue(e.target.value)}>{issues.map((i) => <option key={i}>{i}</option>)}</Select></Field>
      <Field label="Troubleshooting remark"><TextArea rows={2} value={remark} onChange={(e) => setRemark(e.target.value)} /></Field>
      <Button variant="solid" onClick={() => onDone(issue, remark)}>Report {entity} issue</Button>
    </div>
  );
}

function SensorDetail({ id, ctx, onClose, initialMode = "" }: { id: string; ctx: Ctx; onClose: () => void; initialMode?: "" | "replace" }) {
  const { data, by, refresh, setForm } = ctx;
  const s = data.sensors.find((x) => x.id === id);
  const [mode, setMode] = useState<"" | "issue" | "resolve" | "replace" | "move">(initialMode);
  const [r, setR] = useState({ removalDate: TODAY, reason: "Sensor Faulty", newSerial: "", newType: "", installDate: TODAY, comments: "", toPoint: "", remark: "" });
  if (!s) return null;
  const p = sensorPath(data, s);
  const gw = data.gateways.find((g) => g.id === s.gateway_id);
  const run = async (f: () => Promise<unknown>, ok: string) => {
    try { await f(); await refresh(); toast.success(ok); setMode(""); } catch (e) { toast.error((e as Error).message); }
  };
  const active = isActiveSensor(s);
  return (
    <Modal title={`Sensor ${s.serial_no}`} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Info l="Type" v={`${s.sensor_type}${s.model ? ` · ${s.model}` : ""}`} /><Info l="Status" v={<Pill s={s.status} map={SENSOR_STATUS} />} /><Info l="Installed" v={fmtDate(s.install_date ?? undefined)} />
        <Info l="Area" v={p.area?.name} /><Info l="Machine" v={p.machine?.name} /><Info l="Measurement point" v={p.point?.name} />
        <Info l="Gateway" v={gw?.name} /><Info l="Battery" v={s.battery} /><Info l="Firmware" v={s.firmware} />
      </div>
      {active ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => setMode("issue")}>Report Issue</Button>
          {hasIssue(s) ? <Button onClick={() => setMode("resolve")}>Resolved</Button> : null}
          <Button onClick={() => setMode("replace")}>Replace Sensor</Button>
          <Button onClick={() => setMode("move")}>Move Sensor</Button>
          <Button variant="ghost" onClick={() => setForm({ kind: "sensor", row: s })}>Edit details</Button>
        </div>
      ) : <p className="mt-3 text-xs text-mute">This sensor is retired; its history is kept below.</p>}
      <DeleteDevice kind="sensor" rec={s} by={by} data={data} active={active} canRestore={s.status === "inactive"} run={run} />
      {mode === "issue" ? <IssueBox entity="sensor" issues={SENSOR_ISSUES} onDone={(i, rm) => run(() => reportIssue("sensor", s, i, rm, by), "Issue recorded — status Under Troubleshooting")} /> : null}
      {mode === "resolve" ? (
        <div className="mt-3 space-y-2 rounded-md p-3 ring-1 ring-line">
          <Field label="Resolution"><TextArea rows={2} value={r.remark} onChange={(e) => setR({ ...r, remark: e.target.value })} /></Field>
          <Button variant="solid" onClick={() => run(() => resolveIssue("sensor", s, r.remark, by), "Marked resolved")}>Save resolution</Button>
        </div>
      ) : null}
      {mode === "replace" ? (
        <div className="mt-3 grid gap-2 rounded-md p-3 ring-1 ring-line sm:grid-cols-2">
          <Field label="Old sensor"><TextInput value={s.serial_no} disabled /></Field>
          <Field label="Removal date"><TextInput type="date" value={r.removalDate} onChange={(e) => setR({ ...r, removalDate: e.target.value })} /></Field>
          <Field label="Replacement reason"><Select value={r.reason} onChange={(e) => setR({ ...r, reason: e.target.value })}>{REPLACE_REASONS.map((x) => <option key={x}>{x}</option>)}</Select></Field>
          <Field label="New sensor serial *"><TextInput value={r.newSerial} onChange={(e) => setR({ ...r, newSerial: e.target.value })} /></Field>
          <Field label="New sensor type"><Select value={r.newType || s.sensor_type} onChange={(e) => setR({ ...r, newType: e.target.value })}>{SENSOR_TYPES.map((x) => <option key={x}>{x}</option>)}</Select></Field>
          <Field label="New installation date"><TextInput type="date" value={r.installDate} onChange={(e) => setR({ ...r, installDate: e.target.value })} /></Field>
          <div className="sm:col-span-2"><Field label="Comments"><TextArea rows={2} value={r.comments} onChange={(e) => setR({ ...r, comments: e.target.value })} /></Field></div>
          <div><Button variant="solid" onClick={() => r.newSerial.trim() ? run(() => replaceSensor(s, r, by), "Sensor replaced — old record kept in history") : toast.error("Enter the new serial number")}>Save replacement</Button></div>
        </div>
      ) : null}
      {mode === "move" ? (
        <div className="mt-3 space-y-2 rounded-md p-3 ring-1 ring-line">
          <Field label="New measurement point"><PointSelect data={data} value={r.toPoint} onChange={(v) => setR({ ...r, toPoint: v })} /></Field>
          <Field label="Movement date"><TextInput type="date" value={r.removalDate} onChange={(e) => setR({ ...r, removalDate: e.target.value })} /></Field>
          <Field label="Reason"><TextInput value={r.remark} onChange={(e) => setR({ ...r, remark: e.target.value })} /></Field>
          <Button variant="solid" onClick={() => r.toPoint ? run(() => moveSensor(s, r.toPoint, r.removalDate, r.remark, by, data), "Sensor moved — old location kept in history") : toast.error("Pick the new point")}>Save move</Button>
        </div>
      ) : null}
      <SerialHistory data={data} pointId={s.point_id} currentId={s.id} openSensor={ctx.openSensor} />
      <div className="mt-4"><RecentEvents data={data} entityId={s.id} /></div>
    </Modal>
  );
}

function GatewayDetail({ id, ctx, onClose }: { id: string; ctx: Ctx; onClose: () => void }) {
  const { data, by, refresh, setForm, openSensor } = ctx;
  const g = data.gateways.find((x) => x.id === id);
  const [mode, setMode] = useState<"" | "issue" | "resolve">("");
  const [remark, setRemark] = useState("");
  if (!g) return null;
  const run = async (f: () => Promise<unknown>, ok: string) => {
    try { await f(); await refresh(); toast.success(ok); setMode(""); } catch (e) { toast.error((e as Error).message); }
  };
  const sensors = data.sensors.filter((s) => s.gateway_id === g.id && isActiveSensor(s));
  return (
    <Modal title={`Gateway ${g.name}`} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Info l="Serial" v={g.serial_no} /><Info l="Status" v={<Pill s={g.status} map={GATEWAY_STATUS} />} /><Info l="Installed" v={fmtDate(g.install_date ?? undefined)} />
        <Info l="Model" v={g.model} /><Info l="Location" v={g.location} /><Info l="Connectivity" v={[g.connectivity, g.network_type].filter(Boolean).join(" · ")} />
        <Info l="IP address" v={g.ip_address} /><Info l="Firmware" v={g.firmware} /><Info l="Connected sensors" v={sensors.length} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={() => setMode("issue")}>Report Issue</Button>
        {["troubleshooting", "offline", "faulty"].includes(g.status) ? <Button onClick={() => setMode("resolve")}>Resolved</Button> : null}
        <Button variant="ghost" onClick={() => setForm({ kind: "gateway", row: g })}>Edit / replace</Button>
      </div>
      <DeleteDevice kind="gateway" rec={g} by={by} data={data} active={!["replaced", "inactive"].includes(g.status)} canRestore={g.status === "inactive"} run={run} />
      {mode === "issue" ? <IssueBox entity="gateway" issues={GATEWAY_ISSUES} onDone={(i, rm) => run(() => reportIssue("gateway", g, i, rm, by), "Issue recorded")} /> : null}
      {mode === "resolve" ? (
        <div className="mt-3 space-y-2 rounded-md p-3 ring-1 ring-line">
          <Field label="Resolution"><TextArea rows={2} value={remark} onChange={(e) => setRemark(e.target.value)} /></Field>
          <Button variant="solid" onClick={() => run(() => resolveIssue("gateway", g, remark, by), "Marked online")}>Save resolution</Button>
        </div>
      ) : null}
      <div className="label-caps mb-1 mt-4">Connected sensors</div>
      {sensors.length ? <div className="flex flex-wrap gap-1">{sensors.map((s) => <button key={s.id} type="button" onClick={() => openSensor(s.id)} className="num rounded px-1.5 py-0.5 text-xs ring-1 ring-line hover:bg-black/5">{s.serial_no}</button>)}</div> : <p className="text-xs text-mute">None linked.</p>}
      <div className="mt-4"><RecentEvents data={data} entityId={g.id} /></div>
    </Modal>
  );
}

function DeleteDevice({ kind, rec, by, data, active, canRestore, run }: { kind: "sensor" | "gateway"; rec: { id: string; plant_id: string; serial_no: string }; by: string; data: TechData; active: boolean; canRestore: boolean; run: (f: () => Promise<unknown>, ok: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("Added by mistake");
  if (!active) return canRestore ? <div className="mt-2"><Button variant="ghost" onClick={() => run(() => removeDevice(kind, rec, "", by, true), `${rec.serial_no} restored`)}><RotateCcw className="size-3.5" />Restore</Button></div> : null;
  if (!open) return (
    <div className="mt-3 border-t border-line pt-3">
      <button type="button" onClick={() => { const b = deviceBlocker(data, kind, rec.id); if (b) { toast.error(b); return; } setOpen(true); }}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold text-sev-high ring-1 ring-sev-high/50 hover:bg-sev-high/10 sm:w-auto">
        <Trash2 className="size-4" />Delete {kind}
      </button>
    </div>
  );
  return (
    <div className="mt-3 space-y-2 rounded-md bg-sev-high/5 p-3 ring-1 ring-sev-high/30">
      <div className="text-sm font-semibold">Delete {kind} {rec.serial_no}?</div>
      <p className="text-xs text-mute">It is hidden from counts and its serial number becomes free, but its history is kept and it can be restored.</p>
      <Field label="Reason"><Select value={reason} onChange={(e) => setReason(e.target.value)}>{["Added by mistake", "Duplicate entry", "Wrong serial number", "Returned to Forbes Marshall", "Other"].map((x) => <option key={x}>{x}</option>)}</Select></Field>
      <div className="flex gap-2">
        <Button variant="solid" onClick={() => run(() => removeDevice(kind, rec, reason, by), `${rec.serial_no} deleted — kept in history`)}><Trash2 className="size-3.5" />Delete</Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </div>
  );
}

function PointSelect({ data, value, onChange }: { data: TechData; value: string; onChange: (v: string) => void }) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">— Not mapped —</option>
      {data.machines.map((m) => (
        <optgroup key={m.id} label={`${data.areas.find((a) => a.id === m.area_id)?.name ?? ""} / ${m.name}`}>
          {data.points.filter((p) => p.machine_id === m.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </optgroup>
      ))}
    </Select>
  );
}

function RecordForm({ form, ctx, onClose }: { form: Form; ctx: Ctx; onClose: () => void }) {
  const { data, by, refresh } = ctx;
  const [row, setRow] = useState<Record<string, unknown>>({ ...form.row });
  const [custom, setCustom] = useState(form.kind === "point" && !!form.row.name && !STANDARD_POINTS.includes(form.row.name));
  const v = (k: string) => (row[k] as string | null | undefined) ?? "";
  const set = (k: string, val: string | null) => setRow((r) => ({ ...r, [k]: val }));
  const txt = (k: string, l: string, type = "text") => <Field label={l}><TextInput type={type} value={v(k)} onChange={(e) => set(k, type === "date" ? e.target.value || null : e.target.value)} /></Field>;
  const sel = (k: string, l: string, opts: [string, string][], blank?: string) => (
    <Field label={l}><Select value={v(k)} onChange={(e) => set(k, e.target.value || (blank !== undefined ? null : ""))}>{blank !== undefined ? <option value="">{blank}</option> : null}{opts.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</Select></Field>
  );
  const isEdit = !!form.row.id;
  const titles = { area: "Area", machine: "Machine", point: "Measurement Point", sensor: "Sensor", gateway: "Gateway" };
  const table = { area: "plant_areas", machine: "plant_machines", point: "measurement_points", sensor: "plant_sensors", gateway: "plant_gateways" } as const;
  const required: Record<Form["kind"], [string, string][]> = { area: [["name", "Area name"]], machine: [["name", "Machine name"], ["area_id", "Area"]], point: [["name", "Point name"]], sensor: [["serial_no", "Serial number"], ["sensor_type", "Sensor type"]], gateway: [["name", "Gateway name"], ["serial_no", "Serial number"]] };
  const save = async () => {
    const missing = required[form.kind].find(([k]) => !v(k).trim());
    if (missing) { toast.error(`${missing[1]} is required`); return; }
    const clean: Record<string, unknown> = Object.fromEntries(Object.entries(row).filter(([k]) => !["created_at", "updated_at"].includes(k)));
    if ((form.kind === "sensor" || form.kind === "gateway") && !isEdit) {
      clean["serial_no"] = normSerial(v("serial_no"));
      const dup = await findSerialOwner(form.kind, v("serial_no"), form.row.id as string | undefined);
      if (dup) { toast.error(dup); return; }
    }
    const lbl = `${titles[form.kind].toLowerCase()} ${v("name") || v("serial_no")}`;
    try { await saveRecord(table[form.kind], clean as never, by, lbl); await refresh(); toast.success(`${titles[form.kind]} saved`); onClose(); }
    catch (e) { toast.error((e as Error).message); }
  };
  const areaOpts = data.areas.map((a) => [a.id, a.name] as [string, string]);
  return (
    <Modal title={`${isEdit ? "Edit" : "Add"} ${titles[form.kind]}`} onClose={onClose}>
      <div className="grid gap-3 sm:grid-cols-2">
        {form.kind === "area" ? <>{txt("name", "Area name *")}{txt("code", "Area code")}{sel("status", "Status", [["active", "Active"], ["inactive", "Inactive"]])}<div className="sm:col-span-2"><Field label="Description"><TextArea rows={2} value={v("description")} onChange={(e) => set("description", e.target.value)} /></Field></div></> : null}
        {form.kind === "machine" ? <>
          {txt("name", "Machine name *")}{sel("area_id", "Area *", areaOpts)}{txt("tag", "Machine tag / equipment ID")}
          {sel("machine_type", "Machine type", MACHINE_TYPES.map((x) => [x, x]), "—")}{sel("status", "Status", Object.entries(MACHINE_STATUS))}
          <div className="sm:col-span-2"><Field label="Notes"><TextArea rows={2} value={v("notes")} onChange={(e) => set("notes", e.target.value)} /></Field></div>
        </> : null}
        {form.kind === "point" ? <>
          <Field label="Measurement point *">
            {custom ? <TextInput value={v("name")} onChange={(e) => set("name", e.target.value)} placeholder="Custom name" />
              : <Select value={v("name")} onChange={(e) => { if (e.target.value === "__other") { setCustom(true); set("name", ""); } else set("name", e.target.value); }}><option value="">Choose…</option>{STANDARD_POINTS.map((x) => <option key={x}>{x}</option>)}<option value="__other">Other (type name)</option></Select>}
          </Field>
          
          {sel("status", "Status", [["active", "Active"], ["inactive", "Inactive"]])}
          <div className="sm:col-span-2"><Field label="Notes"><TextArea rows={2} value={v("notes")} onChange={(e) => set("notes", e.target.value)} /></Field></div>
        </> : null}
        {form.kind === "sensor" ? <>
          {isEdit ? <Field label="Serial number"><TextInput value={v("serial_no")} disabled /></Field> : txt("serial_no", "Sensor serial number *")}
          {sel("sensor_type", "Sensor type *", SENSOR_TYPES.map((x) => [x, x]), "Choose…")}{txt("model", "Sensor model")}
          {isEdit ? <Field label="Measurement point" hint="Use Move Sensor to change location — keeps history."><TextInput value={sensorPath(data, { point_id: v("point_id") || null }).point?.name ?? "Not mapped"} disabled /></Field>
            : <Field label="Measurement point"><PointSelect data={data} value={v("point_id")} onChange={(x) => set("point_id", x || null)} /></Field>}
          {sel("gateway_id", "Gateway", data.gateways.map((g) => [g.id, `${g.name} (${g.serial_no})`]), "— None —")}
          {txt("install_date", "Installation date", "date")}{txt("commission_date", "Commissioning date", "date")}
          {txt("firmware", "Firmware version")}{txt("battery", "Battery status")}{txt("comm_status", "Communication status")}
          {isEdit ? null : sel("status", "Current status", [["installed", "Installed"], ["available", "Available"]])}
          <div className="sm:col-span-2"><Field label="Notes"><TextArea rows={2} value={v("notes")} onChange={(e) => set("notes", e.target.value)} /></Field></div>
        </> : null}
        {form.kind === "gateway" ? <>
          {txt("name", "Gateway name *")}{txt("serial_no", "Gateway serial number *")}{txt("model", "Type / model")}
          {sel("area_id", "Area", areaOpts, "— None —")}{txt("location", "Installation location")}{txt("install_date", "Installation date", "date")}
          {txt("ip_address", "IP address")}{txt("connectivity", "SIM / connectivity")}{txt("network_type", "Network type")}{txt("firmware", "Firmware version")}
          {sel("status", "Status", Object.entries(GATEWAY_STATUS))}
          <div className="sm:col-span-2"><Field label="Notes"><TextArea rows={2} value={v("notes")} onChange={(e) => set("notes", e.target.value)} /></Field></div>
        </> : null}
      </div>
      <div className="mt-4 flex gap-2"><Button variant="solid" onClick={save}>Save</Button><Button variant="ghost" onClick={onClose}>Cancel</Button></div>
      <p className="mt-2 text-xs text-mute">Records are never deleted — set the status to Inactive instead, so ticket and report history stays intact.</p>
    </Modal>
  );
}

function SerialHistory({ data, pointId, currentId, openSensor }: { data: TechData; pointId: string | null; currentId: string; openSensor: (id: string) => void }) {
  const rows = pointSerialHistory(data, pointId);
  if (rows.length < 2) return null;
  return (
    <div className="mt-4">
      <div className="label-caps mb-1">Sensor serial history at this point</div>
      <div className="overflow-x-auto rounded-md ring-1 ring-line">
        <table className="w-full text-xs">
          <thead className="bg-black/5 text-left text-mute"><tr><th className="px-2 py-1.5">#</th><th className="px-2 py-1.5">Serial</th><th className="px-2 py-1.5">Installed</th><th className="px-2 py-1.5">Removed</th><th className="px-2 py-1.5">Status</th><th className="px-2 py-1.5">Reason</th><th className="px-2 py-1.5">Replaced by</th></tr></thead>
          <tbody>
            {rows.map((h, i) => (
              <tr key={h.sensor.id} className={`border-t border-line/70 ${h.sensor.id === currentId ? "bg-signal/5" : ""}`}>
                <td className="px-2 py-1.5 num">{i + 1}</td>
                <td className="px-2 py-1.5"><button type="button" className="num text-signal hover:underline" onClick={() => openSensor(h.sensor.id)}>{h.sensor.serial_no}</button></td>
                <td className="px-2 py-1.5 num">{fmtDate(h.sensor.install_date ?? undefined)}</td>
                <td className="px-2 py-1.5 num">{h.sensor.removed_date ? fmtDate(h.sensor.removed_date) : "—"}</td>
                <td className="px-2 py-1.5"><Pill s={h.sensor.status} map={SENSOR_STATUS} /></td>
                <td className="px-2 py-1.5">{h.reason || "—"}{h.comment ? <span className="text-mute"> · {h.comment}</span> : null}</td>
                <td className="px-2 py-1.5 num">{h.replacedBy || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MonitorTab({ plant, data, setForm, openMachine, openSensor, openGateway, replaceSensorNow }: Ctx) {
  const [area, setArea] = useState("");
  const [only, setOnly] = useState<"" | "issue" | "empty">("");
  const machines = data.machines.filter((m) => m.status !== "inactive" && (!area || m.area_id === area));
  const rows = machines.flatMap((m) => {
    const pts = data.points.filter((p) => p.machine_id === m.id && p.status !== "inactive");
    return pts.length ? pts.map((p) => ({ m, p, s: pointSensors(data, p.id).current ?? null })) : [{ m, p: null as Point | null, s: null as Sensor | null }];
  }).filter((r) => !only || (only === "issue" ? !!r.s && hasIssue(r.s) : !r.s));
  const gwOf = (s: Sensor | null) => (s ? data.gateways.find((g) => g.id === s.gateway_id) : undefined);
  const GwBtn = ({ s }: { s: Sensor | null }) => {
    const g = gwOf(s);
    return g ? <button type="button" onClick={() => openGateway(g.id)} className="text-left text-signal hover:underline"><span className="font-medium">{g.name}</span> <Pill s={g.status} map={GATEWAY_STATUS} /></button> : <span className="text-mute">—</span>;
  };
  const Act = ({ r }: { r: (typeof rows)[number] }) => r.s
    ? <Button onClick={() => replaceSensorNow(r.s!.id)}><RotateCcw className="size-3.5" />Replace</Button>
    : r.p ? <Button onClick={() => setForm({ kind: "sensor", row: { plant_id: plant.id, point_id: r.p!.id } })}><Plus className="size-3.5" />Sensor</Button>
    : <Button onClick={() => setForm({ kind: "point", row: { plant_id: plant.id, machine_id: r.m.id } })}><Plus className="size-3.5" />Point</Button>;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Select value={area} onChange={(e) => setArea(e.target.value)} className="sm:max-w-56"><option value="">All areas</option>{data.areas.filter((a) => a.status !== "inactive").map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>
        <Select value={only} onChange={(e) => setOnly(e.target.value as typeof only)} className="sm:max-w-48"><option value="">All points</option><option value="issue">Sensors with issues</option><option value="empty">No sensor fitted</option></Select>
      </div>
      {!rows.length ? <Empty>No machines yet. Add areas and machines from Areas & Machines.</Empty> : <>
        <div className="hidden overflow-x-auto rounded-md ring-1 ring-line md:block">
          <table className="w-full text-sm">
            <thead className="bg-black/5 text-left text-xs text-mute"><tr><th className="px-3 py-2">Machine (tag)</th><th className="px-3 py-2">Measurement point</th><th className="px-3 py-2">Active sensor</th><th className="px-3 py-2">Gateway</th><th className="px-3 py-2">Status</th><th className="px-3 py-2 text-right">Actions</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.m.id + (r.p?.id ?? "")} className="border-t border-line/70">
                  <td className="px-3 py-2"><button type="button" onClick={() => openMachine(r.m.id)} className="text-left hover:underline"><span className="font-medium">{r.m.name}</span>{r.m.tag ? <span className="text-xs text-mute"> ({r.m.tag})</span> : null}</button></td>
                  <td className="px-3 py-2">{r.p?.name ?? <span className="text-mute">No points</span>}</td>
                  <td className="px-3 py-2">{r.s ? <button type="button" onClick={() => openSensor(r.s!.id)} className="num text-signal hover:underline">{r.s.serial_no}</button> : <span className="text-mute">—</span>}{r.s ? <span className="text-xs text-mute"> {r.s.sensor_type}</span> : null}</td>
                  <td className="px-3 py-2"><GwBtn s={r.s} /></td>
                  <td className="px-3 py-2">{r.s ? <Pill s={r.s.status} map={SENSOR_STATUS} /> : <span className="text-xs text-mute">Not fitted</span>}</td>
                  <td className="px-3 py-2 text-right"><Act r={r} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="space-y-2 md:hidden">
          {rows.map((r) => (
            <div key={r.m.id + (r.p?.id ?? "")} className="rounded-md p-3 ring-1 ring-line">
              <button type="button" onClick={() => openMachine(r.m.id)} className="block text-left font-medium">{r.m.name}{r.m.tag ? <span className="text-xs font-normal text-mute"> ({r.m.tag})</span> : null}</button>
              <div className="mt-1 grid grid-cols-2 gap-x-2 gap-y-1 text-xs">
                <span className="text-mute">Point</span><span>{r.p?.name ?? "—"}</span>
                <span className="text-mute">Sensor</span><span>{r.s ? <button type="button" onClick={() => openSensor(r.s!.id)} className="num text-signal">{r.s.serial_no}</button> : "—"} {r.s ? <Pill s={r.s.status} map={SENSOR_STATUS} /> : null}</span>
                <span className="text-mute">Gateway</span><span><GwBtn s={r.s} /></span>
              </div>
              <div className="mt-2 [&>button]:w-full [&>button]:justify-center"><Act r={r} /></div>
            </div>
          ))}
        </div>
      </>}
      <p className="text-xs text-mute">Tap a gateway to open its details on the side. Replace keeps the old sensor in the point's history.</p>
    </div>
  );
}
