import {test} from 'node:test';import assert from 'node:assert/strict';
import {DriveSession,DOCX_MIME,defaultResume} from '../src/drive.mjs';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
const connected=fetch=>{const s=new DriveSession(fetch);s.token='test-token';s.expires=Date.now()+60000;return s;};
test('Drive save requires explicit confirmation and does no implicit writes',async()=>{
 let calls=0;const s=connected(async()=>{calls++;return json({});});
 await assert.rejects(s.saveDefault(new File(['x'],'cv.docx')),/Confirm/);assert.equal(calls,0);
});
test('new default is a new file; old bytes are not overwritten or deleted',async()=>{
 const calls=[];
 const s=connected(async(url,options={})=>{calls.push({url,options});
  if(url.includes('upload/drive'))return json({id:'newFileIdentifier',name:'cv.docx'});
  if(options.method==='PATCH')return json({id:'oldFileIdentifier'});
  if(url.includes('resumeTailorFolder'))return json({files:[{id:'folderIdentifier'}]});
  return json({files:[{id:'oldFileIdentifier',name:'old.docx',mimeType:DOCX_MIME,appProperties:{resumeTailor:'source',isDefault:'true'}}]});
 });
 await s.saveDefault(new File(['word bytes'],'cv.docx',{type:DOCX_MIME}),true);
 assert.equal(calls.filter(c=>c.options.method==='POST').length,1);
 assert.equal(calls.filter(c=>c.options.method==='PATCH').length,1);
 assert.ok(!calls.some(c=>c.options.method==='DELETE'));
 const patch=calls.find(c=>c.options.method==='PATCH');assert.deepEqual(JSON.parse(patch.options.body),{appProperties:{resumeTailor:'source',isDefault:'false'}});
 assert.ok(calls.every(c=>c.options.headers.Authorization==='Bearer test-token'));
 assert.ok(calls.every(c=>!c.url.includes('test-token')));
});
test('Drive session expiry fails before sending a request',async()=>{
 let calls=0;const s=connected(async()=>{calls++;});s.expires=1;
 await assert.rejects(s.list(),/Reconnect/);assert.equal(calls,0);assert.equal(s.token,'');
});
test('different visitors have independent Drive sessions',async()=>{
 const headers=[];const f=async(url,o)=>{headers.push(o.headers.Authorization);return json({files:[]});};
 const a=connected(f),b=connected(f);b.token='other-account';await a.list();await b.list();a.disconnect();
 assert.deepEqual(headers,['Bearer test-token','Bearer other-account']);assert.equal(b.token,'other-account');
});
test('invalid file IDs and non-Word Drive files cannot enter the upload flow',async()=>{
 const s=connected(async()=>json({mimeType:'application/pdf',size:'50'}));
 await assert.rejects(s.load('../secret'),/Invalid/);await assert.rejects(s.load('validIdentifier'),/DOCX/);
});
test('newest default is selected after an interrupted metadata change',()=>{
 const a={id:'old',appProperties:{isDefault:'true'},createdTime:'2025-01-01'},b={id:'new',appProperties:{isDefault:'true'},createdTime:'2026-01-01'};
 assert.equal(defaultResume([a,b]).id,'new');assert.equal(defaultResume([]),null);
});
test('failed old-default demotion reports partial success and preserves the newly saved copy',async()=>{
 const s=connected(async(url,o={})=>{
  if(url.includes('upload/drive'))return json({id:'newFileIdentifier'});
  if(o.method==='PATCH')return json({},503);
  if(url.includes('resumeTailorFolder'))return json({files:[{id:'folderIdentifier'}]});
  return json({files:[{id:'oldFileIdentifier',mimeType:DOCX_MIME,appProperties:{isDefault:'true'}}]});
 });
 const result=await s.saveDefault(new File(['word'],'cv.docx'),true);assert.equal(result.file.id,'newFileIdentifier');assert.match(result.warning,/previous default/);
});
