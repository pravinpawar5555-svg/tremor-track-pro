import { supabase } from "@/integrations/supabase/client";
import { readFieldActivities, readSubmissions } from "./execution-field-data";
import type { Leave, WorkloadSettings } from "./workload";
/** Date-scoped reads keep the caller's RLS and never offer a partial report on read failure. */
export async function readReviewData(from: string, to: string) {
  const leavesRead = async () => {
    const leaves: Leave[] = [];
    for (let offset = 0; ;) {
      const { data, error } = await supabase
        .from("engineer_leaves")
        .select("id,person_id,start_date,end_date,reason,note,status")
        .lte("start_date", to)
        .gte("end_date", from)
        .order("start_date")
        .order("id")
        .range(offset, offset + 499);
      if (error) throw error;
      if (!data?.length) break;
      leaves.push(
        ...data.map((r) => ({
          id: r.id,
          personId: r.person_id,
          start: r.start_date,
          end: r.end_date,
          reason: r.reason,
          note: r.note,
          status: r.status ?? "approved",
        })),
      );
      offset += data.length;
    }
    return leaves;
  };
  const [activities, submissions, leaves, config] = await Promise.all([
    readFieldActivities(from, to),
    readSubmissions(from, to),
    leavesRead(),
    supabase.from("workload_settings").select("*").eq("id", "default").maybeSingle(),
  ]);
  if (config.error) throw config.error;
  const row = config.data;
  const settings: WorkloadSettings = {
    csHigh: row?.cs_high ?? null,
    csOver: row?.cs_over ?? null,
    execHigh: row?.exec_high ?? null,
    execOver: row?.exec_over ?? null,
    nonWorkingDays: row?.non_working_days ?? [0, 6],
    holidays: row?.holidays ?? [],
    holidayNames: (row?.holiday_names ?? {}) as Record<string, string>,
  };
  return { activities, submissions, leaves, settings };
}
