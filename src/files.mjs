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
const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
function direct(node,name){return [...node.children].filter(n=>n.namespaceURI===W&&n.localName===name);}
function paragraphText(node){
 let text='';
 function walk(current){
  if(current.nodeType!==1)return;
  if(current.namespaceURI===W){
   if(['drawing','pict','object','del'].includes(current.localName))return;
   if(current.localName==='t'){text+=current.textContent;return;}
   if(current.localName==='tab'){text+='\t';return;}
   if(['br','cr'].includes(current.localName)){text+='\n';return;}
  }
  for(const child of current.childNodes)walk(child);
 }
 walk(node);return text.trim();
}
export function parseWordXml(xml,stylesXml='',Parser=globalThis.DOMParser){
 if(!Parser)throw new Error('Word parsing needs a browser XML parser.');
 if(/<!DOCTYPE|<!ENTITY/i.test(xml+stylesXml))throw new Error('Unsupported Word XML declarations.');
 const parser=new Parser(),doc=parser.parseFromString(xml,'application/xml');
 if(doc.getElementsByTagName('parsererror').length)throw new Error('This Word document contains invalid XML.');
 const body=doc.getElementsByTagNameNS(W,'body')[0];if(!body)throw new Error('This is not a Word document body.');
 const styles=new Map();
 if(stylesXml){const s=parser.parseFromString(stylesXml,'application/xml');if(s.getElementsByTagName('parsererror').length)throw new Error('Invalid Word styles XML.');for(const node of s.getElementsByTagNameNS(W,'style')){const name=direct(node,'name')[0]?.getAttributeNS(W,'val');styles.set(node.getAttributeNS(W,'styleId'),name);}}
 const records=[],paragraphNodes=new Map();let tables=0;
 function container(node,path){
  let p=0,t=0;
  for(const child of node.children){
   if(child.namespaceURI!==W)continue;
   if(child.localName==='p'){
    const location=`${path}/p${++p}`,text=paragraphText(child);if(!text)continue;
    const props=direct(child,'pPr')[0],styleId=props?direct(props,'pStyle')[0]?.getAttributeNS(W,'val')||'Normal':'Normal';
    const id=`P${String(records.length+1).padStart(4,'0')}`;paragraphNodes.set(id,child);
    const complex=['drawing','pict','object','fldChar','instrText','hyperlink'].some(tag=>child.getElementsByTagNameNS(W,tag).length>0);
    records.push({id,text,complex,style:styles.get(styleId)||styleId,styleId,location,list:!!props&&direct(props,'numPr').length>0});
   }else if(child.localName==='tbl'){
    tables++;const table=++t;let row=0;
    for(const tr of direct(child,'tr')){row++;let cell=0;for(const tc of direct(tr,'tc'))container(tc,`${path}/t${table}/r${row}/c${++cell}`);}
   }
  }
 }
 container(body,'body');
 const text=records.map(r=>r.text).join('\n');
 if(text.length>30000||records.length>400)throw new Error('Resume exceeds 30,000 characters or 400 paragraphs.');
 if(text.replace(/\s/g,'').length<50)throw new Error('This DOCX has too little readable text.');
 return{records,text,tables,xmlDocument:doc,paragraphNodes,hasUnparsedShapes:doc.getElementsByTagNameNS(W,'drawing').length>0||doc.getElementsByTagNameNS(W,'pict').length>0};
}
export function validateWordFile(file){
 if(!file||!Number.isFinite(file.size)||!file.size||file.size>MAX_FILE_BYTES)throw new Error('Choose a nonempty DOCX resume of at most 2 MB.');
 if(typeof file.name!=='string'||!/\.docx$/i.test(file.name))throw new Error('Only .docx Word documents are accepted. PDF, DOC, TXT and other inputs are not supported.');
}
export async function readDocx(file){
 validateWordFile(file);const originalBytes=await file.arrayBuffer();validateDocxZip(originalBytes);
 const {default:JSZip}=await import('jszip');let zip;
 try{zip=await JSZip.loadAsync(originalBytes);}catch{throw new Error('Could not read this DOCX archive.');}
 const contents=zip.file('[Content_Types].xml'),document=zip.file('word/document.xml');
 if(!contents||!document)throw new Error('The file is not a complete DOCX Word document.');
 const types=await contents.async('string');
 if(!types.includes('application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml')||/macroEnabled/i.test(types))throw new Error('Only standard, macro-free DOCX documents are accepted.');
 const xml=await document.async('string'),styles=await zip.file('word/styles.xml')?.async('string')||'';
 if(xml.length>2000000||styles.length>2000000)throw new Error('This DOCX structure exceeds supported limits.');
 const result=parseWordXml(xml,styles);
 return{...result,file,originalBytes,filename:file.name,origin:'computer'};
}
