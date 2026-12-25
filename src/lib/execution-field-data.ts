import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { activityError, type FieldActivity, type DaySubmission } from "./execution-field";
const db = supabase;
export async function readFieldActivities(from: string, to: string): Promise<FieldActivity[]> {
  const out: FieldActivity[] = [];
  for (let offset = 0; ;) {
    const { data, error } = await db
      .from("execution_daily_activities")
      .select("*")
      .gte("activity_date", from)
      .lte("activity_date", to)
      .order("activity_date")
      .order("id")
      .range(offset, offset + 499);
    if (error) throw error;
    if (!data?.length) break;
    out.push(...(data as unknown as FieldActivity[]));
    offset += data.length;
  }
  return out;
}
async function readSubmissions(from: string, to: string): Promise<DaySubmission[]> {
  const out: DaySubmission[] = [];
  for (let offset = 0; ;) {
    const { data, error } = await db
      .from("execution_day_submissions")
      .select("*")
      .gte("work_date", from)
      .lte("work_date", to)
      .order("work_date")
      .order("id")
      .range(offset, offset + 499);
    if (error) throw error;
    if (!data?.length) break;
    out.push(...data);
    offset += data.length;
  }
  return out;
}
export async function saveFieldActivity(a: FieldActivity) {
  const error = activityError(a);
  if (error) throw new Error(error);
  const { id, history, original_date, created_at, updated_at, ...fields } = a;
  const request = id
    ? db.from("execution_daily_activities").update(fields).eq("id", id)
    : db.from("execution_daily_activities").insert(fields);
  const result = await request.select("*").single();
  if (result.error) throw result.error;
  if (!result.data) throw new Error("Saved work could not be read back.");
  return result.data;
}
export function useFieldWork(userId: string, from: string, to: string) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["execution-field", userId, from, to],
    enabled: !!userId,
    queryFn: async () => {
      const [activities, submissions] = await Promise.all([
        readFieldActivities(from, to),
        readSubmissions(from, to),
      ]);
      return { activities, submissions };
    },
  });
  const refresh = () => client.invalidateQueries({ queryKey: ["execution-field", userId] });
  const save = useMutation({ mutationFn: saveFieldActivity, onSuccess: refresh });
  const submit = useMutation({
    mutationFn: async (input: { engineer: string; date: string; note: string }) => {
      const { data, error } = await db
        .from("execution_day_submissions")
        .insert({ engineer_id: input.engineer, work_date: input.date, note: input.note })
        .select("*")
        .single();
      if (error) throw error;
      if (!data) throw new Error("Submission could not be confirmed.");
      return data;
    },
    onSuccess: refresh,
  });
  return {
    ...query,
    activities: query.data?.activities ?? [],
    submissions: query.data?.submissions ?? [],
    save,
    submit,
  };
}
