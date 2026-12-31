import { beforeEach, describe, it, expect, vi } from "vitest";
const mock = vi.hoisted(() => ({
  from: vi.fn(),
  single: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mock.from } }));
import { saveFieldActivity, saveDayNote } from "../execution-field-data";
import { blankActivity } from "../execution-field";
beforeEach(() => {
  vi.clearAllMocks();
  mock.from.mockReturnValue({ insert: mock.insert, update: mock.update });
  mock.insert.mockReturnValue({ select: mock.select });
  mock.update.mockReturnValue({ eq: mock.eq });
  mock.eq.mockReturnValue({ select: mock.select });
  mock.select.mockReturnValue({ single: mock.single });
});
describe("Field activity saves", () => {
  it("reads back the save and never sends client audit history", async () => {
    const a = { ...blankActivity("2026-12-25", "e1"), planned_work: "Customer call" };
    mock.single.mockResolvedValue({ data: { ...a, id: "saved" }, error: null });
    expect((await saveFieldActivity(a)).id).toBe("saved");
    const payload = mock.insert.mock.calls[0]?.[0];
    expect(payload).not.toHaveProperty("history");
    expect(payload).not.toHaveProperty("original_date");
    expect(payload.planned_work).toBe("Customer call");
  });
  it("propagates rejected writes instead of claiming success", async () => {
    mock.single.mockResolvedValue({ data: null, error: new Error("Denied") });
    await expect(
      saveFieldActivity({ ...blankActivity("2026-12-25", "e1"), planned_work: "Customer call" }),
    ).rejects.toThrow("Denied");
  });
  it("saves an engineer's edited output without a manager correction note", async () => {
    const a = {
      ...blankActivity("2026-12-29", "e1"),
      id: "saved",
      planned_work: "Configure dashboard",
      actual_output: "Dashboard configured",
      status: "completed" as const,
    };
    mock.single.mockResolvedValue({ data: a, error: null });
    expect(await saveFieldActivity(a)).toEqual(a);
    expect(mock.update).toHaveBeenCalledWith(expect.objectContaining({
      actual_output: "Dashboard configured", status: "completed", correction_note: "",
    }));
    expect(mock.eq).toHaveBeenCalledWith("id", "saved");
  });
  it("lets an engineer change a submitted daily update, sending only the text", async () => {
    mock.single.mockResolvedValue({ data: { id: "s1", note: "Evening update" }, error: null });
    expect((await saveDayNote({ id: "s1", note: "Evening update" })).note).toBe("Evening update");
    expect(mock.from).toHaveBeenCalledWith("execution_day_submissions");
    expect(mock.update).toHaveBeenCalledWith({ note: "Evening update" });
    expect(mock.eq).toHaveBeenCalledWith("id", "s1");
  });
  it("reports a refused daily update change instead of claiming it saved", async () => {
    mock.single.mockResolvedValue({ data: null, error: new Error("Denied") });
    await expect(saveDayNote({ id: "s1", note: "x" })).rejects.toThrow("Denied");
  });
});
