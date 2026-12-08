/** Machine-wise analysis for one consolidated ticket. Pure helpers — no store access. */

export type Condition = "normal" | "monitor" | "attention" | "abnormal" | "critical" | "insufficient";
export type AnalysisSeverity = "normal" | "low" | "medium" | "high" | "critical";
export type AnalysisStatus = "pending" | "draft" | "complete" | "more-info";

export interface MachineAnalysis {
  machine: string;
  area: string;
  note: string; // engineer's optional machine-specific note
  condition: Condition | "";
  fault: string;
  severity: AnalysisSeverity | "";
  observation: string;
  recommendation: string;
  status: AnalysisStatus;
  infoRequest: string;
  /** Permanent Technical Register links (absent on older tickets → matched by name). */
  machineId?: string | undefined;
  areaId?: string | undefined;
  /** Stamped when the manager completes this machine. */
  analyzedOn?: string | undefined;
  analyzedBy?: string | undefined;
  sensors?: string[] | undefined;
  /** Last issued snapshot; later drafts must not replace the engineer's issued analysis. */
  publishedAnalysis?: Omit<MachineAnalysis, "publishedAnalysis"> | undefined;
}

export const conditionLabel: Record<Condition, string> = {
  normal: "Normal",
  monitor: "Monitor",
  attention: "Attention Required",
  abnormal: "Abnormal",
  critical: "Critical",
  insufficient: "Data Insufficient",
};
export const allConditions = Object.keys(conditionLabel) as Condition[];

export const severityLabel: Record<AnalysisSeverity, string> = {
  normal: "Normal",
  low: "Low Risk",
  medium: "Medium Risk",
  high: "High Risk",
  critical: "Highest Risk",
};
/** Risk levels offered in the form (stored keys kept for older tickets; "critical" = Highest Risk). */
export const allAnalysisSeverities: AnalysisSeverity[] = ["low", "medium", "high", "critical"];

export const analysisStatusLabel: Record<AnalysisStatus, string> = {
  pending: "Pending Review",
  draft: "Draft",
  complete: "Analysis Complete",
  "more-info": "More Information Required",
};

export const FAULT_TYPES = [
  "Unbalance",
  "Misalignment",
  "Mechanical Looseness",
  "Bearing Defect",
  "Lubrication Issue",
  "Belt / Sheave Issue",
  "Gear Defect",
  "Resonance",
  "Structural Issue",
  "Electrical Issue",
  "Cavitation",
  "Hydraulic / Flow Issue",
  "Soft Foot",
  "Bent Shaft",
  "Rub",
  "Foundation Issue",
  "Unknown / Requires Verification",
  "Other",
];

export const NORMAL_OBSERVATION = "Vibration condition reviewed and found within acceptable operating condition.";
export const NORMAL_RECOMMENDATION = "Continue routine monitoring.";

export function blankAnalysis(machine: string, area = "", note = "", ids: { machineId?: string; areaId?: string } = {}): MachineAnalysis {
  return {
    ...(ids.machineId ? { machineId: ids.machineId } : {}),
    ...(ids.areaId ? { areaId: ids.areaId } : {}),
    machine,
    area,
    note,
    condition: "",
    fault: "",
    severity: "",
    observation: "",
    recommendation: "",
    status: "pending",
    infoRequest: "",
  };
}

/** Rows for a ticket. Old tickets (no saved analysis) get one pending row per machine name. */
export function analysisRows(t: {
  analysis?: MachineAnalysis[] | undefined;
  machines?: string[] | undefined;
  machine?: string | undefined;
  area?: string | undefined;
}): MachineAnalysis[] {
  if (t.analysis?.length) return t.analysis;
  const names = t.machines?.length ? t.machines : t.machine ? [t.machine] : [];
  return names.map((m) => blankAnalysis(m, t.area ?? ""));
}

export function markNormal(a: MachineAnalysis): MachineAnalysis {
  return {
    ...a,
    condition: "normal",
    fault: "None",
    severity: "normal",
    observation: a.observation.trim() ? a.observation : NORMAL_OBSERVATION,
    recommendation: a.recommendation.trim() ? a.recommendation : NORMAL_RECOMMENDATION,
  };
}

/** A machine counts as attention/abnormal when its condition is above Monitor (excluding insufficient data). */
const isAttention = (c: MachineAnalysis["condition"]) => c === "attention" || c === "abnormal" || c === "critical";

export function analysisProgress(rows: MachineAnalysis[]) {
  const reviewed = rows.filter((r) => r.status === "complete");
  return {
    total: rows.length,
    reviewed: reviewed.length,
    pending: rows.length - reviewed.length,
    normal: reviewed.filter((r) => r.condition === "normal").length,
    monitor: reviewed.filter((r) => r.condition === "monitor").length,
    attention: reviewed.filter((r) => isAttention(r.condition)).length,
    moreInfo: rows.filter((r) => r.status === "more-info").length,
  };
}

/** Index of the next machine still needing review after `from`, wrapping round; -1 when none. */
export function nextPendingIndex(rows: MachineAnalysis[], from: number): number {
  for (let k = 1; k <= rows.length; k++) {
    const i = (from + k) % rows.length;
    const s = rows[i]?.status;
    if (i !== from && (s === "pending" || s === "draft")) return i;
  }
  return -1;
}

