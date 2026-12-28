import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {validateWordFile,validateDocxZip,readDocx} from '../src/files.mjs';
test('only nonempty DOCX inputs within size limits are accepted',()=>{
 for(const file of [{name:'cv.pdf',size:20},{name:'cv.doc',size:20},{name:'cv.txt',size:20},{name:'cv.docx.pdf',size:20},{name:'cv.docx',size:0},{name:'cv.docx',size:2000001}])assert.throws(()=>validateWordFile(file));
 assert.doesNotThrow(()=>validateWordFile({name:'CV.DOCX',size:123}));
});
test('unsupported files fail before their bytes are read',async()=>{
 for(const name of ['cv.pdf','cv.doc','cv.txt']){let read=false;await assert.rejects(readDocx({name,size:50,arrayBuffer:async()=>{read=true;return new ArrayBuffer(50);}}));assert.equal(read,false);}
});
test('a renamed PDF cannot pass Word archive validation',async()=>{
 const data=new TextEncoder().encode('%PDF-not-a-docx').buffer;await assert.rejects(readDocx({name:'renamed.docx',size:data.byteLength,arrayBuffer:async()=>data}),/DOCX archive/);
});
test('the fictional DOCX fixture is a valid bounded archive',async()=>{
 const data=await readFile(new URL('../public/examples/fictional-resume.docx',import.meta.url));assert.ok(validateDocxZip(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)));
});
