import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ from: vi.fn(), upsert: vi.fn(), select: vi.fn(), single: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mock.from } }));
vi.mock("@/lib/store", () => ({ fmtDate: (date: string) => date }));
beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  mock.from.mockImplementation((table: string) => table === "execution_jobs"
    ? { upsert: mock.upsert }
    : { insert: () => ({ select: async () => ({ data: [], error: null }) }) });
  mock.upsert.mockReturnValue({ select: mock.select });
  mock.select.mockReturnValue({ single: mock.single });
});
describe("Cloud-confirmed job state", () => {
  it("keeps rejected new jobs out of the saved list", async () => {
    const module = await import("../execution");
    mock.single.mockResolvedValue({ data: null, error: new Error("Denied") });
    await expect(module.saveJob(module.blankJob("Test"), undefined, "Test")).rejects.toThrow("Denied");
    expect(module.openJobs()).toEqual([]);
    expect(mock.from).not.toHaveBeenCalledWith("execution_activity");
  });
  it("requires read-back and uses the returned job fields", async () => {
    const module = await import("../execution");
    const job = { ...module.blankJob("Test"), customerName: "Draft" };
    mock.single.mockResolvedValueOnce({ data: null, error: null });
    await expect(module.saveJob(job, undefined, "Test")).rejects.toThrow("read back");
    expect(module.openJobs()).toEqual([]);
    mock.single.mockResolvedValueOnce({ data: { id: job.id, customer_name: "Confirmed", status: "lead" }, error: null });
    await module.saveJob(job, undefined, "Test");
    expect(module.openJobs()[0]?.customerName).toBe("Confirmed");
  });
  it("keeps confirmed state after a rejected edit or reassignment", async () => {
    const module = await import("../execution");
    const job = { ...module.blankJob("Test"), assignedEngineerId: "original" };
    mock.single.mockResolvedValueOnce({ data: { id: job.id, customer_name: "Original", status: "lead", assigned_engineer_id: "original" }, error: null });
    await module.saveJob(job, undefined, "Test");
    mock.single.mockResolvedValueOnce({ data: null, error: new Error("Denied") });
    await expect(module.saveJob({ ...job, customerName: "Rejected" }, job, "Test")).rejects.toThrow("Denied");
    expect(module.openJobs()[0]?.customerName).toBe("Original");
    mock.select.mockResolvedValueOnce({ data: null, error: new Error("Denied") });
    await expect(module.reassignJobs("original", "other")).rejects.toThrow("Denied");
    expect(module.openJobs()[0]?.assignedEngineerId).toBe("original");
  });
  it("requires complete reassignment read-back before changing the saved owner", async () => {
    const module = await import("../execution");
    const job = { ...module.blankJob("Test"), assignedEngineerId: "original" };
    const row = { id: job.id, customer_name: "Original", status: "lead", assigned_engineer_id: "original" };
    mock.single.mockResolvedValueOnce({ data: row, error: null });
    await module.saveJob(job, undefined, "Test");
    mock.select.mockResolvedValueOnce({ data: [], error: null });
    await expect(module.reassignJobs("original", "other")).rejects.toThrow("fully confirmed");
    expect(module.openJobs()[0]?.assignedEngineerId).toBe("original");
    mock.select.mockResolvedValueOnce({ data: [{ ...row, assigned_engineer_id: "other" }], error: null });
    await module.reassignJobs("original", "other");
    expect(module.openJobs()[0]?.assignedEngineerId).toBe("other");
  });
});