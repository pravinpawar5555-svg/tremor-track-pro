import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { plantSpocAllocation, type OwnedPlant, type useCustomerSupport } from "@/lib/customer-support";
import { todayIso } from "@/lib/store";
import { Button, Field, Select, TextInput } from "./ui";

export function PlantExecutionAssignment({ plant, allocation }: { plant: OwnedPlant; allocation: ReturnType<typeof useCustomerSupport> }) {
 const [engineer, setEngineer] = useState(plant.execution_spoc_id || "");
 const [effective, setEffective] = useState(todayIso());
 const [reason, setReason] = useState("");
 const [reviewed, setReviewed] = useState(false);
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState("");
 const changed = engineer !== (plant.execution_spoc_id || "");
 const name = (id: string) => allocation.directory.find(e => e.id === id)?.name || (id ? "Assigned Execution engineer" : "Unassigned");
 const save = async () => {
  if (!changed || !reviewed || !reason.trim() || !effective || effective > todayIso() || busy) return;
  setBusy(true); setError("");
  try {
   const n = await allocation.allocate.mutateAsync({ p_rows: [plantSpocAllocation(plant, engineer)], p_reason: reason.trim(), p_effective: effective, p_transfer_support: false, p_transfer_followups: false });
   if (n !== 1) throw new Error("Assignment was not confirmed. Please refresh and try again.");
   const saved = await supabase.from("plants").select("execution_spoc_id").eq("id", plant.id).single();
   if (saved.error) throw new Error("Could not confirm the saved assignment. Refresh before retrying.");
   if ((saved.data.execution_spoc_id || "") !== engineer) throw new Error("Assignment changed while saving. Refresh before retrying.");
   await allocation.refresh(); setReviewed(false); setReason("");
   toast.success("Execution engineer assignment saved");
  } catch (e) { setError(e instanceof Error ? e.message : "Execution assignment could not be saved. Please try again."); }
  finally { setBusy(false); }
 };
 return <div className="panel-inset grid gap-3 p-3 sm:col-span-2 xl:col-span-4">
  <div className="label-caps">Execution customer assignment</div>
  <p className="text-xs text-mute">Assign this plant directly by selecting an engineer. This saves separately from the plant details below.</p>
  <fieldset disabled={busy} className="grid min-w-0 gap-3 sm:grid-cols-3">
   <Field label="Execution engineer"><Select aria-label="Plant Execution engineer" value={engineer} onChange={e => { setEngineer(e.target.value); setReviewed(false); setError(""); }}>
    <option value="">Unassigned</option>
    {allocation.directory.filter(e => e.status === "active" || e.id === plant.execution_spoc_id).map(e => <option key={e.id} value={e.id} disabled={e.status !== "active"}>{e.name}{e.status !== "active" ? " — inactive" : ""}</option>)}
   </Select></Field>
   {changed ? <><Field label="Assignment effective date"><TextInput aria-label="Plant assignment effective date" type="date" max={todayIso()} value={effective} onChange={e => { setEffective(e.target.value); setReviewed(false); }}/></Field>
   <Field label="Assignment reason *"><TextInput aria-label="Plant assignment reason" value={reason} onChange={e => { setReason(e.target.value); setReviewed(false); }}/></Field></> : null}
  </fieldset>
  {changed ? <><p className="text-sm">{plant.name}: {name(plant.execution_spoc_id || "")} → {name(engineer)}</p>
   <label className="flex min-h-12 items-center gap-2 text-sm"><input type="checkbox" checked={reviewed} disabled={busy} onChange={e => setReviewed(e.target.checked)}/>I confirm this plant and Execution engineer assignment</label>
   <div><Button variant="solid" disabled={busy || !reviewed || !reason.trim() || !effective || effective > todayIso()} onClick={() => void save()}>{busy ? "Saving assignment…" : "Save Execution assignment"}</Button></div></> : <p className="text-sm">Current Execution engineer: {name(plant.execution_spoc_id || "")}</p>}
  <p className="text-xs text-mute">Customer Success owner, backup, contact cycle, existing support requests, follow-ups and jobs remain unchanged. Assignment history is retained.</p>
  {error ? <p role="alert" className="text-sm text-sev-high">{error}</p> : null}
 </div>;
}