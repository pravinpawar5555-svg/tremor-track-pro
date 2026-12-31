import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { WorkEntry } from "./execution-field";
export type SupportRequest = Database["public"]["Tables"]["technical_support_requests"]["Row"];
export type SupportEvent = Database["public"]["Tables"]["technical_support_events"]["Row"];
export type TechnicalComm = Database["public"]["Tables"]["customer_communications"]["Row"];
export type OwnedPlant = Database["public"]["Tables"]["plants"]["Row"];
export type AllocationHistory = Database["public"]["Tables"]["customer_allocation_history"]["Row"];
/** Change only the selected plant's SPOC; retain its backup and contact settings. */
export function plantSpocAllocation(p: OwnedPlant, engineerId: string) {
 return {plant_id:p.id,engineer_id:engineerId,backup_id:p.execution_backup_id||"",backup_from:p.backup_from||"",backup_to:p.backup_to||"",cycle_days:p.contact_cycle_days?String(p.contact_cycle_days):"",cycle_monthly:p.contact_cycle_monthly};
}
export const supportStatuses: Record<string,string> = {new:"New",acknowledged:"Acknowledged",in_progress:"In Progress",awaiting_customer:"Awaiting Customer",awaiting_hardware:"Awaiting Hardware",site_visit_required:"Site Visit Required",resolved:"Resolved — awaiting verification",closed:"Verified & Closed",reopened:"Reopened"};
export const issueCategories = ["Sensor disconnected","Gateway disconnected","Sensor battery issue","Hardware malfunction","Sensor replacement required","Gateway replacement required","Dashboard configuration","Incorrect sensor mapping","Data not available","Machine details required","Customer coordination","Site visit required","Other technical issue"];
export const supportActions = ["Customer contacted","Branch sales team contacted","Remote troubleshooting performed","Site visit planned","Hardware complaint registered","Sensor replacement completed","Gateway restored","Dashboard configuration completed","Awaiting customer response","Issue resolved"];
export function nextSupportStatuses(status:string, worker:boolean, verifier:boolean, reopener=false) {
 const out=[status];
 if(worker) {
  if(status==="new") out.push("acknowledged");
  if(["acknowledged","in_progress","awaiting_customer","awaiting_hardware","site_visit_required","reopened"].includes(status)) out.push("in_progress","awaiting_customer","awaiting_hardware","site_visit_required","resolved");
 }
 if(verifier && status==="resolved") out.push("closed","reopened");
 if((verifier||reopener) && ["closed","resolved"].includes(status)) out.push("reopened");
 return [...new Set(out)];
}
export function supportUpdateError(status:string, remarks:string, next:string, followup:string) {
 if(!remarks.trim()) return "Describe the action or resolution.";
 if(["awaiting_customer","awaiting_hardware","site_visit_required"].includes(status) && (!next.trim() || !followup)) return "Add the pending reason, next action and follow-up date.";
 return null;
}
export const openSupport=(r:SupportRequest)=>!["closed","resolved"].includes(r.status);
export function contactDue(p:Pick<OwnedPlant,"contact_cycle_days"|"contact_cycle_start"> & {contact_cycle_monthly?:boolean}, last:string|undefined) {
 if(!p.contact_cycle_days) return "";
 const date=last||p.contact_cycle_start;
 if(!date) return "";
 const d=new Date(date+"T12:00:00Z");if(p.contact_cycle_monthly){const day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+1);const end=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,end));}else d.setUTCDate(d.getUTCDate()+p.contact_cycle_days);return d.toISOString().slice(0,10);
}
export const normalizeCustomer=(s:string)=>s.toUpperCase().replace(/[^A-Z0-9]/g,"");
export const initialAllocations: {engineer:string;plants:string[]}[] = [
 {engineer:"Abhishek Sarangi",plants:["DFPCL DAHEJ","DFPCL K-1","DMSL SRIKAKULAM","DMSL K-8","NOCIL PAWANE","DHARIWAL INFRASTRUCTURE","AARTI R&D","DCM SHRIRAM AJBAPUR","DCM SHRIRAM HARIAWAN","BANAS DAIRY","RASHMI METALIKS","NOVOZYMES","AMOLI ORGANICS"]},
 {engineer:"Chinmaya Kumar Bhoi",plants:["ATUL POLYMER","ATUL APL","ATUL SIGMA BI","ATUL ANAVEN","ATUL COLOR","WELSPUN GANDHIDHAM","BAJAJ MUKAND","LAXMI ORGANIC U#1","LAXMI ORGANIC U#1 UTILITY","GHWR PUMPING STATION","AARTI DRUGS SAYKHA","BAJAJ MUKAND-Demo"]},
 {engineer:"Nitesh Kumar Gond",plants:["CENTRAL UTILITY JSL","MLD PUMPING STATION 5-7 MLD & 30 MLD","MLD PUMPING STATION-15 MLD","JSW DOLVI PP1","JSW DOLVI COP1","JSW DOLVI COP2","JSW DOLVI LCP1234","JSW DOLVI LCP567","PCBL","TOYOTSU RARE VIZAG","NOVONESIS VADA","BMM ISPAT"]}
];
export function matchAllocation(name:string,plants:{id:string;name:string}[]) {
 const n=normalizeCustomer(name);
 const exact=plants.filter(p=>normalizeCustomer(p.name)===n);
 if(exact.length===1) return {id:exact[0]!.id,status:"Matched"};
 return {id:"",status:exact.length>1?"Ambiguous — confirm":"Unmatched — choose existing plant"};
}
/** Suggests a plant for unmatched list names that are a longer or shorter spelling of exactly one plant.
 * A plant that two list names point at is never suggested, and suggestions are never pre-ticked. */
