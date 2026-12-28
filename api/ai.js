import {validateRecords,validateClassification,validateJob,validateProposals,validateLetter,redact} from '../src/tailoring.mjs';
import {requestFor} from '../server/prompts.mjs';import {authorize,sameOrigin} from '../server/auth.mjs';
export const config={maxDuration:60};
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');if(req.method!=='POST')return res.status(405).json({error:'Use POST.'});
 if(!sameOrigin(req))return res.status(403).json({error:'Use this application to request analysis.'});
 if(!process.env.GROQ_API_KEY)return res.status(503).json({error:'Groq is not configured yet. The owner must add GROQ_API_KEY and redeploy.'});
 let p;
 try{p=typeof req.body==='string'?JSON.parse(req.body):req.body;if(p.consent!==true||JSON.stringify(p).length>150000)throw Error();if(!['classify','job','tailor','letter'].includes(p.action))throw Error();
  if(p.action==='job'){if(typeof p.jd!=='string'||p.jd.trim().length<40||p.jd.length>20000)throw Error();}
  else if(p.action==='letter'){validateRecords(p.template);validateRecords(p.resume);}
  else{validateRecords(p.records);if(p.action==='tailor'){if(!p.classification||p.records.some(r=>typeof p.classification[r.id]!=='string'))throw Error();}}
 }catch{return res.status(400).json({error:'Invalid or oversized analysis request.'});}
 try{
  await authorize(req,p.context);
  const prompt=requestFor(p.action,{...p,records:p.records?redact(p.records):undefined,resume:p.resume?redact(p.resume):undefined,template:p.template?redact(p.template):undefined});
  const model=process.env.GROQ_MODEL||'openai/gpt-oss-120b';if(!['openai/gpt-oss-120b','openai/gpt-oss-20b'].includes(model))throw Error('Unsupported configured model.');
  const response=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${process.env.GROQ_API_KEY}`},signal:AbortSignal.timeout(50000),body:JSON.stringify({model,temperature:0,max_completion_tokens:4000,reasoning_effort:'low',include_reasoning:false,response_format:{type:'json_object'},messages:[{role:'system',content:prompt.system+'\nRequired JSON shape: '+prompt.shape},{role:'user',content:JSON.stringify(prompt.user)}]})});
  if(!response.ok)return res.status(response.status===429?429:502).json({error:response.status===429?'Groq free quota or rate limit reached. Wait before retrying.':response.status===401?'Groq rejected the configured key. Ask the owner to check it.':`Groq could not complete the request (HTTP ${response.status}). No changes were applied.`});
  let data;try{const body=await response.json();if(body.choices?.[0]?.finish_reason==='length')throw Error();data=JSON.parse(body.choices[0].message.content);}catch{throw Error('The model returned incomplete or invalid JSON. No changes were applied.');}
  if(p.action==='classify')data={classification:validateClassification(data,p.records)};
  if(p.action==='job')data=validateJob(data,p.jd);
  if(p.action==='tailor')data=validateProposals(data,p.records,p.classification);
  if(p.action==='letter')data=validateLetter(data,p.template,p.resume);
  return res.status(200).json(data);
 }catch(e){return res.status(e.status||400).json({error:e.name==='TimeoutError'?'Request timed out. No changes were applied.':e.message||'Analysis could not be completed.'});}
}
