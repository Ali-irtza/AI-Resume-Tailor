import {test} from 'node:test';import assert from 'node:assert/strict';
import {validateDocxZip,extractResume} from '../src/files.mjs';
import {makeDocx,documentBlocks,draftRecord,wrapText} from '../src/documents.mjs';
import {RESUME} from '../src/examples.mjs';import {parseResume} from '../src/core.mjs';
test('generated DOCX has valid bounded archive and round-trips native paragraph text',async()=>{
 const blocks=parseResume(RESUME);const blob=await makeDocx(blocks);const arrayBuffer=await blob.arrayBuffer();
 assert.ok(validateDocxZip(arrayBuffer));
 const file={name:'resume.docx',size:blob.size,arrayBuffer:async()=>arrayBuffer};
 const extracted=await extractResume(file);
 for(const block of documentBlocks(blocks))assert.ok(extracted.includes(block.text),block.id);
});
test('invalid archive, fake DOCX, unknown extension and huge files rejected',async()=>{
 assert.throws(()=>validateDocxZip(new ArrayBuffer(0)));
 for(const f of [{name:'cv.docx',size:9,arrayBuffer:async()=>new TextEncoder().encode('not-a-zip').buffer},{name:'cv.exe',size:10,arrayBuffer:async()=>new ArrayBuffer(10)},{name:'cv.pdf',size:5000001,arrayBuffer:async()=>{throw Error('Should never read oversized bytes');}}])await assert.rejects(extractResume(f));
});
test('UTF-8 TXT imports and invalid encoding fails',async()=>{
 const bytes=new TextEncoder().encode(RESUME);
 assert.equal(await extractResume({name:'CV.TXT',size:bytes.length,arrayBuffer:async()=>bytes.buffer}),RESUME);
 await assert.rejects(extractResume({name:'bad.txt',size:2,arrayBuffer:async()=>new Uint8Array([255,254]).buffer}));
});
test('tracker is a draft and spreadsheet formula strings are escaped',async()=>{
 const text=await draftRecord('=DANGER()','@bad',54).text();assert.ok(text.includes('Draft - not sent'));assert.ok(text.includes("'=DANGER()"));assert.ok(text.includes("'@bad"));
});
test('long tokens wrap inside the page width instead of clipping',()=>{
 const font={widthOfTextAtSize:text=>text.length*5};const lines=wrapText('x'.repeat(100),font,10,50);
 assert.ok(lines.every(l=>font.widthOfTextAtSize(l)<=50));assert.equal(lines.join(''),'x'.repeat(100));
});
