function credentials(session){if(!session.ready)throw new Error('Reconnect Drive before continuing.');return{headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.token}`},context:{projectId:session.project.id,resumeId:session.resume.id,...(session.letterFolder?{templateFolderId:session.letterFolder.id}:{})}};}
export async function askAI(session,action,data,signal){
 const auth=credentials(session);const response=await fetch('/api/ai',{method:'POST',headers:auth.headers,body:JSON.stringify({action,...data,consent:true,context:auth.context}),signal});
 let payload;try{payload=await response.json();}catch{throw new Error('Analysis service is unavailable. No changes were applied.');}
 if(!response.ok)throw new Error(payload.error||'Analysis failed.');return payload;
}
export async function convertPdf(session,blob,pages,signal){
 const {toBase64}=await import('./docx-edit.mjs'),auth=credentials(session);
 const response=await fetch('/api/convert',{method:'POST',headers:auth.headers,body:JSON.stringify({docx:await toBase64(blob),maxPages:Number(pages),consent:true,context:auth.context}),signal});
 const payload=await response.json();if(!response.ok)throw new Error(payload.error||'PDF conversion failed.');
 if(!Number.isInteger(payload.pages)||typeof payload.pdf!=='string')throw new Error('Invalid PDF conversion response.');
 return{blob:new Blob([Uint8Array.from(atob(payload.pdf),c=>c.charCodeAt(0))],{type:'application/pdf'}),pages:payload.pages,fits:payload.pages<=Number(pages)};
}
