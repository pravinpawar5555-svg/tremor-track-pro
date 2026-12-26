import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mock.from, rpc: () => Promise.resolve({ data: [], error: null }) } }));
vi.mock("@/lib/store", () => ({ fmtDate: (date: string) => date }));
beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); });
function reads(job: string, pending?: Promise<unknown>) {
  mock.from.mockImplementation((table: string) => {
    const query = { select: () => query, order: () => query, range: async (offset: number) => {
      if (pending) await pending;
      return { data: offset === 0 && table === "execution_jobs" ? [{ id: job, status: "lead" }] : [], error: null };
    } };
    return query;
  });
}
describe("Execution account isolation", () => {
  it("clears the previous account's jobs immediately and preserves same-account state", async () => {
    const module = await import("../execution");
    module.setExecutionIdentity("manager"); reads("private-job"); await module.loadExecution();
    expect(module.openJobs().map(j => j.id)).toEqual(["private-job"]);
    module.setExecutionIdentity("manager"); expect(module.openJobs()).toHaveLength(1);
    module.setExecutionIdentity("engineer"); expect(module.openJobs()).toEqual([]);
    reads("assigned-job"); await module.loadExecution();
    expect(module.openJobs().map(j => j.id)).toEqual(["assigned-job"]);
    module.setExecutionIdentity(null); expect(module.openJobs()).toEqual([]);
  });
  it("never repopulates a new account with an old in-flight read", async () => {
    const module = await import("../execution");
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    module.setExecutionIdentity("manager"); reads("private-job", pending);
    const old = module.loadExecution();
    module.setExecutionIdentity("engineer"); reads("assigned-job"); await module.loadExecution();
    release(); await old;
    expect(module.openJobs().map(j => j.id)).toEqual(["assigned-job"]);
  });
  it("never restores a previous account's late save or writes its history under a new login", async () => {
    const module = await import("../execution");
    let release!: (result: unknown) => void;
    const pending = new Promise(resolve => { release = resolve; });
    mock.from.mockReturnValue({ upsert: () => ({ select: () => ({ single: () => pending }) }) });
    module.setExecutionIdentity("manager");
    const job = module.blankJob("Manager");
    const save = module.saveJob(job, undefined, "Manager");
    module.setExecutionIdentity("engineer");
    release({ data: { id: job.id, status: "lead" }, error: null }); await save;
    expect(module.openJobs()).toEqual([]);
    expect(mock.from).not.toHaveBeenCalledWith("execution_activity");
  });
});