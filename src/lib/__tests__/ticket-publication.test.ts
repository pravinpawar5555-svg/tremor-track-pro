import { beforeEach, describe, expect, it, vi } from "vitest";
import { blankAnalysis, type MachineAnalysis } from "../ticket-analysis";
const mock = vi.hoisted(() => ({ from: vi.fn(), notify: vi.fn(), saved: [] as Record<string, unknown>[], messages: [] as Record<string, unknown>[], fail: false }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mock.from } }));
vi.mock("../push.functions", () => ({ notifyNew: mock.notify }));
import { endSession, startSession, refreshData, publishTicketAnalysis } from "../store";
const done = (machine: string): MachineAnalysis => ({ ...blankAnalysis(machine), condition: "normal", observation: "Within limits", recommendation: "Monitor", status: "complete" });
let record: Record<string, unknown>;
beforeEach(async () => {
  endSession(); mock.saved.length = 0; mock.messages.length = 0; mock.fail = false; mock.notify.mockReset().mockResolvedValue({ sent: 1 });
  record = { id: "test-ticket", ticket_no: "FM-TEST", plant_id: "test-plant", raised_on: "2026-12-08", raised_by: "engineer", assigned_to: "manager", status: "open", machines: ["Blower", "Pump"], analysis: [] };
  mock.from.mockImplementation((table: string) => {
    let value: Record<string, unknown> | undefined;
    const q = {
      select: () => q, order: () => q, eq: () => q,
      update: (row: Record<string, unknown>) => { value = row; return q; },
      insert: (row: Record<string, unknown>) => { value = row; return q; },
      single: async () => {
        if (mock.fail) return { data: null, error: { message: "Save denied" } };
        if (table === "tickets" && value) { record = value; mock.saved.push(value); }
        if (table === "messages" && value) mock.messages.push(value);
        return { data: value, error: null };
      },
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: table === "tickets" ? [record] : [], error: null }).then(resolve),
    };
    return q;
  });
  startSession("manager", "manager"); await refreshData();
});
describe("machine publication save flow", () => {
  it("saves only issued complete machines, retains discussion and sends the saved summary", async () => {
    const rows = [done("Blower"), { ...blankAnalysis("Pump"), status: "more-info" as const, infoRequest: "Upload spectrum" }];
    expect((await publishTicketAnalysis("test-ticket", "manager", rows)).ok).toBe(true);
    expect(mock.saved[0]?.['status']).toBe("in-discussion");
    expect(mock.messages[0]?.['text']).toContain("1 of 2 machines");
    expect(mock.notify).toHaveBeenCalledWith({ data: { kind: "message", id: mock.messages[0]?.['id'] } });
    const issued = record['analysis'] as MachineAnalysis[];
    expect((await publishTicketAnalysis("test-ticket", "manager", issued)).ok).toBe(false);
    expect((await publishTicketAnalysis("test-ticket", "manager", issued.map((a) => a.machine === "Pump" ? done("Pump") : a))).ok).toBe(true);
    expect(mock.saved[1]?.['status']).toBe("responded");
    expect(mock.messages).toHaveLength(2);
  });
  it("never sends a notification when the ticket save fails", async () => {
    mock.fail = true;
    expect(await publishTicketAnalysis("test-ticket", "manager", [done("Blower")])).toEqual({ ok: false, message: "Save denied" });
    expect(mock.messages).toHaveLength(0); expect(mock.notify).not.toHaveBeenCalled();
  });
});
