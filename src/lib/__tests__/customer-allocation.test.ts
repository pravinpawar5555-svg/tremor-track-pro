import { describe, it, expect } from "vitest";
import {
  allocationRows,
  allocationTotals,
  filterAllocations,
  currentBackup,
  type AllocationComm,
} from "../customer-allocation";
import { plantSpocAllocation, type OwnedPlant, type SupportRequest } from "../customer-support";
const plant = (id: string, owner: string | null, customer = "Company") =>
  ({
    id,
    name: `Plant ${id}`,
    customer,
    location: "Pune",
    execution_spoc_id: owner,
    execution_backup_id: null,
    backup_from: null,
    backup_to: null,
    contact_cycle_days: null,
    contact_cycle_start: null,
    engineer_id: "cs",
    contact_cycle_monthly: false,
  }) as OwnedPlant;
const directory = [
    { id: "e1", status: "active" },
    { id: "e2", status: "inactive" },
  ],
  names = new Map([
    ["e1", "Engineer One"],
    ["e2", "Engineer Two"],
  ]);
const comm = (id: string, plant_id: string, status: string, date: string | null) =>
  ({
    id,
    plant_id,
    comm_date: "2026-12-01",
    subject: "Contact",
    discussion_summary: "Recorded discussion",
    follow_up_status: status,
    next_follow_up_date: date,
    successful_contact: true,
    shared_technical: true,
  }) as AllocationComm;
describe("Customer allocation ownership and workload", () => {
  it("counts distinct customers separately from plants and sums recorded equipment once", () => {
    const rows = allocationRows(
      [plant("a", "e1"), plant("b", null, " company ")],
      [
        { plant_id: "a", machines: 3, sensors: 6, gateways: 1 },
        { plant_id: "b", machines: 2, sensors: 4, gateways: 0 },
      ],
      [],
      [],
      directory,
      "2026-12-31",
    );
    expect(allocationTotals(rows)).toEqual({
      plants: 2,
      customers: 1,
      machines: 5,
      sensors: 10,
      gateways: 1,
      pending: 0,
      overdue: 0,
      issues: 0,
    });
    expect(filterAllocations(rows, { allocation: "assigned" }, names).map((r) => r.p.id)).toEqual([
      "a",
    ]);
    expect(filterAllocations(rows, { allocation: "unassigned" }, names).map((r) => r.p.id)).toEqual(
      ["b"],
    );
  });
  it("does not merge unnamed customers into one invented organisation", () => {
    expect(
      allocationTotals(
        allocationRows(
          [plant("a", null, ""), plant("b", null, "")],
          [],
          [],
          [],
          directory,
          "2026-12-31",
        ),
      ).customers,
    ).toBe(2);
  });
  it("requires a dated backup covering today, including boundary days", () => {
    const p = {
      ...plant("a", "e1"),
      execution_backup_id: "e2",
      backup_from: "2026-12-01",
      backup_to: "2026-12-31",
    };
    expect(currentBackup(p, "2026-12-01")).toBe(true);
    expect(currentBackup(p, "2026-12-31")).toBe(true);
    expect(currentBackup(p, "2027-01-01")).toBe(false);
    expect(currentBackup({ ...p, backup_to: null }, "2026-12-31")).toBe(false);
  });
  it("counts open follow-ups only and distinguishes overdue from due today or undated", () => {
    const rows = allocationRows(
      [plant("a", "e1")],
      [],
      [
        comm("old", "a", "required", "2026-12-30"),
        comm("today", "a", "waiting_customer", "2026-12-31"),
        comm("undated", "a", "waiting_fm", null),
        comm("done", "a", "completed", "2026-12-01"),
      ],
      [],
      directory,
      "2026-12-31",
    );
    expect(allocationTotals(rows).pending).toBe(3);
    expect(allocationTotals(rows).overdue).toBe(1);
    expect(rows[0]?.nextFollowup).toBe("2026-12-30");
    expect(filterAllocations(rows, { allocation: "overdue" }, names)).toHaveLength(1);
  });
  it("filters exact engineer/customer/plant with case-insensitive search", () => {
    const rows = allocationRows(
      [plant("a", "e1"), plant("b", "e2", "Second")],
      [],
      [],
      [],
      directory,
      "2026-12-31",
    );
    expect(
      filterAllocations(
        rows,
        { q: "engineer one", owner: "e1", customer: "Company", plant: "a" },
        names,
      ).map((r) => r.p.id),
    ).toEqual(["a"]);
    expect(filterAllocations(rows, { owner: "e1", plant: "b" }, names)).toEqual([]);
  });
  it("highlights inactive and unknown owners without counting unassigned as inactive", () => {
    const rows = allocationRows(
      [plant("a", "e1"), plant("b", "e2"), plant("c", null), plant("d", "former")],
      [],
      [],
      [],
      directory,
      "2026-12-31",
    );
    expect(
      filterAllocations(rows, { allocation: "inactive_owner" }, names).map((r) => r.p.id),
    ).toEqual(["b", "d"]);
  });
  it("uses successful contact only for routine contact and excludes resolved support", () => {
    const p = { ...plant("a", "e1"), contact_cycle_days: 7, contact_cycle_start: "2026-12-01" };
    const rows = allocationRows(
      [p],
      [],
      [
        comm("ok", "a", "none", null),
        { ...comm("fail", "a", "none", null), comm_date: "2026-12-30", successful_contact: false },
      ],
      [
        { id: "open", plant_id: "a", status: "new" },
        { id: "done", plant_id: "a", status: "resolved" },
      ] as SupportRequest[],
      directory,
      "2026-12-31",
    );
    expect(rows[0]?.routineDue).toBe("2026-12-08");
    expect(filterAllocations(rows, { allocation: "contact_due" }, names)).toHaveLength(1);
    expect(allocationTotals(rows).issues).toBe(1);
  });
  it("individual and bulk SPOC changes retain each plant's backup and contact settings", () => {
    const a = {
      ...plant("a", "e1"),
      execution_backup_id: "backup",
      backup_from: "2026-12-01",
      backup_to: "2027-01-31",
      contact_cycle_days: 7,
    };
    const b = { ...plant("b", "e2"), contact_cycle_days: 30, contact_cycle_monthly: true };
    const rows = [a, b].map((p) => plantSpocAllocation(p, "new"));
    expect(rows[0]).toMatchObject({
      plant_id: "a",
      engineer_id: "new",
      backup_id: "backup",
      cycle_days: "7",
      backup_to: "2027-01-31",
    });
    expect(rows[1]).toMatchObject({
      plant_id: "b",
      engineer_id: "new",
      backup_id: "",
      cycle_days: "30",
      cycle_monthly: true,
    });
    expect(a.engineer_id).toBe("cs");
  });
});
