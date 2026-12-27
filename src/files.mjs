export const MAX_FILE_BYTES=5_000_000;
export function validateDocxZip(buffer) {
 const view=new DataView(buffer); if(view.byteLength<22||view.getUint32(0,true)!==0x04034b50)throw new Error('This is not a valid DOCX archive.');
 let eocd=-1;
 for(let i=view.byteLength-22;i>=Math.max(0,view.byteLength-65557);i--)if(view.getUint32(i,true)===0x06054b50){eocd=i;break;}
 if(eocd<0)throw new Error('DOCX archive is incomplete.');
 const count=view.getUint16(eocd+10,true),size=view.getUint32(eocd+12,true);let pos=view.getUint32(eocd+16,true),total=0,document=false;
 if(count>512||count===0||pos+size>eocd||size===0xffffffff)throw new Error('DOCX archive exceeds safe limits.');
 for(let i=0;i<count;i++) {
  if(pos+46>eocd||view.getUint32(pos,true)!==0x02014b50)throw new Error('Invalid DOCX directory.');
  const flags=view.getUint16(pos+8,true),bytes=view.getUint32(pos+24,true),nameLen=view.getUint16(pos+28,true),extra=view.getUint16(pos+30,true),comment=view.getUint16(pos+32,true);
  if(pos+46+nameLen+extra+comment>eocd)throw new Error('Invalid DOCX directory bounds.');
  const name=new TextDecoder().decode(new Uint8Array(buffer,pos+46,nameLen));
  total+=bytes;
  if(flags&1||bytes===0xffffffff||total>20_000_000||name.includes('..')||/vbaProject/i.test(name))throw new Error('Encrypted, macro-enabled or oversized DOCX files are not supported.');
  if(name==='word/document.xml')document=true;
  pos+=46+nameLen+extra+comment;
 }
 if(!document)throw new Error('Archive does not contain a Word document.');
 return true;
}
export async function extractResume(file) {
 if(!file||!file.size||file.size>MAX_FILE_BYTES)throw new Error('Choose a nonempty PDF, DOCX or TXT file of at most 5 MB.');
 const extension=file.name.split('.').at(-1).toLowerCase();const buffer=await file.arrayBuffer();let text='';
 if(extension==='txt') {
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(buffer);}catch{throw new Error('Text files must use UTF-8 encoding.');}
 } else if(extension==='docx') {
  validateDocxZip(buffer);
  try {
   const {default:mammoth}=await import('mammoth/mammoth.browser.js');
   if(typeof DOMParser==='undefined')text=(await mammoth.extractRawText({arrayBuffer:buffer})).value;
   else {
    // Preserve native list markers while extracting plain text, never rendered HTML.
    // Images are replaced with inert data URLs before parsing the detached document.
    const converted=await mammoth.convertToHtml({arrayBuffer:buffer},{convertImage:mammoth.images.imgElement(async()=>({src:'data:,'}))});
    const root=new DOMParser().parseFromString(converted.value,'text/html');
    text=[...root.querySelectorAll('p,li,h1,h2,h3,h4,h5,h6')]
     .filter(node=>node.tagName==='LI'||!node.closest('li'))
     .map(node=>{
      const copy=node.cloneNode(true);copy.querySelectorAll('ul,ol').forEach(x=>x.remove());
      copy.querySelectorAll('br').forEach(x=>x.replaceWith('\n'));
      return (node.tagName==='LI'?'- ':'')+copy.textContent;
     }).join('\n');
   }
  }
  catch{throw new Error('Could not read this DOCX. Try an unencrypted Word document or paste its text.');}
 } else if(extension==='pdf') {
  if(new TextDecoder().decode(buffer.slice(0,5))!=='%PDF-')throw new Error('This is not a valid PDF file.');
  const { getDocument,GlobalWorkerOptions }=await import('pdfjs-dist/build/pdf.mjs');
  GlobalWorkerOptions.workerSrc=(await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  const task=getDocument({data:new Uint8Array(buffer),isEvalSupported:false,useSystemFonts:false,disableFontFace:true});
  let pdf;
  try {
   pdf=await task.promise;
   if(pdf.numPages>10)throw new Error('Use a resume of at most 10 pages.');
   for(let i=1;i<=pdf.numPages;i++) {
    const page=await pdf.getPage(i);const content=await page.getTextContent();let y=null;
    for(const item of content.items) {
     if(!('str' in item))continue;
     const nextY=Math.round(item.transform[5]);if(y!==null&&Math.abs(y-nextY)>3)text+='\n';
     text+=item.str+(item.hasEOL?'\n':' ');y=nextY;
     if(text.length>30000)throw new Error('Extracted text exceeds the 30,000 character limit.');
    }
    text+='\n';
   }
  }catch(error){throw new Error(error.name==='PasswordException'?'Unlock the PDF locally before uploading it.':error.message||'Could not read this PDF.');}
  finally{if(pdf)await pdf.destroy();else await task.destroy();}
  if(text.trim().length<50)throw new Error('No usable text found. Scanned/image PDFs need OCR first; use DOCX or paste verified text.');
 } else throw new Error('Supported files: PDF, DOCX and UTF-8 TXT.');
 if(text.length>30000)throw new Error('Extracted text exceeds the 30,000 character limit.');
 return text;
}
