import { describe, expect, it } from "vitest";
import { contactDue, initialAllocations, matchAllocation, suggestAllocations, nextSupportStatuses, supportUpdateError, technicalWorkEntries, plantSpocAllocation, type OwnedPlant, type TechnicalComm, type SupportEvent, type SupportRequest } from "../customer-support";
describe("Independent customer ownership and contact cycles",()=>{
 it("assigns the exact edited plant without changing backup or contact settings",()=>{
  const p={id:"plant-123",name:"Similar spelling",execution_spoc_id:"old",execution_backup_id:"backup",backup_from:"2026-12-01",backup_to:"2026-12-31",contact_cycle_days:15,contact_cycle_monthly:false,engineer_id:"cs"} as OwnedPlant;
  expect(plantSpocAllocation(p,"selected-id")).toEqual({plant_id:"plant-123",engineer_id:"selected-id",backup_id:"backup",backup_from:"2026-12-01",backup_to:"2026-12-31",cycle_days:"15",cycle_monthly:false});
  expect(p.engineer_id).toBe("cs");
 });
 it("allows explicit unassignment while retaining the monthly contact cycle",()=>{
  const p={id:"plant",execution_backup_id:null,backup_from:null,backup_to:null,contact_cycle_days:30,contact_cycle_monthly:true} as OwnedPlant;
  expect(plantSpocAllocation(p,"")).toEqual({plant_id:"plant",engineer_id:"",backup_id:"",backup_from:"",backup_to:"",cycle_days:"30",cycle_monthly:true});
 });
 it("previews all 37 allocations without creating unmatched plants",()=>{expect(initialAllocations.flatMap(x=>x.plants)).toHaveLength(37);expect(matchAllocation("AMOLI ORGANICS",[]).id).toBe("");});
 it("matches only unambiguous existing names, ignoring case and spacing",()=>{expect(matchAllocation("JSW DOLVI PP1",[{id:"one",name:"JSW DOLVI  PP1"}]).id).toBe("one");expect(matchAllocation("BAJAJ MUKAND",[{id:"one",name:"BAJAJ MUKAND"},{id:"two",name:"Bajaj Mukand"}]).id).toBe("");});
 it("suggests a close spelling for one list name but never one plant for two names",()=>{const plants=[{id:"n",name:"NOCIL"},{id:"m",name:"MLD PUMPING STATION"}];const rows=suggestAllocations([{source:"NOCIL PAWANE",id:"",status:"Unmatched"},{source:"MLD PUMPING STATION-15 MLD",id:"",status:"Unmatched"},{source:"MLD PUMPING STATION 5-7 MLD & 30 MLD",id:"",status:"Unmatched"},{source:"AMOLI ORGANICS",id:"",status:"Unmatched"}],plants);expect(rows.map(r=>r.id)).toEqual(["n","","",""]);expect(rows[0]?.status).toBe("Suggested — confirm");});
 it("keeps similar MLD plants unmatched instead of assigning them to one record",()=>{expect(matchAllocation("MLD PUMPING STATION-15 MLD",[{id:"one",name:"MLD PUMPING STATION"}]).id).toBe("");});
 it("uses independent plant contact intervals and preserves as-required customers",()=>{expect(contactDue({contact_cycle_days:7,contact_cycle_start:"2026-12-01"},"2026-12-25")).toBe("2027-01-01");expect(contactDue({contact_cycle_days:15,contact_cycle_start:"2026-12-01"},undefined)).toBe("2026-12-16");expect(contactDue({contact_cycle_days:null,contact_cycle_start:"2026-12-01"},"2026-12-25")).toBe("");});
 it("uses calendar months and clamps month-end dates",()=>{expect(contactDue({contact_cycle_days:30,contact_cycle_start:"2026-01-31",contact_cycle_monthly:true},undefined)).toBe("2026-02-28");expect(contactDue({contact_cycle_days:30,contact_cycle_start:"2028-01-31",contact_cycle_monthly:true},undefined)).toBe("2028-02-29");});
});
describe("Technical support lifecycle",()=>{
 it("requires acknowledgment before progressing a new request",()=>{expect(nextSupportStatuses("new",true,false)).toEqual(["new","acknowledged"]);});
 it("requires external-dependency reasons, next actions and follow-up dates",()=>{expect(supportUpdateError("awaiting_hardware","Parts ordered","","")).not.toBeNull();expect(supportUpdateError("awaiting_hardware","Parts ordered","Check dispatch","2026-12-30")).toBeNull();});
 it("keeps verification separate from execution resolution",()=>{expect(nextSupportStatuses("resolved",true,false)).not.toContain("closed");expect(nextSupportStatuses("resolved",false,true)).toContain("closed");expect(nextSupportStatuses("closed",false,true)).toContain("reopened");});
 it("allows requester reopening without granting independent closure",()=>{expect(nextSupportStatuses("resolved",true,false,true)).not.toContain("closed");expect(nextSupportStatuses("closed",true,false,true)).toContain("reopened");});
 it("requires actual resolution description",()=>{expect(supportUpdateError("resolved"," ","","")).not.toBeNull();});
});
describe("Linked daily work",()=>{
 it("reuses communication and support records with stable source IDs",()=>{
 const c={id:"c1",responsible_execution_id:"e1",plant_id:"p1",comm_date:"2026-12-25",mode:"phone",subject:"Contact",discussion_summary:"Connected",customer_comments:"",fm_response:"Verify",updated_at:"2026-12-25T12:00:00Z"} as TechnicalComm;
 const e={id:"e1",request_id:"r1",engineer_id:"e1",created_at:"2026-12-25T12:00:00Z",action:"Remote support",remarks:"Gateway restarted",next_action:"Verify",status:"resolved"} as SupportEvent;
 const r={id:"r1",plant_id:"p1",status:"resolved"} as SupportRequest;
 const rows=technicalWorkEntries([c],[e],[r]);expect(rows.map(x=>x.key)).toEqual(["comm:c1","support:e1"]);expect(rows.map(x=>x.source)).toEqual(["communication","support"]);expect(r.status).toBe("resolved");
 });
 it("does not give unrelated CS actions an Execution identity",()=>{expect(technicalWorkEntries([{responsible_execution_id:null} as TechnicalComm],[],[])).toEqual([]);});
});
