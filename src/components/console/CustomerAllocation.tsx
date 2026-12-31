import { useState } from "react";
import { getRouteApi, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Building2,
  Users,
  ShieldCheck,
  AlertTriangle,
  Search,
  ArrowLeftRight,
  Cpu,
  History,
} from "lucide-react";
import { toast } from "sonner";
import { useDomain } from "@/lib/domain";
import { useData, todayIso, fmtDate } from "@/lib/store";
import { useCustomerSupport } from "@/lib/customer-support";
import { useAllocationData } from "@/lib/customer-allocation-data";
import {
  allocationRows,
  filterAllocations,
  allocationTotals,
  allocationStatuses,
  type AllocationRow,
  type AllocationFilter,
} from "@/lib/customer-allocation";
import { exportCustomerRows } from "@/lib/customer-support-export";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { PlantTechnical } from "./PlantTechnical";
import { Allocation } from "./CustomerSupport";
import { Button, Empty, Panel, Select, TextInput } from "./ui";

const route = getRouteApi("/_authenticated/engineers");
export function CustomerAllocation() {
  const { user } = getRouteApi("/_authenticated").useRouteContext();
  const manager = useDomain() === "manager",
    app = useData(),
    s = useCustomerSupport(user.id, manager),
    data = useAllocationData(user.id, manager),
    qc = useQueryClient();
  const search = route.useSearch(),
    navigate = route.useNavigate();
  const [selected, setSelected] = useState<string[]>([]),
    [editing, setEditing] = useState<string[] | null>(null),
    [detail, setDetail] = useState(""),
    [technical, setTechnical] = useState(""),
    [exporting, setExporting] = useState(false);
  const names = new Map(s.directory.map((e) => [e.id, e.name]));
  const name = (id: string | null) =>
    id ? (names.get(id) ?? "Former / unavailable engineer") : "Unassigned";
  const rows = allocationRows(
    s.plants,
    data.data?.equipment ?? [],
    data.data?.comms ?? [],
    s.requests,
    s.directory,
    todayIso(),
  );
  const filter: AllocationFilter = {
    ...(search.q ? { q: search.q } : {}),
    ...(search.owner ? { owner: search.owner } : {}),
    ...(search.customer ? { customer: search.customer } : {}),
    ...(search.plant ? { plant: search.plant } : {}),
    ...(search.allocation ? { allocation: search.allocation } : {}),
  };
  const shown = filterAllocations(rows, filter, names),
    totals = allocationTotals(rows),
    assigned = rows.filter((r) => r.p.execution_spoc_id),
    unassigned = rows.filter((r) => !r.p.execution_spoc_id),
    current = rows.find((r) => r.p.id === detail);
  const selectedVisible = selected.filter((id) => shown.some((r) => r.p.id === id));
  const setFilter = (patch: Partial<AllocationFilter>) => {
    setSelected([]);
    void navigate({ search: (prev) => ({ ...prev, tab: "allocation", ...patch }) });
  };
  const reset = () => {
    setSelected([]);
    void navigate({
      search: (prev) => ({
        ...prev,
        tab: "allocation",
        q: undefined,
        owner: undefined,
        customer: undefined,
        plant: undefined,
        allocation: undefined,
      }),
    });
  };
  const refresh = async () => {
    await Promise.all([s.refetch(), data.refetch()]);
  };
  const exportRows = async () => {
    setExporting(true);
    try {
      await exportCustomerRows(
        [
          [
            "Customer",
            "Plant",
            "Primary Execution engineer",
            "Backup engineer",
            "Backup from",
            "Backup to",
            "Current backup",
            "Machines (register)",
            "Sensors (register)",
            "Gateways (register)",
            "Pending follow-ups",
            "Overdue follow-ups",
            "Last communication",
            "Next follow-up",
          ],
          ...shown.map((r) => [
            r.p.customer,
            r.p.name,
            name(r.p.execution_spoc_id),
            r.p.execution_backup_id ? name(r.p.execution_backup_id) : "",
            r.p.backup_from ?? "",
            r.p.backup_to ?? "",
            r.backupActive ? "Yes" : "No",
            r.equipment.machines,
            r.equipment.sensors,
            r.equipment.gateways,
            r.pending.length,
            r.overdue.length,
            r.communications[0]?.comm_date ?? "",
            r.nextFollowup,
          ]),
        ],
        `Customer-allocation-${todayIso()}`,
        false,
      );
    } catch {
      toast.error("Allocation export failed. Please retry.");
    } finally {
      setExporting(false);
    }
  };
  const balance = ["plants", "machines", "sensors", "gateways", "pending"].includes(
    search.balance ?? "",
  )
    ? (search.balance as "plants" | "machines" | "sensors" | "gateways" | "pending")
    : "plants";
  const engineers = s.directory
    .map((e) => ({
      ...e,
      rows: rows.filter((r) => r.p.execution_spoc_id === e.id),
      totals: allocationTotals(rows.filter((r) => r.p.execution_spoc_id === e.id)),
    }))
    .sort((a, b) => b.totals[balance] - a.totals[balance] || a.name.localeCompare(b.name));
  const max = Math.max(1, ...engineers.map((e) => e.totals[balance]));
  const scopedHistory = s.history.filter((h) => shown.some((r) => r.p.id === h.plant_id));
  if (!manager) return <Empty>Customer Allocation is available to managers only.</Empty>;
  if (s.isPending || data.isPending)
    return <Empty>Loading customer ownership and equipment totals…</Empty>;
  if (s.error || data.error)
    return (
      <Panel>
        <p role="alert" className="p-4">
          Customer Allocation could not be loaded completely. No partial totals are shown.{" "}
          <Button onClick={() => void refresh()}>Retry allocation</Button>
        </p>
      </Panel>
    );
  return (
    <div className="min-w-0 space-y-5" data-testid="customer-allocation">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-signal" />
            <h2 className="text-lg font-semibold">Customer Allocation</h2>
          </div>
          <p className="mt-1 text-sm text-mute">
            Ownership, equipment coverage and follow-up accountability in one view.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void refresh()}>Refresh allocation</Button>
          <Button disabled={exporting} onClick={() => void exportRows()}>
            Export shown allocations
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-6">
        <AllocationMetric
          label="Total customers"
          value={totals.customers}
          hint={`${totals.plants} plants · named organisations`}
          icon={Building2}
          onClick={reset}
        />
        <AllocationMetric
          label="Assigned plants"
          value={assigned.length}
          hint={`${allocationTotals(assigned).customers} customers with assigned plants`}
          icon={Users}
          onClick={() => setFilter({ allocation: "assigned", owner: undefined })}
        />
        <AllocationMetric
          label="Unassigned plants"
          value={unassigned.length}
          hint={`${allocationTotals(unassigned).customers} customers with ownership gaps`}
          icon={AlertTriangle}
          attention={!!unassigned.length}
          onClick={() => setFilter({ allocation: "unassigned", owner: undefined })}
        />
        <AllocationMetric
          label="No current backup"
          value={rows.filter((r) => !r.backupActive).length}
          hint="No backup covering today"
          icon={ShieldCheck}
          onClick={() => setFilter({ allocation: "no_backup", owner: undefined })}
        />
        <AllocationMetric
          label="Overdue follow-ups"
          value={totals.overdue}
          hint={`${rows.filter((r) => r.overdue.length).length} plants needing action`}
          icon={AlertTriangle}
          attention={!!totals.overdue}
          onClick={() => setFilter({ allocation: "overdue", owner: undefined })}
        />
        <AllocationMetric
          label="Inactive owners"
          value={rows.filter((r) => r.inactiveOwner).length}
          hint="Review unavailable primary owners"
          icon={Users}
          attention={rows.some((r) => r.inactiveOwner)}
          onClick={() => setFilter({ allocation: "inactive_owner", owner: undefined })}
        />
      </div>
      <Panel
        title="Engineer ownership & workload comparison"
        meta={
          <Select
            aria-label="Compare allocation workload by"
            value={balance}
            onChange={(e) =>
              void navigate({ search: (prev) => ({ ...prev, balance: e.target.value }) })
            }
          >
            <option value="plants">Plant count</option>
            <option value="machines">Machine count</option>
            <option value="sensors">Sensor count</option>
            <option value="gateways">Gateway count</option>
            <option value="pending">Pending follow-ups</option>
          </Select>
        }
      >
        <p className="px-4 pt-3 text-xs text-mute">
          Portfolio size is not attendance or a productivity score. Compare equipment and follow-ups
          before moving ownership. Cards show the whole portfolio; click to filter the register.
        </p>
        <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
          {engineers.map((e) => (
            <Link
              key={e.id}
              to="/engineers"
              search={(prev) => ({
                ...prev,
                tab: "allocation",
                owner: e.id,
                allocation: undefined,
                plant: undefined,
                customer: undefined,
                q: undefined,
              })}
              className={`min-w-0 rounded-xl border p-4 transition-colors hover:bg-signal/5 ${search.owner === e.id ? "border-signal bg-signal/5" : "border-line bg-panel"}`}
              aria-label={`View allocations for ${e.name}`}
            >
              <div className="flex items-center justify-between gap-2">
                <b className="min-w-0 break-words text-sm">{e.name}</b>
                <ArrowRight className="size-4 shrink-0 text-signal" />
              </div>
              <p className="mt-1 text-xs text-mute">
                {e.status === "active" ? "Active Execution engineer" : "Inactive engineer"} ·{" "}
                {e.totals.customers} customers
              </p>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {(["plants", "machines", "sensors", "gateways"] as const).map((k) => (
                  <div key={k}>
                    <b className="num text-lg text-signal">{e.totals[k]}</b>
                    <p className="text-[10px] capitalize text-mute">{k}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-line/60">
                <div
                  className="h-full rounded-full bg-signal"
                  style={{ width: `${(e.totals[balance] / max) * 100}%` }}
                />
              </div>
              <div className="mt-2 flex flex-wrap justify-between gap-1 text-xs">
                <span>
                  {e.totals[balance]} {balance === "pending" ? "pending follow-ups" : balance}
                </span>
                <span className={e.totals.overdue ? "text-sev-high" : "text-mute"}>
                  {e.totals.overdue} overdue · {e.totals.issues} open issues
                </span>
              </div>
            </Link>
          ))}
        </div>
        {!engineers.length ? <Empty>No Execution engineers are available.</Empty> : null}
      </Panel>
      <Panel title="Customer ownership register" meta={`${shown.length} of ${rows.length} plants`}>
        <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-5">
          <div className="relative min-w-0">
            <Search className="absolute left-2 top-2 size-4 text-mute" />
            <TextInput
              aria-label="Search allocations"
              placeholder="Customer, plant or engineer…"
              className="pl-8"
              value={search.q ?? ""}
              onChange={(e) => setFilter({ q: e.target.value || undefined })}
            />
          </div>
          <Select
            aria-label="Allocation engineer filter"
            value={search.owner ?? ""}
            onChange={(e) => setFilter({ owner: e.target.value || undefined })}
          >
            <option value="">All engineers</option>
            {s.directory.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Allocation customer filter"
            value={search.customer ?? ""}
            onChange={(e) => setFilter({ customer: e.target.value || undefined })}
          >
            <option value="">All customers</option>
            {[...new Set(rows.map((r) => r.p.customer).filter(Boolean))].sort().map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select
            aria-label="Allocation plant filter"
            value={search.plant ?? ""}
            onChange={(e) => setFilter({ plant: e.target.value || undefined })}
          >
            <option value="">All plants</option>
            {s.plants.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Allocation status filter"
            value={search.allocation ?? "all"}
            onChange={(e) =>
              setFilter({ allocation: e.target.value === "all" ? undefined : e.target.value })
            }
          >
            {Object.entries(allocationStatuses).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-y border-line px-4 py-3">
          <label className="flex min-h-10 items-center gap-2 text-sm">
            <input
              aria-label="Select all shown allocations"
              type="checkbox"
              checked={!!shown.length && selectedVisible.length === shown.length}
              onChange={(e) => setSelected(e.target.checked ? shown.map((r) => r.p.id) : [])}
            />
            Select shown ({shown.length})
          </label>
          <Button
            variant="solid"
            disabled={!selectedVisible.length}
            onClick={() => setEditing(selectedVisible)}
          >
            <ArrowLeftRight className="size-4" />
            Reassign selected ({selectedVisible.length})
          </Button>
          <Button onClick={reset}>Clear allocation filters</Button>
          <span className="text-xs text-mute">
            {allocationTotals(shown).customers} customers · {allocationTotals(shown).sensors}{" "}
            registered sensors
          </span>
        </div>
        <div className="grid gap-3 p-4 lg:grid-cols-2">
          {shown.map((r) => (
            <article
              key={r.p.id}
              className="min-w-0 rounded-xl border border-line bg-panel p-4"
              data-testid={`allocation-${r.p.id}`}
            >
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
                <input
                  className="mt-1"
                  aria-label={`Select allocation ${r.p.name}`}
                  type="checkbox"
                  checked={selectedVisible.includes(r.p.id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selectedVisible, r.p.id]
                        : selectedVisible.filter((id) => id !== r.p.id),
                    )
                  }
                />
                <div className="min-w-0">
                  <button
                    className="text-left font-semibold text-signal"
                    onClick={() => setDetail(r.p.id)}
                  >
                    {r.p.name}
                  </button>
                  <p className="mt-1 break-words text-xs text-mute">
                    {r.p.customer || "Customer name not recorded"} ·{" "}
                    {r.p.location || "Location not recorded"}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-1 text-[10px] ${r.p.execution_spoc_id ? "bg-signal/10 text-signal" : "bg-sev-high/10 text-sev-high"}`}
                >
                  {r.p.execution_spoc_id ? "Assigned" : "Unassigned"}
                </span>
              </div>
              <div className="mt-3 space-y-1 text-sm">
                <p>
                  Primary: <b>{name(r.p.execution_spoc_id)}</b>
                  {r.inactiveOwner ? (
                    <span className="text-sev-high"> · inactive / unavailable</span>
                  ) : null}
                </p>
                <p className="text-xs text-mute">
                  CS: {app.engineers.find((e) => e.id === r.p.engineer_id)?.name || "Not recorded"}
                </p>
                <p>
                  Backup: {r.p.execution_backup_id ? name(r.p.execution_backup_id) : "Not set"}
                  {r.p.execution_backup_id ? (
                    <span className="text-xs text-mute">
                      {" "}
                      · {r.p.backup_from || "no start"} – {r.p.backup_to || "no end"} (
                      {r.backupActive ? "current" : "not current"})
                    </span>
                  ) : null}
                </p>
              </div>
              <div className="my-3 grid grid-cols-3 rounded-lg bg-signal/5 p-2 text-center text-xs">
                <span>
                  <b className="num">{r.equipment.machines}</b> machines
                </span>
                <span>
                  <b className="num">{r.equipment.sensors}</b> sensors
                </span>
                <span>
                  <b className="num">{r.equipment.gateways}</b> gateways
                </span>
              </div>
              <div className="grid gap-1 text-xs">
                <p>
                  Last communication:{" "}
                  {r.communications[0]
                    ? `${fmtDate(r.communications[0].comm_date)} · ${r.communications[0].subject}`
                    : "Not recorded"}
                </p>
                <p className={r.overdue.length ? "text-sev-high" : "text-mute"}>
                  {r.pending.length} pending follow-ups · {r.overdue.length} overdue · Next{" "}
                  {r.nextFollowup ? fmtDate(r.nextFollowup) : "not set"}
                </p>
                <p className="text-mute">
                  {r.openRequests.length} open technical issues · Routine contact{" "}
                  {r.routineDue ? fmtDate(r.routineDue) : "as required"}
                </p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button onClick={() => setDetail(r.p.id)}>Ownership & history</Button>
                <Button onClick={() => setEditing([r.p.id])}>Reassign plant</Button>
                <Button onClick={() => setTechnical(r.p.id)}>
                  <Cpu className="size-4" />
                  Equipment details
                </Button>
              </div>
            </article>
          ))}
        </div>
        {!shown.length ? (
          <Empty>No customer allocations match. Clear filters to see the full portfolio.</Empty>
        ) : null}
        <p className="px-4 pb-4 text-xs text-mute">
          Equipment counts come from the technical register: non-inactive machines,
          installed/faulty/troubleshooting sensors, and gateways not replaced/inactive. Zero means
          none registered in these states, not that the customer has no equipment. Assigned and
          unassigned customer counts can overlap when one customer has several plants.
        </p>
      </Panel>
      <Panel
        title="Allocation history"
        meta={`${scopedHistory.length} changes in the filtered portfolio`}
      >
        <div className="max-h-96 overflow-y-auto p-4">
          {scopedHistory.map((h) => (
            <div key={h.id} className="border-b border-line py-3 last:border-0">
              <div className="flex items-start gap-2">
                <History className="mt-0.5 size-4 shrink-0 text-signal" />
                <div className="min-w-0 text-sm">
                  <b>{s.plants.find((p) => p.id === h.plant_id)?.name || h.plant_id}</b>
                  <p>
                    {name(h.previous_engineer_id)} → {name(h.new_engineer_id)}
                  </p>
                  <p className="text-xs text-mute">
                    Transfer date {fmtDate(h.effective_date)} · Recorded{" "}
                    {h.changed_at.slice(0, 16).replace("T", " ")}
                  </p>
                  <p className="mt-1 break-words text-xs">{h.reason}</p>
                </div>
              </div>
            </div>
          ))}
          {!scopedHistory.length ? (
            <Empty>No allocation changes for the shown plants.</Empty>
          ) : null}
        </div>
      </Panel>
      <details className="rounded-xl border border-line p-4">
        <summary className="cursor-pointer text-sm font-medium">
          Original customer-list matching & advanced allocation
        </summary>
        <div className="mt-4">
          <Allocation s={s} name={name} />
        </div>
      </details>
      <Sheet open={!!editing} onOpenChange={(o) => !o && !s.allocate.isPending && setEditing(null)}>
        <SheetContent className="execution-form w-full overflow-y-auto sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Review customer reassignment</SheetTitle>
          </SheetHeader>
          {editing ? (
            <div className="mt-4">
              <Allocation
                key={editing.join(",")}
                s={s}
                name={name}
                initialSelected={editing}
                onSaved={() => {
                  setEditing(null);
                  setSelected([]);
                  void qc.invalidateQueries({ queryKey: ["customer-allocation-data", user.id] });
                }}
              />
              <Button
                className="mt-3 min-h-12"
                disabled={s.allocate.isPending}
                onClick={() => setEditing(null)}
              >
                Cancel reassignment
              </Button>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
      <Sheet open={!!current} onOpenChange={(o) => !o && setDetail("")}>
        <SheetContent className="execution-form w-full overflow-y-auto sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>{current?.p.name} — Ownership & accountability</SheetTitle>
          </SheetHeader>
          {current ? (
            <AllocationDetail
              r={current}
              name={name}
              history={s.history.filter((h) => h.plant_id === current.p.id)}
              onReassign={() => {
                setDetail("");
                setEditing([current.p.id]);
              }}
            />
          ) : null}
        </SheetContent>
      </Sheet>
      <PlantTechnical
        plant={app.plants.find((p) => p.id === technical) ?? null}
        onClose={() => setTechnical("")}
      />
    </div>
  );
}
function AllocationMetric({
  label,
  value,
  hint,
  icon: Icon,
  onClick,
  attention = false,
}: {
  label: string;
  value: number;
  hint: string;
  icon: typeof Users;
  onClick: () => void;
  attention?: boolean;
}) {
  return (
    <button
      className="min-w-0 rounded-xl border border-line bg-panel p-3 text-left transition-colors hover:bg-signal/5"
      onClick={onClick}
    >
      <Icon className={`mb-2 size-4 ${attention ? "text-sev-high" : "text-signal"}`} />
      <span className="block text-xs text-mute">{label}</span>
      <b className={`num block text-2xl ${attention ? "text-sev-high" : "text-signal"}`}>{value}</b>
      <span className="mt-1 block text-[10px] text-mute">{hint}</span>
    </button>
  );
}
function AllocationDetail({
  r,
  name,
  history,
  onReassign,
}: {
  r: AllocationRow;
  name: (id: string | null) => string;
  history: ReturnType<typeof useCustomerSupport>["history"];
  onReassign: () => void;
}) {
  return (
    <div className="mt-5 space-y-4 text-sm">
      <p>
        <b>{r.p.customer}</b> · {r.p.location}
      </p>
      <p>
        Primary: {name(r.p.execution_spoc_id)}
        <br />
        Backup: {r.p.execution_backup_id ? name(r.p.execution_backup_id) : "Not set"} ·{" "}
        {r.p.backup_from || "—"} – {r.p.backup_to || "—"}
      </p>
      <p>
        {r.equipment.machines} machines · {r.equipment.sensors} sensors · {r.equipment.gateways}{" "}
        gateways
      </p>
      <Button variant="solid" onClick={onReassign}>
        Reassign this plant
      </Button>
      <Panel title="Customer communication & follow-ups">
        <div className="space-y-3 p-3">
          {r.communications.map((c) => (
            <div key={c.id} className="border-b border-line pb-3">
              <b>
                {fmtDate(c.comm_date)} · {c.subject}
              </b>
              <p className="whitespace-pre-wrap break-words">{c.discussion_summary}</p>
              <p className="text-xs text-mute">
                {c.shared_technical ? "Shared technical" : "Customer Success"} ·{" "}
                {c.follow_up_status.replaceAll("_", " ")} · Next{" "}
                {c.next_follow_up_date ? fmtDate(c.next_follow_up_date) : "not set"}
              </p>
            </div>
          ))}
          {!r.communications.length ? <Empty>No recorded customer communication.</Empty> : null}
        </div>
      </Panel>
      <Panel title="Plant allocation history">
        <div className="space-y-3 p-3">
          {history.map((h) => (
            <div key={h.id}>
              <p>
                {name(h.previous_engineer_id)} → {name(h.new_engineer_id)}
              </p>
              <p className="text-xs text-mute">
                {fmtDate(h.effective_date)} · {h.reason}
              </p>
            </div>
          ))}
          {!history.length ? <Empty>No previous allocation changes.</Empty> : null}
        </div>
      </Panel>
    </div>
  );
}
