import {createHash} from 'node:crypto';
const cache=new Map(),rates=new Map();
export function sameOrigin(req){const host=req.headers.host,origin=req.headers.origin;return origin===`https://${host}`||(process.env.NODE_ENV!=='production'&&/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)&&origin===`http://${host}`);}
export async function authorize(req,context,fetchImpl=fetch){
 const token=String(req.headers.authorization||'');if(!token.startsWith('Bearer ')||token.length<15||token.length>4096)throw new Error('Connect your project Drive before using this feature.');
 if(!context||!['projectId','resumeId'].every(k=>typeof context[k]==='string'&&/^[\w-]{8,200}$/.test(context[k])))throw new Error('Invalid Drive context.');
 const key=createHash('sha256').update(token+'|'+context.projectId+'|'+context.resumeId+'|'+(context.templateFolderId||'')).digest('hex'),now=Date.now();
 for(const [k,v] of cache)if(v<now)cache.delete(k);
 for(const [k,v] of rates)if(now-v.start>60000)rates.delete(k);
 const rate=rates.get(key)||{start:now,count:0};if(rate.count>=12){const e=new Error('Please wait a minute before another AI/conversion request.');e.status=429;throw e;}rate.count++;rates.set(key,rate);
 if(cache.size>2000||rates.size>2000)throw new Error('The demo is busy. Please retry shortly.');
 if(cache.has(key))return;
 const get=async id=>{const r=await fetchImpl(`https://www.googleapis.com/drive/v3/files/${id}?fields=id,name,mimeType,parents,trashed`,{headers:{Authorization:token},signal:AbortSignal.timeout(10000)});if(!r.ok)throw new Error('Drive permission expired or was denied. Reconnect.');return r.json();};
 const root=await get(context.projectId),folder=await get(context.resumeId);
 if(root.trashed||root.name!=='AI Resume Tailor'||root.mimeType!=='application/vnd.google-apps.folder'||folder.trashed||!/^(Resume|Resumes)$/.test(folder.name)||folder.mimeType!=='application/vnd.google-apps.folder'||!folder.parents?.includes(root.id))throw new Error('Use the project Resume folder for this session.');
 if(context.templateFolderId){if(!/^[\w-]{8,200}$/.test(context.templateFolderId))throw new Error('Invalid template folder.');const template=await get(context.templateFolderId);if(template.trashed||template.mimeType!=='application/vnd.google-apps.folder'||!/^cover\s*letter\s*templates?$/i.test(template.name)||!template.parents?.includes(root.id))throw new Error('Template folder must belong to this project.');}
 cache.set(key,now+60000);
}
