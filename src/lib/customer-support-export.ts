import { csvText } from "./execution-field-export";
export async function exportCustomerRows(rows:(string|number)[][],name:string,excel:boolean) {
 let blob:Blob;
 if(excel){const {default:write}=await import("write-excel-file/browser");blob=await write(rows.map((row,i)=>row.map(value=>({value,...(i===0?{fontWeight:"bold" as const,backgroundColor:"#182C54",textColor:"#FFFFFF"}:{})})))).toBlob();}
 else blob=new Blob([csvText(rows)],{type:"text/csv;charset=utf-8"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`${name}.${excel?"xlsx":"csv"}`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
