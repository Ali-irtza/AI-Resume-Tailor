export const DOCX_MIME='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.file';
const API='https://www.googleapis.com/drive/v3/files';
const validId=id=>typeof id==='string'&&/^[\w-]{10,200}$/.test(id);
let sdkPromise;
export function loadGoogleIdentity(){
 if(globalThis.google?.accounts?.oauth2)return Promise.resolve();
 if(!sdkPromise)sdkPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.defer=true;
  script.onload=()=>resolve();script.onerror=()=>{sdkPromise=null;script.remove();reject(new Error('Google sign-in could not load. Try again or upload from your computer.'));};document.head.append(script);
 });
 return sdkPromise;
}
export class DriveSession{
 constructor(fetchImpl=globalThis.fetch){this.fetch=fetchImpl;this.token='';this.expires=0;this.clientId='';}
 async connect(clientId){
  if(!clientId)throw new Error('Google Drive connection is awaiting its Google OAuth configuration. Computer upload is available.');
  await loadGoogleIdentity();
  const response=await new Promise((resolve,reject)=>{
   const client=google.accounts.oauth2.initTokenClient({client_id:clientId,scope:DRIVE_SCOPE,include_granted_scopes:false,callback:r=>r.error?reject(new Error('Google Drive permission was not granted.')):resolve(r),error_callback:()=>reject(new Error('Google sign-in was closed or blocked. Click Connect Google Drive to retry.'))});
   client.requestAccessToken({prompt:'select_account'});
  });
  if(!response.access_token||!google.accounts.oauth2.hasGrantedAllScopes(response,DRIVE_SCOPE))throw new Error('Drive file permission is required to save or load a resume.');
  this.token=response.access_token;this.expires=Date.now()+Number(response.expires_in||3600)*1000;this.clientId=clientId;
 }
 disconnect(){this.token='';this.expires=0;this.clientId='';}
 async request(url,options={}){
  if(!this.token||this.expires<=Date.now()){this.disconnect();throw new Error('Reconnect Google Drive to continue. Your local resume is unchanged.');}
  const response=await this.fetch(url,{...options,headers:{...options.headers,Authorization:`Bearer ${this.token}`}});
  if(response.status===401){this.disconnect();throw new Error('Google session expired. Reconnect to your Drive.');}
  if(!response.ok)throw new Error(response.status===403?'Google did not permit this file operation. Check access and Drive storage.':'Drive could not complete this operation. Try again; existing files are unchanged.');
  return response;
 }
 async list(){
  const files=[];let cursor='';
  do{
   const params=new URLSearchParams({q:"trashed = false and appProperties has { key='resumeTailor' and value='source' }",fields:'files(id,name,mimeType,size,createdTime,appProperties),nextPageToken',orderBy:'createdTime desc',pageSize:'100'});
   if(cursor)params.set('pageToken',cursor);
   const data=await(await this.request(`${API}?${params}`)).json();
   files.push(...(data.files||[]).filter(f=>f.mimeType===DOCX_MIME));cursor=data.nextPageToken||'';
   if(files.length>1000)throw new Error('Too many saved resumes. Open the app folder in Drive to manage older copies.');
  }while(cursor);
  return files;
 }
 async load(id){
  if(!validId(id))throw new Error('Invalid saved resume.');
  const meta=await(await this.request(`${API}/${id}?fields=id,name,mimeType,size`)).json();
  if(meta.mimeType!==DOCX_MIME||Number(meta.size)>2000000)throw new Error('Choose a DOCX resume of at most 2 MB.');
  const blob=await(await this.request(`${API}/${id}?alt=media`)).blob();
  if(blob.size>2000000)throw new Error('Choose a DOCX resume of at most 2 MB.');
  return new File([blob],meta.name||'saved-resume.docx',{type:DOCX_MIME});
 }
 async folder(){
  const q="trashed = false and mimeType = 'application/vnd.google-apps.folder' and appProperties has { key='resumeTailorFolder' and value='sources' }";
  const data=await(await this.request(`${API}?${new URLSearchParams({q,fields:'files(id)',pageSize:'10'})}`)).json();
  if(data.files?.length)return data.files[0].id;
  const folder=await(await this.request(API+'?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'AI Resume Tailor',mimeType:'application/vnd.google-apps.folder',appProperties:{resumeTailorFolder:'sources'}})})).json();
  return folder.id;
 }
 async saveDefault(file,confirmed=false){
  if(!confirmed)throw new Error('Confirm Save as default before writing to Google Drive.');
  if(!file||!file.name.toLowerCase().endsWith('.docx')||file.size>2000000||!file.size)throw new Error('Only a readable DOCX resume can be saved.');
  const previous=await this.list(),folder=await this.folder();
  const metadata={name:file.name,mimeType:DOCX_MIME,parents:[folder],appProperties:{resumeTailor:'source',isDefault:'true'}};
  const form=new FormData();form.append('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}));form.append('file',file,file.name);
  const created=await(await this.request('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,createdTime,appProperties',{method:'POST',body:form})).json();
  // New bytes are always a new file. Never overwrite or delete the previous source.
  let demotionFailed=false;
  for(const old of previous.filter(f=>f.appProperties?.isDefault==='true')){
   try{await this.request(`${API}/${old.id}?fields=id`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({appProperties:{...old.appProperties,isDefault:'false'}})});}catch{demotionFailed=true;}
  }
  return{file:created,warning:demotionFailed?'Saved the new default. A previous default flag could not be cleared; the newest saved default will be selected.':''};
 }
}
export const defaultResume=files=>files.filter(f=>f.appProperties?.isDefault==='true').sort((a,b)=>(b.createdTime||'').localeCompare(a.createdTime||''))[0]||null;
