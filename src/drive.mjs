export const DOCX_MIME='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const FOLDER_MIME='application/vnd.google-apps.folder';
export const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.file';
export const PROJECT_NAME='AI Resume Tailor';
const API='https://www.googleapis.com/drive/v3/files';
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{8,200}$/.test(id);
const resumeName=name=>/^(resume|resumes)$/i.test(name||'');
const coverName=name=>/^cover\s*letter\s*templates?$/i.test(name||'');
const quote=value=>String(value).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
const scripts=new Map();
function script(url){
 if(!scripts.has(url))scripts.set(url,new Promise((resolve,reject)=>{
  const element=document.createElement('script');element.src=url;element.async=true;
  element.onload=resolve;element.onerror=()=>{scripts.delete(url);element.remove();reject(new Error('Google connection could not load. Try again.'));};document.head.append(element);
 }));return scripts.get(url);
}
export async function loadGoogleIdentity(){if(!globalThis.google?.accounts?.oauth2)await script('https://accounts.google.com/gsi/client');}
async function loadPicker(){
 if(globalThis.google?.picker)return;
 await script('https://apis.google.com/js/api.js');
 await new Promise((resolve,reject)=>globalThis.gapi.load('picker',{callback:resolve,onerror:()=>reject(new Error('Google file chooser could not load.')),timeout:15000,ontimeout:()=>reject(new Error('Google file chooser timed out. Try again.'))}));
}
export class DriveSession{
 constructor(fetchImpl=globalThis.fetch.bind(globalThis)){this.fetch=fetchImpl;this.token='';this.expires=0;this.project=null;this.resume=null;this.letterFolder=null;this.version=0;this.controllers=new Set();this.cancelPicker=null;}
 get connected(){return !!this.token&&this.expires>Date.now();}
 get ready(){return this.connected&&!!this.project&&!!this.resume;}
 disconnect(){this.version++;this.cancelPicker?.();this.cancelPicker=null;for(const c of this.controllers)c.abort();this.controllers.clear();this.token='';this.expires=0;this.project=null;this.resume=null;this.letterFolder=null;}
 assertVersion(version){if(version!==this.version||!this.connected)throw new Error('Drive session ended. Reconnect before continuing.');}
 async connect(clientId){
  this.disconnect();const version=this.version;
  if(!clientId)throw new Error('Google Drive connection is not configured for this deployment.');
  await loadGoogleIdentity();
  if(version!==this.version)throw new Error('Connection cancelled.');
  const result=await new Promise((resolve,reject)=>{
   const oauth=globalThis.google.accounts.oauth2;
   const client=oauth.initTokenClient({client_id:clientId,scope:DRIVE_SCOPE,include_granted_scopes:false,callback:data=>data.error?reject(new Error('Google Drive permission was not granted.')):resolve(data),error_callback:()=>reject(new Error('Google sign-in was closed or blocked. Click Connect to retry.'))});
   client.requestAccessToken({prompt:'select_account'});
  });
  if(version!==this.version)throw new Error('Connection cancelled.');
  if(!result.access_token||!globalThis.google.accounts.oauth2.hasGrantedAllScopes(result,DRIVE_SCOPE))throw new Error('Permission to the project files is required.');
  this.token=result.access_token;this.expires=Date.now()+Math.max(0,Number(result.expires_in||3600)-30)*1000;
 }
 async request(url,options={}){
  if(!this.connected){this.disconnect();throw new Error('Reconnect Google Drive before continuing.');}
  const version=this.version,controller=new AbortController();this.controllers.add(controller);
  try{
   const response=await this.fetch(url,{...options,signal:controller.signal,headers:{...options.headers,Authorization:`Bearer ${this.token}`}});
   this.assertVersion(version);
   if(response.status===401){this.disconnect();throw new Error('Google session expired. Reconnect to your Drive.');}
   if(!response.ok)throw new Error(response.status===403?'Google did not allow this file operation. Select the project folder/file in Google’s chooser to grant access.':'Drive could not complete this operation. Please retry.');
   return response;
  }finally{this.controllers.delete(controller);}
 }
 async json(url,options){const version=this.version;const data=await(await this.request(url,options)).json();this.assertVersion(version);return data;}
 async listQuery(q){
  const version=this.version;let cursor='';const files=[];
  do{
   const params=new URLSearchParams({q,spaces:'drive',fields:'nextPageToken,files(id,name,mimeType,size,parents,modifiedTime,trashed)',pageSize:'100'});
   if(cursor)params.set('pageToken',cursor);
   const data=await this.json(`${API}?${params}`);this.assertVersion(version);files.push(...(data.files||[]));cursor=data.nextPageToken||'';
   if(files.length>1000)throw new Error('Too many files in this folder. Please organize older samples in Drive.');
  }while(cursor);return files;
 }
 async metadata(id){if(!validId(id))throw new Error('Invalid Drive selection.');return this.json(`${API}/${id}?fields=id,name,mimeType,size,parents,trashed`);}
 async discover(){
  const roots=await this.listQuery(`trashed = false and mimeType = '${FOLDER_MIME}' and name = '${PROJECT_NAME}'`);
  if(roots.length===1)await this.useProject(roots[0].id);
  return roots;
 }
 async useProject(id){
  const folder=await this.metadata(id);
  if(folder.trashed||folder.mimeType!==FOLDER_MIME||folder.name!==PROJECT_NAME)throw new Error('Select the AI Resume Tailor project folder.');
  this.project=folder;this.resume=null;
  const children=await this.listQuery(`trashed = false and '${quote(folder.id)}' in parents and mimeType = '${FOLDER_MIME}' and (name = 'Resume' or name = 'Resumes')`);
  if(children.length===1)await this.useResume(children[0].id);
 }
 async useResume(id){
  if(!this.project)throw new Error('Choose the AI Resume Tailor folder first.');
  const folder=await this.metadata(id);
  if(folder.trashed||folder.mimeType!==FOLDER_MIME||!resumeName(folder.name)||!folder.parents?.includes(this.project.id))throw new Error('Choose only the Resume folder directly inside AI Resume Tailor.');
  this.resume=folder;
 }
 async createProject(){
  const existing=await this.listQuery(`trashed = false and mimeType = '${FOLDER_MIME}' and name = '${PROJECT_NAME}'`);
  if(existing.length)throw new Error('An authorized project folder already exists. Choose it instead of creating a duplicate.');
  const root=await this.json(API+'?fields=id,name,mimeType,parents',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:PROJECT_NAME,mimeType:FOLDER_MIME})});
  this.project=root;this.resume=null;await this.createResume();
 }
 async createResume(){
  if(!this.project)throw new Error('Choose the project folder first.');
  const rows=await this.listQuery(`trashed = false and '${quote(this.project.id)}' in parents and mimeType = '${FOLDER_MIME}' and (name = 'Resume' or name = 'Resumes')`);
  if(rows.length===1){await this.useResume(rows[0].id);return;}
  if(rows.length>1)throw new Error('More than one Resume folder exists. Choose one explicitly.');
  this.resume=await this.json(API+'?fields=id,name,mimeType,parents',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Resume',mimeType:FOLDER_MIME,parents:[this.project.id]})});
 }
 async listResumes(){
  if(!this.ready)throw new Error('Connect to the project’s Resume folder first.');
  const parent=this.resume.id;
  const rows=await this.listQuery(`trashed = false and '${quote(parent)}' in parents and mimeType = '${DOCX_MIME}'`);
  return rows.filter(f=>!f.trashed&&f.mimeType===DOCX_MIME&&/\.docx$/i.test(f.name)&&f.parents?.includes(parent));
 }
 async load(id){
  if(!this.ready)throw new Error('Connect to the Resume folder first.');
  const version=this.version,parent=this.resume.id,meta=await this.metadata(id);
  if(meta.trashed||meta.mimeType!==DOCX_MIME||!/\.docx$/i.test(meta.name)||!meta.parents?.includes(parent))throw new Error('Choose a DOCX file directly inside the selected Resume folder.');
  if(!Number(meta.size)||Number(meta.size)>2000000)throw new Error('Choose a DOCX resume of at most 2 MB.');
  const response=await this.request(`${API}/${id}?alt=media`),blob=await response.blob();this.assertVersion(version);
  if(this.resume?.id!==parent||blob.size>2000000)throw new Error('Resume selection changed or the file is too large.');
  return new File([blob],meta.name,{type:DOCX_MIME});
 }
 async saveCopy(file,confirmed=false){
  if(!confirmed)throw new Error('Confirm saving a copy before writing to Drive.');
  if(!this.ready)throw new Error('Connect to the Resume folder first.');
  if(!file||!/\.docx$/i.test(file.name)||!file.size||file.size>2000000)throw new Error('Only DOCX resumes of at most 2 MB can be saved.');
  const parent=this.resume.id;
  const metadata={name:file.name,mimeType:DOCX_MIME,parents:[parent]};
  const form=new FormData();form.append('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}));form.append('file',file,file.name);
  return this.json('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,parents',{method:'POST',body:form});
 }
 async discoverLetters(){
  if(!this.ready)throw new Error('Connect the project Resume folder first.');
  const rows=await this.listQuery(`trashed = false and '${quote(this.project.id)}' in parents and mimeType = '${FOLDER_MIME}' and (name = 'Cover letter Template' or name = 'Cover Letter Template' or name = 'Cover Letter Templates')`);
  if(rows.length===1)await this.useLetterFolder(rows[0].id);
 }
 async useLetterFolder(id){
  if(!this.ready)throw new Error('Connect the project Resume folder first.');
  const folder=await this.metadata(id);
  if(folder.trashed||folder.mimeType!==FOLDER_MIME||!coverName(folder.name)||!folder.parents?.includes(this.project.id))throw new Error('Choose the cover-letter template folder inside this project.');
  this.letterFolder=folder;
 }
 async listLetters(){
  if(!this.ready||!this.letterFolder)throw new Error('Choose the cover-letter template folder first.');
  const parent=this.letterFolder.id;
  return(await this.listQuery(`trashed = false and '${quote(parent)}' in parents and mimeType = '${DOCX_MIME}'`)).filter(f=>f.mimeType===DOCX_MIME&&/\.docx$/i.test(f.name)&&f.parents?.includes(parent));
 }
 async loadLetter(id){
  if(!this.ready||!this.letterFolder)throw new Error('Choose the cover-letter template folder first.');
  const parent=this.letterFolder.id,version=this.version,meta=await this.metadata(id);
  if(meta.trashed||meta.mimeType!==DOCX_MIME||!/\.docx$/i.test(meta.name)||!meta.parents?.includes(parent)||!Number(meta.size)||Number(meta.size)>2000000)throw new Error('Choose a DOCX directly inside the cover-letter template folder.');
  const blob=await(await this.request(`${API}/${id}?alt=media`)).blob();this.assertVersion(version);
  if(blob.size>2000000)throw new Error('Template exceeds 2 MB.');return new File([blob],meta.name,{type:DOCX_MIME});
 }
 async choose(config,kind){
  if(!this.connected)throw new Error('Connect Google Drive first.');
  if(!config.googlePickerKey||!config.googleProjectNumber)throw new Error('Google file chooser is not configured for this deployment.');
  if(['resume','letter-folder'].includes(kind)&&!this.project)throw new Error('Choose the project folder first.');
  if(['file','letter-file'].includes(kind)&&!this.ready)throw new Error('Choose the Resume folder first.');
  const version=this.version;await loadPicker();this.assertVersion(version);
  const picker=globalThis.google.picker,folder=!['file','letter-file'].includes(kind);
  const view=new picker.DocsView(folder?picker.ViewId.FOLDERS:picker.ViewId.DOCS).setIncludeFolders(folder).setSelectFolderEnabled(folder).setMimeTypes(folder?FOLDER_MIME:DOCX_MIME);
  if(['resume','letter-folder'].includes(kind))view.setParent(this.project.id);
  if(kind==='letter-file'){if(!this.letterFolder)throw new Error('Choose the cover-letter template folder first.');view.setParent(this.letterFolder.id);}
  if(kind==='file')view.setParent(this.resume.id);
  const picked=await new Promise(resolve=>{
   const chooser=new picker.PickerBuilder().addView(view).setOAuthToken(this.token).setDeveloperKey(config.googlePickerKey).setAppId(config.googleProjectNumber).setOrigin(globalThis.location.origin).setTitle(kind==='project'?'Choose AI Resume Tailor':kind==='resume'?'Choose Resume inside AI Resume Tailor':kind==='letter-folder'?'Choose the project cover-letter template folder':kind==='letter-file'?'Choose a DOCX cover-letter template':'Choose a DOCX inside Resume').setCallback(data=>{
    if(data.action===picker.Action.PICKED){resolve(data.docs?.[0]||null);chooser.dispose?.();}
    else if(data.action===picker.Action.CANCEL){resolve(null);chooser.dispose?.();}
   }).build();this.cancelPicker=()=>{chooser.dispose?.();resolve(null);};chooser.setVisible(true);
  });
  this.cancelPicker=null;this.assertVersion(version);if(!picked)return null;
  if(kind==='project'){if(picked.name!==PROJECT_NAME)throw new Error('Choose AI Resume Tailor only.');await this.useProject(picked.id);}
  if(kind==='resume'){if(!resumeName(picked.name))throw new Error('Choose Resume only.');await this.useResume(picked.id);}
  if(kind==='letter-folder'){if(!coverName(picked.name))throw new Error('Choose the cover-letter template folder only.');await this.useLetterFolder(picked.id);}
  return picked;
 }
}