export function canComplete(a: MachineAnalysis) {
  return !!a.condition && !!a.observation.trim() && !!a.recommendation.trim();
}

export function issuedAnalysis(a: MachineAnalysis, rows: MachineAnalysis[], legacyPublished = false): MachineAnalysis | undefined {
  return a.publishedAnalysis ?? (legacyPublished && !rows.some((r) => r.publishedAnalysis) && a.status === "complete" ? a : undefined);
}

function snapshot(a: MachineAnalysis): Omit<MachineAnalysis, "publishedAnalysis"> {
  const { publishedAnalysis: _issued, ...value } = a;
  return value;
}

export function publishableRows(rows: MachineAnalysis[], legacyPublished = false): MachineAnalysis[] {
  return rows.filter((a) => {
    if (a.status !== "complete" || !canComplete(a)) return false;
    const issued = issuedAnalysis(a, rows, legacyPublished);
    return !issued || JSON.stringify(snapshot(a)) !== JSON.stringify(snapshot(issued));
  });
}

export function publishCompletedRows(rows: MachineAnalysis[], legacyPublished = false): MachineAnalysis[] {
  return rows.map((a) => {
    const issued = issuedAnalysis(a, rows, legacyPublished);
    return a.status === "complete" && canComplete(a)
      ? { ...a, publishedAnalysis: snapshot(a) }
      : issued ? { ...a, publishedAnalysis: snapshot(issued) } : a;
  });
}

/** Partial issue stays in discussion until every machine has a current issued analysis. */
export function publicationStatus(rows: MachineAnalysis[]): "in-discussion" | "responded" {
  return rows.length > 0 && rows.every((a) => a.status === "complete" && !!a.publishedAnalysis) && !publishableRows(rows).length ? "responded" : "in-discussion";
}

export type ReviewStage = "open" | "under-review" | "partial" | "ready" | "partial-published" | "published";

/** Published and outstanding machines remain independently visible. */
export function reviewStage(rows: MachineAnalysis[], published: boolean): ReviewStage {
  const p = analysisProgress(rows);
  if (published && !publishableRows(rows, published).length) return p.pending ? "partial-published" : "published";
  if (!p.total) return "open";
  if (p.reviewed === p.total) return "ready";
  if (p.reviewed > 0 || rows.some((r) => r.status !== "pending")) return "partial";
  return "under-review";
}

export const reviewStageLabel: Record<ReviewStage, string> = {
  open: "Open",
  "under-review": "Under Review",
  partial: "Partially Reviewed",
  "partial-published": "Partially Published",
  ready: "Ready to Publish",
  published: "Recommendation Issued",
};

/** Text posted to the ticket thread (and used for "Use in Report") once published. */
export function analysisSummaryText(rows: MachineAnalysis[], managerName: string, plant: string, ticketNo: string) {
  const p = analysisProgress(rows);
  const completed = rows.filter((r) => r.status === "complete" && canComplete(r));
  const head = [
    `Manager Analysis ${p.pending ? "Partially Published" : "Completed"} — ${plant} · ${ticketNo}`,
    `${managerName} has issued machine-wise vibration analysis for ${completed.length} of ${p.total} machines.`,
    `Normal: ${p.normal} · Monitor: ${p.monitor} · Attention / Abnormal: ${p.attention}`,
  ];
  const body = completed.map((r, i) =>
    [
      `${i + 1}. ${r.machine}${r.area ? ` (${r.area})` : ""}`,
      `   Condition: ${r.condition ? conditionLabel[r.condition] : "—"}${r.fault ? ` · Fault: ${r.fault}` : ""}${r.severity ? ` · Severity: ${severityLabel[r.severity]}` : ""}`,
      `   Observation: ${r.observation}`,
      `   Recommendation: ${r.recommendation}`,
    ].join("\n"),
  );
  const outstanding = rows.filter((r) => r.status !== "complete").map((r) =>
    `${r.machine}${r.area ? ` (${r.area})` : ""}: ${analysisStatusLabel[r.status]}${r.status === "more-info" && r.infoRequest ? ` — ${r.infoRequest}` : ""}`,
  );
  return [...head, "", ...body, ...(outstanding.length ? ["", "Outstanding machines — not yet issued", ...outstanding] : [])].join("\n");
}

/** Escalation SLA: a high/critical or "need more information" ticket still waiting on the manager after this many hours. */
export const ESCALATION_HOURS = 24;

export interface EscalationInput {
  status: string;
  priority: string;
  raisedOn: string; // yyyy-mm-dd
  raisedAt: string; // HH:MM
  analysis?: MachineAnalysis[] | undefined;
}

export function needsEscalationWatch(t: EscalationInput): boolean {
  if (t.status === "closed" || t.status === "responded") return false;
  if (t.priority === "high" || t.priority === "critical") return true;
  return (t.analysis ?? []).some((a) => a.status === "more-info" || a.severity === "high" || a.severity === "critical");
}

export function isEscalated(t: EscalationInput, now: Date = new Date()): boolean {
  if (!needsEscalationWatch(t)) return false;
  const raised = new Date(`${t.raisedOn}T${t.raisedAt || "00:00"}:00`);
  if (Number.isNaN(raised.getTime())) return false;
  return now.getTime() - raised.getTime() > ESCALATION_HOURS * 3600 * 1000;
}
