import {parseWordXml,validateDocxZip} from './files.mjs';
const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const tokenize=text=>text.match(/\s+|\S+/gu)||[];
export function alignTokens(oldText,newText){
 const a=tokenize(oldText),b=tokenize(newText);if(a.length>1000||b.length>1000)throw new Error('This paragraph is too long for safe inline formatting. Edit it in Word.');
 const width=b.length+1,grid=new Uint16Array((a.length+1)*width);
 for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)grid[i*width+j]=a[i]===b[j]?grid[(i+1)*width+j+1]+1:Math.max(grid[(i+1)*width+j],grid[i*width+j+1]);
 const map=Array(b.length).fill(null);let i=0,j=0;
 while(i<a.length&&j<b.length){if(a[i]===b[j]){map[j++]=i++;}else if(grid[(i+1)*width+j]>=grid[i*width+j+1])i++;else j++;}
 return{oldTokens:a,newTokens:b,map};
}
function textWithStyles(paragraph){
 const pieces=[];
 for(const run of paragraph.getElementsByTagNameNS(W,'r')){
  const props=[...run.children].find(n=>n.localName==='rPr'),style=props?new XMLSerializer().serializeToString(props):'';let text='';
  for(const node of run.children){if(node.localName==='t')text+=node.textContent;else if(node.localName==='tab')text+='\t';else if(['br','cr'].includes(node.localName))text+='\n';}
  if(text)pieces.push({text,style});
 }
 return pieces;
}
export function styledReplacement(pieces,newText){
 const full=pieces.map(p=>p.text).join(''),old=full.trim(),leading=full.indexOf(old),aligned=alignTokens(old,newText),positions=[];let offset=Math.max(0,leading);
 for(const token of aligned.oldTokens){positions.push(offset);offset+=token.length;}
 const spans=[];offset=0;for(const piece of pieces){spans.push({...piece,start:offset,end:offset+piece.text.length});offset+=piece.text.length;}
 const styleAt=index=>spans.find(s=>index>=s.start&&index<s.end)?.style||'';
 const inherited=aligned.map.map(n=>n===null?null:styleAt(positions[n]));
 const fallback=[...pieces].sort((a,b)=>b.text.length-a.text.length)[0]?.style||'';
 return aligned.newTokens.map((text,index)=>{let style=inherited[index];if(style===null){let next=index+1;while(next<inherited.length&&inherited[next]===null)next++;let prev=index-1;while(prev>=0&&inherited[prev]===null)prev--;style=next<inherited.length?inherited[next]:prev>=0?inherited[prev]:fallback;}return{text,style};});
}
function element(doc,name){return doc.createElementNS(W,'w:'+name);}
function replaceParagraph(doc,p,newText){
 const pieces=styledReplacement(textWithStyles(p),newText),before=[...p.children].filter(n=>n.localName==='bookmarkStart'),after=[...p.children].filter(n=>n.localName==='bookmarkEnd');
 for(const node of [...p.childNodes])if(node.nodeType!==1||node.localName!=='pPr')p.removeChild(node);
 before.forEach(n=>p.append(n));
 for(const part of pieces){const r=element(doc,'r');if(part.style){const rp=new DOMParser().parseFromString(part.style,'application/xml').documentElement;r.append(doc.importNode(rp,true));}
  const parts=part.text.split(/(\n|\t)/);for(const text of parts){if(text==='\n')r.append(element(doc,'br'));else if(text==='\t')r.append(element(doc,'tab'));else if(text){const t=element(doc,'t');t.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');t.textContent=text;r.append(t);}}
  p.append(r);
 }
 after.forEach(n=>p.append(n));
}
export function validateFormat(format={}){
 if(format.font&&!['Calibri','Arial','Times New Roman','Georgia','Courier New'].includes(format.font))throw new Error('Unsupported font choice.');
 if(format.scale!==undefined&&(typeof format.scale!=='number'||format.scale<.9||format.scale>1.2))throw new Error('Choose a font scale between 90% and 120%.');
 if(format.margin!==undefined&&(typeof format.margin!=='number'||format.margin<.2||format.margin>1))throw new Error('Choose margins between 0.2 and 1 inch.');
 return format;
}
export async function buildDocx(source,edits={},format={}){
 validateFormat(format);validateDocxZip(source.originalBytes);
 const active=Object.entries(edits).filter(([id,text])=>source.records.find(r=>r.id===id)?.text!==text);
 if(!active.length&&!format.font&&!format.margin&&(!format.scale||format.scale===1))return new Blob([source.originalBytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
 const {default:JSZip}=await import('jszip'),zip=await JSZip.loadAsync(source.originalBytes),xml=await zip.file('word/document.xml').async('string'),styles=await zip.file('word/styles.xml')?.async('string')||'';
 const parsed=parseWordXml(xml,styles),doc=parsed.xmlDocument;
 for(const [id,text] of active){const record=parsed.records.find(r=>r.id===id),p=parsed.paragraphNodes.get(id);if(!record||!p||typeof text!=='string'||!text.trim()||text.length>6000)throw new Error('Invalid paragraph edit.');if(record.complex)throw new Error(`${id} contains a Word field, link or drawing. Edit that paragraph in the original Word file instead.`);replaceParagraph(doc,p,text);}
 if(format.margin)for(const margin of doc.getElementsByTagNameNS(W,'pgMar'))for(const side of ['top','bottom','left','right'])margin.setAttributeNS(W,'w:'+side,String(Math.round(format.margin*1440)));
 if(format.font||format.scale&&format.scale!==1)for(const r of doc.getElementsByTagNameNS(W,'r')){
  let props=[...r.children].find(n=>n.localName==='rPr');if(!props){props=element(doc,'rPr');r.prepend(props);}
  if(format.font){let fonts=[...props.children].find(n=>n.localName==='rFonts');if(!fonts){fonts=element(doc,'rFonts');props.prepend(fonts);}for(const attr of ['ascii','hAnsi','cs','eastAsia'])fonts.setAttributeNS(W,'w:'+attr,format.font);for(const attr of ['asciiTheme','hAnsiTheme','cstheme','eastAsiaTheme'])fonts.removeAttributeNS(W,attr);}
  if(format.scale&&format.scale!==1)for(const size of [...props.getElementsByTagNameNS(W,'sz'),...props.getElementsByTagNameNS(W,'szCs')])size.setAttributeNS(W,'w:val',String(Math.round(Number(size.getAttributeNS(W,'val'))*format.scale)));
 }
 if(format.scale&&format.scale!==1&&styles){const stylesDoc=new DOMParser().parseFromString(styles,'application/xml');for(const size of [...stylesDoc.getElementsByTagNameNS(W,'sz'),...stylesDoc.getElementsByTagNameNS(W,'szCs')])size.setAttributeNS(W,'w:val',String(Math.round(Number(size.getAttributeNS(W,'val'))*format.scale)));zip.file('word/styles.xml',new XMLSerializer().serializeToString(stylesDoc));}
 zip.file('word/document.xml',new XMLSerializer().serializeToString(doc));return zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',compression:'DEFLATE'});
}
export function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export async function toBase64(blob){const bytes=new Uint8Array(await blob.arrayBuffer());let text='';for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(text);}