export function suggestAllocations<T extends {source:string;id:string;status:string}>(rows:T[],plants:{id:string;name:string}[]):T[] {
 const close=(name:string)=>{const n=normalizeCustomer(name);const c=plants.filter(p=>{const m=normalizeCustomer(p.name);return m.length>=4&&(n.startsWith(m)||m.startsWith(n));});return c.length===1?c[0]!.id:"";};
 const taken=new Set(rows.filter(r=>r.id).map(r=>r.id));
 const picks=rows.map(r=>r.id?"":close(r.source));
 return rows.map((r,i)=>{const id=picks[i];return id&&!taken.has(id)&&picks.filter(x=>x===id).length===1?{...r,id,status:"Suggested — confirm"}:r;});
}
async function allRows<T>(make:(offset:number)=>PromiseLike<{data:T[]|null;error:{message:string}|null}>) {
 const out:T[]=[];for(let offset=0;;){const r=await make(offset);if(r.error)throw new Error(r.error.message);if(!r.data?.length)break;out.push(...r.data);offset+=r.data.length;}return out;
}
export function useCustomerSupport(uid:string,manager=false) {
 const client=useQueryClient();
 const query=useQuery({queryKey:["customer-support",uid,manager],enabled:!!uid,queryFn:async()=>{
  const [plants,requests,events,comms,history,directory]=await Promise.all([
   allRows<OwnedPlant>(o=>supabase.rpc("technical_customer_plants").range(o,o+499)),
   allRows<SupportRequest>(o=>supabase.from("technical_support_requests").select("*").order("created_at",{ascending:false}).order("id").range(o,o+499)),
   allRows<SupportEvent>(o=>supabase.from("technical_support_events").select("*").order("created_at").order("id").range(o,o+499)),
   allRows<TechnicalComm>(o=>supabase.from("customer_communications").select("*").eq("shared_technical",true).order("comm_date",{ascending:false}).order("id").range(o,o+499)),
   manager?allRows<AllocationHistory>(o=>supabase.from("customer_allocation_history").select("*").order("changed_at",{ascending:false}).order("id").range(o,o+499)):Promise.resolve([] as AllocationHistory[]),
   (async()=>{const r=await supabase.rpc("technical_support_directory");if(r.error)throw r.error;return r.data;})()
  ]);return {plants,requests,events,comms,history,directory};
 }});
 const refresh=async()=>{await Promise.all([client.invalidateQueries({queryKey:["customer-support",uid]}),client.invalidateQueries({queryKey:["support-notifications",uid]}),client.invalidateQueries({queryKey:["execution-field",uid]})]);};
 const create=useMutation({mutationFn:async(input:Database["public"]["Tables"]["technical_support_requests"]["Insert"])=>{
  const prior=await supabase.from("technical_support_requests").select("*").eq("id",input.id).maybeSingle();if(prior.error)throw prior.error;if(prior.data)return prior.data;
  const r=await supabase.from("technical_support_requests").insert(input).select().single();if(r.error)throw r.error;return r.data;
 },onSuccess:refresh});
 const update=useMutation({mutationFn:async(input:Database["public"]["Functions"]["support_action_once"]["Args"])=>{const r=await supabase.rpc("support_action_once",input);if(r.error)throw r.error;return r.data;},onSuccess:refresh});
 const allocate=useMutation({mutationFn:async(input:Database["public"]["Functions"]["allocate_customers"]["Args"])=>{const r=await supabase.rpc("allocate_customers",input);if(r.error)throw r.error;return r.data;},onSuccess:refresh});
 const communication=useMutation({mutationFn:async(p_data:Database["public"]["Functions"]["record_technical_communication"]["Args"]["p_data"])=>{const r=await supabase.rpc("record_technical_communication",{p_data});if(r.error)throw r.error;return r.data;},onSuccess:refresh});
 const completeFollowup=useMutation({mutationFn:async(p_id:string)=>{const r=await supabase.rpc("complete_technical_followup",{p_id});if(r.error)throw r.error;},onSuccess:refresh});
 return {...query,plants:query.data?.plants??[],requests:query.data?.requests??[],events:query.data?.events??[],comms:query.data?.comms??[],history:query.data?.history??[],directory:query.data?.directory??[],refresh,create,update,allocate,communication,completeFollowup};
}
export function technicalWorkEntries(comms:TechnicalComm[],events:SupportEvent[],requests:SupportRequest[]):WorkEntry[] {
 const rows:WorkEntry[]=comms.filter(c=>c.responsible_execution_id).map(c=>({key:`comm:${c.id}`,source:"communication",sourceId:c.id,date:c.comm_date,engineerIds:[c.responsible_execution_id!],plantId:c.plant_id,customer:"",type:c.mode==="phone"?"customer_call":"branch_coordination",planned:c.subject,output:c.discussion_summary,location:c.mode==="site"?"site":"remote",status:"completed",pending:c.customer_comments,next:c.fm_response,lastUpdate:c.updated_at}));
 for(const e of events){const r=requests.find(r=>r.id===e.request_id);if(!r||!e.engineer_id)continue;rows.push({key:`support:${e.id}`,source:"support",sourceId:r.id,date:e.created_at.slice(0,10),engineerIds:[e.engineer_id],plantId:r.plant_id,customer:"",type:"remote_support",planned:e.action,output:e.remarks,location:"remote",status:"completed",pending:["awaiting_customer","awaiting_hardware"].includes(e.status)?e.remarks:"",next:e.next_action,lastUpdate:e.created_at});}return rows;
}
export function useSupportNotifications(uid:string) {
 const client=useQueryClient();const q=useQuery({queryKey:["support-notifications",uid],enabled:!!uid,queryFn:async()=>{const r=await supabase.from("customer_support_notifications").select("*").is("seen_at",null).order("created_at",{ascending:false}).limit(50);if(r.error)throw r.error;return r.data;}});
 useEffect(()=>{if(!uid)return;let timer:ReturnType<typeof setTimeout>|undefined;let subscribed=false;const refresh=()=>{if(timer)clearTimeout(timer);timer=setTimeout(()=>{void client.invalidateQueries({queryKey:["support-notifications",uid]});void client.invalidateQueries({queryKey:["customer-support",uid]});void client.invalidateQueries({queryKey:["execution-field",uid]});},150);};const channel=supabase.channel(`support-alerts-${uid}-${crypto.randomUUID()}`).on("postgres_changes",{event:"INSERT",schema:"public",table:"customer_support_notifications",filter:`user_id=eq.${uid}`},refresh).subscribe(state=>{if(state==="SUBSCRIBED"){if(subscribed)refresh();subscribed=true;}});return()=>{if(timer)clearTimeout(timer);void supabase.removeChannel(channel);};},[uid,client]);
 const seen=async(id:string)=>{const r=await supabase.from("customer_support_notifications").update({seen_at:new Date().toISOString()}).eq("id",id);if(r.error)throw r.error;await client.invalidateQueries({queryKey:["support-notifications",uid]});};return {...q,notes:q.data??[],seen};
}
