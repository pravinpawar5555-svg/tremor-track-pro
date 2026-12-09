import { describe, expect, it } from "vitest";
import {
  analysisProgress,
  analysisRows,
  blankAnalysis,
  markNormal,
  nextPendingIndex,
  reviewStage,
  publishableRows,
  publishCompletedRows,
  publicationStatus,
  issuedAnalysis,
  analysisSummaryText,
  NORMAL_OBSERVATION,
  type MachineAnalysis,
} from "../ticket-analysis";

const done = (m: string, condition: MachineAnalysis["condition"]): MachineAnalysis => ({
  ...blankAnalysis(m, "A"),
  condition,
  observation: "x",
  recommendation: "y",
  status: "complete",
});

describe("ticket machine-wise analysis", () => {
  it("old single-machine tickets show exactly one pending row", () => {
    const rows = analysisRows({ machine: "BFP 2A", area: "Boiler" });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.machine).toBe("BFP 2A");
    expect(rows[0]?.status).toBe("pending");
  });

  it("progress counts reviewed, pending, normal and attention", () => {
    const rows = [done("m1", "normal"), done("m2", "abnormal"), done("m3", "monitor"), blankAnalysis("m4")];
    expect(analysisProgress(rows)).toMatchObject({ total: 4, reviewed: 3, pending: 1, normal: 1, monitor: 1, attention: 1 });
  });

  it("Save & Next opens the next machine still pending", () => {
    const rows = [done("m1", "normal"), blankAnalysis("m2"), done("m3", "normal"), blankAnalysis("m4")];
    expect(nextPendingIndex(rows, 1)).toBe(3);
    expect(nextPendingIndex(rows, 3)).toBe(1);
    expect(nextPendingIndex([done("m1", "normal")], 0)).toBe(-1);
  });

  it("Mark as Normal fills defaults", () => {
    const a = markNormal(blankAnalysis("m1"));
    expect(a.condition).toBe("normal");
    expect(a.fault).toBe("None");
    expect(a.observation).toBe(NORMAL_OBSERVATION);
  });

  it("ticket is only ready to publish when every machine is complete", () => {
    expect(reviewStage([blankAnalysis("a"), blankAnalysis("b")], false)).toBe("under-review");
    expect(reviewStage([done("a", "normal"), blankAnalysis("b")], false)).toBe("partial");
    expect(reviewStage([done("a", "normal"), done("b", "critical")], false)).toBe("ready");
    expect(reviewStage([done("a", "normal")], true)).toBe("published");
  });

  it("publishes completed machines even when another needs information", () => {
    const rows = [done("Blower", "normal"), { ...blankAnalysis("Pump"), status: "more-info" as const, infoRequest: "Upload spectrum" }];
    expect(publishableRows(rows).map((a) => a.machine)).toEqual(["Blower"]);
    const issued = publishCompletedRows(rows);
    expect(issued[0]?.publishedAnalysis?.recommendation).toBe("y");
    expect(issued[1]?.publishedAnalysis).toBeUndefined();
    expect(publicationStatus(issued)).toBe("in-discussion");
    expect(reviewStage(issued, true)).toBe("partial-published");
  });

  it("does not publish draft, pending or information-required analyses", () => {
    expect(publishableRows([blankAnalysis("A"), { ...done("B", "normal"), status: "draft" }, { ...done("C", "normal"), status: "more-info" }])).toEqual([]);
  });

  it("allows later completed machines to publish without duplicating unchanged issues", () => {
    const rows = publishCompletedRows([done("Blower", "normal"), blankAnalysis("Pump")]);
    expect(publishableRows(rows)).toEqual([]);
    const next = rows.map((a) => a.machine === "Pump" ? done("Pump", "monitor") : a);
    expect(publishableRows(next).map((a) => a.machine)).toEqual(["Pump"]);
    expect(publicationStatus(publishCompletedRows(next))).toBe("responded");
  });

  it("retains issued recommendations while a later revision is still draft", () => {
    const rows = publishCompletedRows([done("Blower", "normal")]);
    const draft = rows.map((a) => ({ ...a, status: "draft" as const, recommendation: "Unreviewed correction" }));
    const a = draft[0];
    if (!a) throw new Error("Missing machine");
    expect(issuedAnalysis(a, draft, true)?.recommendation).toBe("y");
    expect(publishableRows(draft)).toEqual([]);
    expect(publishableRows(draft.map((a) => ({ ...a, status: "complete" })))).toHaveLength(1);
  });

  it("legacy published tickets remain visible and are not offered unchanged for reissue", () => {
    const rows = [done("Blower", "normal")];
    const a = rows[0];
    if (!a) throw new Error("Missing machine");
    expect(issuedAnalysis(a, rows, true)?.machine).toBe("Blower");
    expect(publishableRows(rows, true)).toEqual([]);
  });

  it("shares only completed recommendations and outstanding requests, never draft observations", () => {
    const rows = [done("Blower", "normal"), { ...done("Pump", "attention"), status: "more-info" as const, observation: "Private draft", infoRequest: "Upload spectrum" }];
    const summary = analysisSummaryText(rows, "Manager", "Plant", "FM-1");
    expect(summary).toContain("1 of 2 machines");
    expect(summary).toContain("Upload spectrum");
    expect(summary).not.toContain("Private draft");
  });
});

import { isEscalated, severityLabel, allAnalysisSeverities } from "../ticket-analysis";
describe("ticket escalation SLA", () => {
  const base = { status: "open", priority: "medium", raisedOn: "2026-10-01", raisedAt: "10:00", analysis: [] as never[] };
  const now = new Date("2026-10-02T10:30:00");
  it("escalates a high priority ticket unreviewed for more than 24 hours", () => {
    expect(isEscalated({ ...base, priority: "high" }, now)).toBe(true);
  });
  it("does not escalate before 24 hours", () => {
    expect(isEscalated({ ...base, priority: "high" }, new Date("2026-10-02T09:59:00"))).toBe(false);
  });
  it("escalates when a machine needs more information", () => {
    expect(isEscalated({ ...base, analysis: [{ status: "more-info", severity: "" }] as never }, now)).toBe(true);
  });
  it("ignores normal tickets and responded ones", () => {
    expect(isEscalated(base, now)).toBe(false);
    expect(isEscalated({ ...base, priority: "critical", status: "responded" }, now)).toBe(false);
  });
  it("High Risk and Highest Risk escalate after 24h; Low/Medium Risk do not", () => {
        expect(isEscalated({ ...base, analysis: [{ status: "done", severity: "high" }] as never }, now)).toBe(true);
    expect(isEscalated({ ...base, analysis: [{ status: "done", severity: "critical" }] as never }, now)).toBe(true);
    expect(isEscalated({ ...base, analysis: [{ status: "done", severity: "medium" }] as never }, now)).toBe(false);
  });
  it("labels risk levels", () => {
    expect(severityLabel.critical).toBe("Highest Risk");
    expect(allAnalysisSeverities.map((s) => severityLabel[s])).toEqual(["Low Risk", "Medium Risk", "High Risk", "Highest Risk"]);
  });
});
