import type { OwnedPlant, TechnicalComm, SupportRequest } from "./customer-support";
import { contactDue, openSupport } from "./customer-support";

export type AllocationEquipment = {
  plant_id: string;
  machines: number;
  sensors: number;
  gateways: number;
};
export type AllocationComm = Pick<
  TechnicalComm,
  | "id"
  | "plant_id"
  | "comm_date"
  | "subject"
  | "discussion_summary"
  | "follow_up_status"
  | "next_follow_up_date"
  | "successful_contact"
  | "shared_technical"
>;
export type AllocationFilter = {
  q?: string | undefined;
  owner?: string | undefined;
  customer?: string | undefined;
  plant?: string | undefined;
  allocation?: string | undefined;
};
export const allocationStatuses = {
  all: "All allocations",
  assigned: "Assigned",
  unassigned: "Unassigned",
  no_backup: "No current backup",
  overdue: "Overdue follow-ups",
  contact_due: "Routine contact due",
  inactive_owner: "Inactive owner",
};
export function currentBackup(p: OwnedPlant, today: string) {
  return (
    !!p.execution_backup_id &&
    !!p.backup_from &&
    !!p.backup_to &&
    p.backup_from <= today &&
    p.backup_to >= today
  );
}
export function allocationRows(
  plants: OwnedPlant[],
  equipment: AllocationEquipment[],
  comms: AllocationComm[],
  requests: SupportRequest[],
  directory: { id: string; status: string }[],
  today: string,
) {
  const counts = new Map(equipment.map((e) => [e.plant_id, e]));
  return plants.map((p) => {
    const communications = comms
      .filter((c) => c.plant_id === p.id)
      .sort((a, b) => b.comm_date.localeCompare(a.comm_date) || a.id.localeCompare(b.id));
    const pending = communications.filter((c) =>
      ["required", "waiting_customer", "waiting_fm"].includes(c.follow_up_status),
    );
    const lastSuccessful = communications.find(
      (c) => c.successful_contact && c.shared_technical,
    )?.comm_date;
    const routineDue = contactDue(p, lastSuccessful);
    return {
      p,
      equipment: counts.get(p.id) ?? { plant_id: p.id, machines: 0, sensors: 0, gateways: 0 },
      communications,
      pending,
      overdue: pending.filter((c) => !!c.next_follow_up_date && c.next_follow_up_date < today),
      nextFollowup:
        pending
          .map((c) => c.next_follow_up_date)
          .filter((d): d is string => !!d)
          .sort()[0] ?? "",
      openRequests: requests.filter((r) => r.plant_id === p.id && openSupport(r)),
      lastSuccessful: lastSuccessful ?? "",
      routineDue,
      routineDueNow: !!routineDue && routineDue <= today,
      backupActive: currentBackup(p, today),
      inactiveOwner:
        !!p.execution_spoc_id &&
        !directory.some((e) => e.id === p.execution_spoc_id && e.status === "active"),
    };
  });
}
export type AllocationRow = ReturnType<typeof allocationRows>[number];
export function filterAllocations(
  rows: AllocationRow[],
  f: AllocationFilter,
  ownerNames: Map<string, string>,
) {
  const q = f.q?.trim().toLowerCase() ?? "";
  return rows.filter(
    (r) =>
      (!q ||
        [
          r.p.name,
          r.p.customer,
          r.p.location,
          ownerNames.get(r.p.execution_spoc_id ?? ""),
          ownerNames.get(r.p.execution_backup_id ?? ""),
        ]
          .join(" ")
          .toLowerCase()
          .includes(q)) &&
      (!f.owner || r.p.execution_spoc_id === f.owner) &&
      (!f.customer || r.p.customer === f.customer) &&
      (!f.plant || r.p.id === f.plant) &&
      (!f.allocation ||
        f.allocation === "all" ||
        (f.allocation === "assigned" && !!r.p.execution_spoc_id) ||
        (f.allocation === "unassigned" && !r.p.execution_spoc_id) ||
        (f.allocation === "no_backup" && !r.backupActive) ||
        (f.allocation === "overdue" && !!r.overdue.length) ||
        (f.allocation === "contact_due" && r.routineDueNow) ||
        (f.allocation === "inactive_owner" && r.inactiveOwner)),
  );
}
/** Customers are named organisations; blank names stay distinct by plant, never merged. */
export function customerCount(rows: AllocationRow[]) {
  return new Set(rows.map((r) => r.p.customer.trim().toLowerCase() || `plant:${r.p.id}`)).size;
}
export function allocationTotals(rows: AllocationRow[]) {
  return {
    plants: rows.length,
    customers: customerCount(rows),
    machines: rows.reduce((n, r) => n + r.equipment.machines, 0),
    sensors: rows.reduce((n, r) => n + r.equipment.sensors, 0),
    gateways: rows.reduce((n, r) => n + r.equipment.gateways, 0),
    pending: rows.reduce((n, r) => n + r.pending.length, 0),
    overdue: rows.reduce((n, r) => n + r.overdue.length, 0),
    issues: rows.reduce((n, r) => n + r.openRequests.length, 0),
  };
}
