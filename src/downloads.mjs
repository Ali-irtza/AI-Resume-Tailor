export function downloadBlob(blob,name) {
 const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function draftRecord(role,company,score) {
 // Escape spreadsheet formulas, quotes and line breaks. No contact details or job URL.
 const cell=x=>'"'+String(x??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""').replace(/[\r\n]/g,' ')+'"';
 return new Blob(['Role,Company,Status,Keyword coverage\n'+[role,company,'Draft - not sent',score===null?'Not measured':score+'%'].map(cell).join(',')+'\n'],{type:'text/csv;charset=utf-8'});
}
