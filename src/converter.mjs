export function decodeDocument(text,type){
 const bytes=Uint8Array.from(atob(text),c=>c.charCodeAt(0));return new Blob([bytes],{type});
}
export async function convertTemplate(source,blocks,maxPages,signal){
 if(![1,2].includes(Number(maxPages)))throw new Error('Choose a one-page or two-page resume first.');
 const response=await fetch('/api/convert',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({source:source.filter(b=>b.included),blocks,maxPages:Number(maxPages)}),signal});
 let data;try{data=await response.json();}catch{throw new Error('The template converter is unavailable. Please try again.');}
 if(!response.ok)throw new Error(data.error||'The template converter could not prepare this draft.');
 if(!Number.isInteger(data.pages)||data.pages<1||typeof data.pdf!=='string'||typeof data.docx!=='string')throw new Error('Invalid converter response. No draft was applied.');
 return{blob:decodeDocument(data.pdf,'application/pdf'),docx:decodeDocument(data.docx,'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),pages:data.pages,fits:data.pages<=Number(maxPages),maxPages:Number(maxPages)};
}
