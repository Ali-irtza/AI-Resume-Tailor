import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import {validateDocxZip} from '../src/files.mjs';
const data=await readFile(new URL('../public/examples/fictional-resume.docx',import.meta.url));const template=data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
function directory(buffer){const v=new DataView(buffer);for(let p=0;p<v.byteLength-46;p++)if(v.getUint32(p,true)===0x02014b50)return p;throw Error('No directory');}
test('encrypted DOCX directory flags are rejected',()=>{const b=template.slice(0),v=new DataView(b),p=directory(b);v.setUint16(p+8,v.getUint16(p+8,true)|1,true);assert.throws(()=>validateDocxZip(b));});
test('oversized declared uncompressed data is rejected before parsing',()=>{const b=template.slice(0),v=new DataView(b);v.setUint32(directory(b)+24,21_000_000,true);assert.throws(()=>validateDocxZip(b));});
test('excessive archive entry counts are rejected',()=>{const b=template.slice(0),v=new DataView(b);let e=-1;for(let i=b.byteLength-22;i>=0;i--)if(v.getUint32(i,true)===0x06054b50){e=i;break;}v.setUint16(e+10,513,true);assert.throws(()=>validateDocxZip(b));});
test('truncated ZIP footer is rejected',()=>assert.throws(()=>validateDocxZip(template.slice(0,-30))));
