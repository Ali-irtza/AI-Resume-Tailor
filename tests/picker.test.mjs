import {test} from 'node:test';import assert from 'node:assert/strict';import {DriveSession,FOLDER_MIME} from '../src/drive.mjs';
function mockPicker(picked){
 const calls={};class View{constructor(type){calls.type=type;}setIncludeFolders(x){calls.folders=x;return this;}setSelectFolderEnabled(x){calls.selectFolders=x;return this;}setMimeTypes(x){calls.mime=x;return this;}setParent(x){calls.parent=x;return this;}}
 class Builder{addView(){return this;}setOAuthToken(x){calls.token=x;return this;}setDeveloperKey(){return this;}setAppId(){return this;}setOrigin(){return this;}setTitle(){return this;}setCallback(cb){this.cb=cb;return this;}build(){return{setVisible:()=>queueMicrotask(()=>this.cb(picked?{action:'picked',docs:[picked]}:{action:'cancel'})),dispose(){}};}}
 globalThis.google={picker:{DocsView:View,PickerBuilder:Builder,ViewId:{FOLDERS:'folders',DOCS:'docs'},Action:{PICKED:'picked',CANCEL:'cancel'}}};globalThis.location={origin:'https://test.invalid'};return calls;
}
const config={googlePickerKey:'public-test-key',googleProjectNumber:'1234'};
const root={id:'projectIdentifier',name:'AI Resume Tailor',mimeType:FOLDER_MIME};const resume={id:'resumeIdentifier',name:'Resume',mimeType:FOLDER_MIME,parents:[root.id]};
function session(fetch){const s=new DriveSession(fetch);s.token='fake-token';s.expires=Date.now()+60000;return s;}
test('Resume chooser starts inside the selected project and validates the parent',async()=>{
 const calls=mockPicker({id:resume.id,name:resume.name});const s=session(async()=>new Response(JSON.stringify(resume)));s.project=root;await s.choose(config,'resume');assert.equal(calls.parent,root.id);assert.equal(calls.folders,true);assert.equal(s.resume.id,resume.id);delete globalThis.google;delete globalThis.location;
});
test('DOCX chooser starts inside Resume and never requests all-file permission',async()=>{
 const calls=mockPicker({id:'documentIdentifier',name:'cv.docx'});const s=session();s.project=root;s.resume=resume;const selected=await s.choose(config,'file');assert.equal(selected.id,'documentIdentifier');assert.equal(calls.parent,resume.id);assert.match(calls.mime,/wordprocessingml/);assert.equal(calls.selectFolders,false);delete globalThis.google;delete globalThis.location;
});
test('cancelled chooser performs no Drive request or folder change',async()=>{
 mockPicker(null);let requests=0;const s=session(async()=>{requests++;});s.project=root;s.resume=resume;assert.equal(await s.choose(config,'file'),null);assert.equal(s.resume.id,resume.id);assert.equal(requests,0);delete globalThis.google;delete globalThis.location;
});
test('selecting a sibling folder is rejected before any content is requested',async()=>{
 mockPicker({id:'applicationsId',name:'Applications'});let calls=0;const s=session(async()=>{calls++;});s.project=root;await assert.rejects(s.choose(config,'resume'),/Choose Resume only/);assert.equal(calls,0);delete globalThis.google;delete globalThis.location;
});
