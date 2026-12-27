export const MAX_FILE_BYTES=2_000_000;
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
 if(!file||!file.size||file.size>MAX_FILE_BYTES)throw new Error('Choose a nonempty DOCX file of at most 2 MB.');
 if(file.name.split('.').at(-1).toLowerCase()!=='docx')throw new Error('Upload a DOCX Word document. PDF and TXT inputs are not supported.');
 const buffer=await file.arrayBuffer();validateDocxZip(buffer);
 const {default:mammoth}=await import('mammoth/mammoth.browser.js');
 let text;
 try {
  if(typeof DOMParser==='undefined')text=(await mammoth.extractRawText({arrayBuffer:buffer})).value;
  else {
   const converted=await mammoth.convertToHtml({arrayBuffer:buffer},{convertImage:mammoth.images.imgElement(async()=>({src:'data:,'}))});
   const root=new DOMParser().parseFromString(converted.value,'text/html');
   text=[...root.querySelectorAll('p,li,h1,h2,h3,h4,h5,h6')].filter(n=>n.tagName==='LI'||!n.closest('li')).map(n=>{const c=n.cloneNode(true);c.querySelectorAll('ul,ol').forEach(x=>x.remove());c.querySelectorAll('br').forEach(x=>x.replaceWith(' '));return(n.tagName==='LI'?'- ':'')+c.textContent.replace(/\s+/g,' ').trim();}).join('\n');
  }
 }catch{throw new Error('Could not read this DOCX. Upload an unencrypted Word resume.');}
 if(text.length>30000)throw new Error('Extracted text exceeds 30,000 characters.');
 if(text.trim().length<50)throw new Error('This DOCX has too little readable text.');
 return text;
}
