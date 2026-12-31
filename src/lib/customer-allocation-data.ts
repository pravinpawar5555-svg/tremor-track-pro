import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { AllocationComm, AllocationEquipment } from "./customer-allocation";

async function readPages<T>(
  read: (offset: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
) {
  const rows: T[] = [];
  for (let offset = 0; ;) {
    const result = await read(offset);
    if (result.error) throw new Error(result.error.message);
    if (!result.data?.length) return rows;
    rows.push(...result.data);
    offset += result.data.length;
  }
}
export function useAllocationData(uid: string, manager: boolean) {
  return useQuery({
    queryKey: ["customer-allocation-data", uid],
    enabled: !!uid && manager,
    queryFn: async () => {
      const [equipment, comms] = await Promise.all([
        readPages<AllocationEquipment>((o) =>
          supabase.rpc("customer_allocation_equipment").range(o, o + 499),
        ),
        readPages<AllocationComm>((o) =>
          supabase
            .from("customer_communications")
            .select(
              "id,plant_id,comm_date,subject,discussion_summary,follow_up_status,next_follow_up_date,successful_contact,shared_technical",
            )
            .order("comm_date", { ascending: false })
            .order("id")
            .range(o, o + 499),
        ),
      ]);
      return { equipment, comms };
    },
  });
}
