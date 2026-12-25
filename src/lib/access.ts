// Pure role/count rules shared by the UI and covered by src/lib/__tests__/role-access.test.ts.
import type { Domain } from "@/lib/domain";
import type { ExecJob, ExecSiteVisit } from "@/lib/execution";
import { onJob } from "@/lib/exec-team";
import { levelOf, PATH_MODULE, type Perm } from "@/lib/permissions";

export const NAV_PATHS = ["/", "/tasks", "/discussions", "/visits", "/execution", "/opportunities", "/reports", "/plants", "/contacts", "/engineers", "/settings"] as const;
export type NavPath = (typeof NAV_PATHS)[number];

/** Which main tabs a login sees. `perms` (role access matrix from Settings) overrides the defaults when loaded. */
export function navAllowed(manager: boolean, domain: Domain, to: string, perms?: Perm[] | null): boolean {
  if (manager) return true;
  if (to === "/execution" && domain !== "execution") return false;
  if (to === "/settings") return true; // non-managers see only their own device controls
  const mod = PATH_MODULE[to];
  if (perms && perms.length && mod && (domain === "customer_success" || domain === "execution")) return levelOf(perms, domain, mod, "view") !== "none";
  if (to === "/engineers") return true; // engineers see Workload only
  if (domain === "execution") return to !== "/visits" && to !== "/reports";
  return to !== "/execution";
}

/** Execution screen scoping and tab counts. meExecId = the login's Execution Engineer record (null for manager). */
export function execScope(jobs: ExecJob[], visits: ExecSiteVisit[], meExecId: string | null, today: string) {
  const visible = meExecId === null ? jobs : jobs.filter((j) => !!meExecId && onJob(j, meExecId));
  const myVisits = meExecId === null ? visits : visits.filter((v) => !!meExecId && v.engineerIds.includes(meExecId));
  return {
    visible,
    myVisits,
    leadCount: visible.filter((j) => j.status === "lead" || j.status === "planning").length,
    visitsMonth: myVisits.filter((v) => v.visitDate.slice(0, 7) === today.slice(0, 7)).length,
  };
}

const jStart = (j: ExecJob) => j.actualStart || j.plannedStart || j.expectedDate || "";
const jEnd = (j: ExecJob) => j.actualEnd || j.plannedEnd || jStart(j);

/** Whether an Execution Engineer is on site on a day: a job in progress, a demo removal, or a non-job site visit. */
export function execOnSite(jobs: ExecJob[], visits: ExecSiteVisit[], id: string, d: string) {
  const mine = jobs.filter((j) => onJob(j, id) && j.status !== "cancelled");
  const job = mine.find((z) => jStart(z) && d >= jStart(z) && d <= jEnd(z)) ?? mine.find((z) => z.removalPlanned === d || z.removalCompleted === d);
  const visit = visits.find((v) => v.visitDate === d && v.engineerIds.includes(id));
  return { job, visit, site: !!job || !!visit };
}

export type DayKind = "site" | "office" | "wfh" | "leave" | "off" | "weekend" | "holiday";
/** Approved WFH counts as a working day: site work that day still wins, non-working days are unaffected. */
/** Holidays / non-working days win over leave, so leave counts only working days. */
export function dayKind(onLeave: boolean, nonWorking: boolean, site: boolean, worked: boolean, wfh = false, holiday = false): DayKind {
  if (nonWorking || holiday) return site || worked ? "weekend" : holiday ? "holiday" : "off";
  if (wfh) return site ? "site" : "wfh";
  if (onLeave) return "leave";
  return site ? "site" : "office";
}
