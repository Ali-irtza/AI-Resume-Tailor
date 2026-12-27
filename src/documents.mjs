import { Document,Packer,Paragraph,TextRun,HeadingLevel } from 'docx';
import { PDFDocument,rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
let fontBytes,boldBytes;
const content = block => block.kind==='bullet'?block.text.replace(/^[•●▪◦*\-]\s+/,''):block.text;
export function documentBlocks(blocks) { return blocks.map(b=>({...b,text:content(b)})); }
export async function makeDocx(blocks,title='Tailored resume') {
 const paragraphs=documentBlocks(blocks).map(b=>new Paragraph({
  children:b.text.split('\n').map((line,i)=>new TextRun({text:line,break:i?1:undefined,font:'Noto Sans',size:b.kind==='name'?36:b.kind==='heading'?23:b.kind==='contact'?18:21,bold:['name','heading','entry'].includes(b.kind),color:'111111'})),
  heading:b.kind==='heading'?HeadingLevel.HEADING_1:undefined,
  bullet:b.kind==='bullet'?{level:0}:undefined,
  keepNext:['heading','entry','name'].includes(b.kind),
  spacing:{before:b.kind==='heading'?170:0,after:b.kind==='heading'?70:55,line:255},
 }));
 const doc=new Document({creator:'AI Resume Tailor',title,description:'Evidence-preserving, single-column resume document',
  styles:{default:{document:{run:{font:'Noto Sans',size:21,color:'111111'}}}},
  sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:960,bottom:960,left:960,right:960}}},children:paragraphs}]});
 return Packer.toBlob(doc);
}
export function wrapText(text,font,size,width) {
 const lines=[];
 for(const paragraph of text.split('\n')) {
  let line='';
  for(const word of paragraph.split(/\s+/)) {
   if(!word)continue;
   if(font.widthOfTextAtSize((line?line+' ':'')+word,size)<=width){line+=(line?' ':'')+word;continue;}
   if(line){lines.push(line);line='';}
   if(font.widthOfTextAtSize(word,size)<=width){line=word;continue;}
   for(const char of word) {
    if(font.widthOfTextAtSize(line+char,size)>width){lines.push(line);line=char;}else line+=char;
   }
  }
  lines.push(line);
 }
 return lines;
}
export async function makePdf(blocks,title='Tailored resume') {
 if(!fontBytes){const response=await fetch('/fonts/NotoSans-Regular.ttf');if(!response.ok)throw new Error('Could not load the document font. Please retry.');fontBytes=await response.arrayBuffer();}
 if(!boldBytes){const response=await fetch('/fonts/NotoSans-Bold.ttf');if(!response.ok)throw new Error('Could not load the document font. Please retry.');boldBytes=await response.arrayBuffer();}
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
 const regular=await pdf.embedFont(fontBytes,{subset:true}),bold=await pdf.embedFont(boldBytes,{subset:true});const supported=new Set(regular.getCharacterSet());
 for(const b of blocks)for(const c of b.text)if(c!=='\n'&&c!=='\t'&&!supported.has(c.codePointAt(0)))throw new Error('Some characters are not supported by the PDF font. DOCX export preserves them; use DOCX or a supported Latin-script resume for PDF.');
 pdf.setTitle(title);pdf.setAuthor('');pdf.setCreator('AI Resume Tailor');pdf.setProducer('AI Resume Tailor');
 let page=pdf.addPage([595.28,841.89]),y=771.89;
 const newPage=()=>{page=pdf.addPage([595.28,841.89]);y=771.89;};
 const clean=documentBlocks(blocks);
 for(let i=0;i<clean.length;i++) {
  const b=clean[i];const size=b.kind==='name'?20:b.kind==='heading'?11.5:b.kind==='contact'?9:10.5;
  const font=['name','heading','entry'].includes(b.kind)?bold:regular;
  const indent=b.kind==='bullet'?12:0;const lineHeight=size*1.35;
  const lines=wrapText(b.text,font,size,495.28-indent);
  const before=b.kind==='heading'?13:0;
  const keep=['heading','entry','name'].includes(b.kind)?22:0;
  if(y-before-Math.min(lines.length*lineHeight,650)-keep<50)newPage();
  y-=before;
  for(let j=0;j<lines.length;j++) {
   if(y-lineHeight<50)newPage();
   if(b.kind==='bullet'&&j===0)page.drawText('•',{x:50,y,size,font,color:rgb(.05,.05,.05)});
   page.drawText(lines[j],{x:50+indent,y,size,font,color:rgb(.05,.05,.05)});y-=lineHeight;
  }
  y-=b.kind==='heading'?4:5;
 }
 return {blob:new Blob([await pdf.save()],{type:'application/pdf'}),pages:pdf.getPageCount()};
}
export {downloadBlob,draftRecord} from './downloads.mjs';
