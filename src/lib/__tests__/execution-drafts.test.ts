import { describe, expect, it } from "vitest";
import { parseRecordDraft } from "../execution-drafts";
import { blankActivity } from "../execution-field";

describe("Execution device draft recovery", () => {
  const initial = blankActivity("2026-12-25", "engineer");
  it("retains date changes and attachment-only work", () => {
    const draft = {
      ...initial,
      activity_date: "2026-12-26",
      attachments: "cloud://execution-files/11111111-1111-4111-8111-111111111111/photo.jpg",
    };
    expect(parseRecordDraft(draft, initial)).toEqual(draft);
  });
  it("rejects malformed and incomplete drafts before restoring a form", () => {
    for (const invalid of [null, [], "draft", {}, { ...initial, planned_work: 9 },
      { ...initial, history: null }, { ...initial, engineer_id: null }]) {
      expect(parseRecordDraft(invalid, initial)).toBeNull();
    }
  });
  it("allows nullable references filled in by an unsaved draft", () => {
    expect(parseRecordDraft({ ...initial, plant_id: "plant" }, initial)?.plant_id).toBe("plant");
  });
  it("never restores a different saved record into the opening form", () => {
    expect(parseRecordDraft({ ...initial, id: "another-record" }, initial)).toBeNull();
  });
  it("allows a new unsaved job to recover despite its regenerated temporary ID", () => {
    const opening = { id: "new-id", customerName: "", engineerIds: [] };
    const draft = { ...opening, id: "previous-unsaved-id", customerName: "Customer" };
    expect(parseRecordDraft(draft, opening, false)?.customerName).toBe("Customer");
    expect(parseRecordDraft(draft, opening)).toBeNull();
  });
  it("checks job and visit array fields before restoring them", () => {
    const example = { id: "", engineerIds: [], notes: "", sensorsInstalled: 0 };
    expect(parseRecordDraft({ ...example, engineerIds: "not-an-array" }, example)).toBeNull();
    expect(parseRecordDraft({ ...example, engineerIds: ["engineer"] }, example)?.engineerIds).toEqual(["engineer"]);
  });
});