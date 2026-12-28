import {test} from 'node:test';import assert from 'node:assert/strict';
import {DriveSession,DOCX_MIME,FOLDER_MIME,DRIVE_SCOPE} from '../src/drive.mjs';
const root={id:'projectIdentifier',name:'AI Resume Tailor',mimeType:FOLDER_MIME,parents:['root']};
const resume={id:'resumeIdentifier',name:'Resume',mimeType:FOLDER_MIME,parents:[root.id]};
const doc={id:'documentIdentifier',name:'Sample.DOCX',mimeType:DOCX_MIME,size:'11',parents:[resume.id]};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
function session(fetch){const s=new DriveSession(fetch);s.token='test-token';s.expires=Date.now()+60000;return s;}
function ready(fetch){const s=session(fetch);s.project=root;s.resume=resume;return s;}
test('Drive access is required for file listing, loading, and saving',async()=>{
 let calls=0;const s=new DriveSession(async()=>{calls++;return json({});});
 await assert.rejects(s.listResumes(),/Connect/);await assert.rejects(s.load(doc.id),/Connect/);await assert.rejects(s.saveCopy(new File(['x'],'cv.docx'),true),/Connect/);assert.equal(calls,0);
});
test('OAuth asks only for drive.file and does not accumulate broad scopes',async()=>{
 let options,request;
 globalThis.google={accounts:{oauth2:{hasGrantedAllScopes:()=>true,initTokenClient:o=>{options=o;return{requestAccessToken:r=>{request=r;o.callback({access_token:'fake-token',expires_in:3600});}};}}}};
 const s=new DriveSession();await s.connect('test-client');assert.equal(options.scope,DRIVE_SCOPE);assert.equal(options.include_granted_scopes,false);assert.equal(request.prompt,'select_account');assert.ok(s.connected);s.disconnect();delete globalThis.google;
});
test('discovery queries only project folder and its Resume child, not sibling contents',async()=>{
 const queries=[];const s=session(async url=>{
  if(url.includes('/projectIdentifier?'))return json(root);
  if(url.includes('/resumeIdentifier?'))return json(resume);
  const q=new URL(url).searchParams.get('q');queries.push(q);
  return json({files:q.includes('in parents')?[resume]:[root]});
 });
 await s.discover();assert.ok(s.ready);assert.equal(queries.length,2);assert.ok(queries[0].includes("name = 'AI Resume Tailor'"));assert.ok(queries[1].includes("'projectIdentifier' in parents"));assert.ok(queries[1].includes("name = 'Resume'"));assert.ok(queries.every(q=>!q.includes('Applications')&&!q.includes('Cover')));
});
test('only direct DOCX children of the selected Resume folder are listed',async()=>{
 let query;const s=ready(async url=>{query=new URL(url).searchParams.get('q');return json({files:[doc,{...doc,id:'otherFolderFile',parents:['applicationsId']},{...doc,id:'pdfIdentifier',name:'cv.pdf',mimeType:'application/pdf'},{...doc,id:'renamedFileId',name:'cv.txt'}]});});
 const files=await s.listResumes();assert.deepEqual(files.map(f=>f.id),[doc.id]);assert.ok(query.includes("'resumeIdentifier' in parents"));assert.ok(query.includes(DOCX_MIME));
});
test('a sibling-folder file or a shortcut is rejected before its bytes are fetched',async()=>{
 for(const meta of [{...doc,parents:['applicationsId']},{...doc,mimeType:'application/vnd.google-apps.shortcut'},{...doc,name:'cv.pdf'}]){
  const calls=[];const s=ready(async url=>{calls.push(url);return json(meta);});await assert.rejects(s.load(doc.id),/directly inside/);assert.equal(calls.length,1);assert.ok(!calls[0].includes('alt=media'));
 }
});
test('only a Resume folder directly inside the selected project is accepted',async()=>{
 for(const meta of [{...resume,parents:['differentRoot']},{...resume,name:'Applications'},{...resume,name:'Cover letter Template'}]){const s=session(async()=>json(meta));s.project=root;await assert.rejects(s.useResume(resume.id),/Resume folder directly/);assert.equal(s.resume,null);}
 const s=session(async()=>json({...resume,name:'Resumes'}));s.project=root;await s.useResume(resume.id);assert.ok(s.ready);
});
test('missing project creation makes only the project and Resume folders',async()=>{
 const writes=[];const s=session(async(url,o={})=>{
  if(o.method==='POST'){const data=JSON.parse(o.body);writes.push(data);return json(data.parents?resume:root);}
  return json({files:[]});
 });await s.createProject();assert.deepEqual(writes.map(x=>x.name),['AI Resume Tailor','Resume']);assert.deepEqual(writes[1].parents,[root.id]);assert.ok(s.ready);
});
test('an existing authorized project is never duplicated',async()=>{
 let writes=0;const s=session(async(url,o={})=>{if(o.method)writes++;return json({files:[root]});});await assert.rejects(s.createProject(),/already exists/);assert.equal(writes,0);
});
test('saving is explicit, creates a new copy in Resume, and never patches or deletes originals',async()=>{
 const writes=[];const s=ready(async(url,o)=>{writes.push({url,o});return json(doc);});const file=new File(['word bytes'],'cv.docx');
 await assert.rejects(s.saveCopy(file),/Confirm/);assert.equal(writes.length,0);await s.saveCopy(file,true);assert.equal(writes.length,1);assert.equal(writes[0].o.method,'POST');assert.ok(writes[0].url.includes('/upload/drive/'));
 const metadata=JSON.parse(await writes[0].o.body.get('metadata').text());assert.deepEqual(metadata.parents,[resume.id]);assert.equal(writes[0].o.headers.Authorization,'Bearer test-token');assert.ok(!writes[0].url.includes('test-token'));
});
test('pagination retains the folder boundary on every request',async()=>{
 const queries=[];const s=ready(async url=>{const p=new URL(url).searchParams;queries.push(p.get('q'));return json(p.has('pageToken')?{files:[{...doc,id:'secondDocumentId'}]}:{files:[doc],nextPageToken:'opaque-cursor'});});
 assert.equal((await s.listResumes()).length,2);assert.equal(queries[0],queries[1]);
});
test('expired tokens and disconnect prevent further reads and clear folder access',async()=>{
 let calls=0;const s=ready(async()=>{calls++;return json({});});s.expires=1;await assert.rejects(s.listResumes(),/Connect/);assert.equal(calls,0);s.disconnect();assert.equal(s.project,null);assert.equal(s.resume,null);
});
test('401 clears the session and separate users never share account tokens',async()=>{
 const a=ready(async()=>json({},401)),b=ready(async()=>json({files:[]}));b.token='other-token';await assert.rejects(a.listResumes(),/expired/);assert.equal(a.token,'');assert.equal(b.token,'other-token');assert.ok(b.ready);
});
test('a response from a disconnected session cannot reinstate stale folder access',async()=>{
 let resolve;const s=session(()=>new Promise(r=>{resolve=r;}));const pending=s.useProject(root.id);s.disconnect();resolve(json(root));await assert.rejects(pending,/session ended/);assert.equal(s.project,null);
});
