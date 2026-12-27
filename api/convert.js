import {validatePlan} from '../src/core.mjs';
export const config={maxDuration:120};
const visitors=new Map();
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).json({error:'Use POST.'});
 const origin=req.headers.origin;
 if(origin&&origin!==`https://${req.headers.host}`)return res.status(403).json({error:'Use this app to convert the document.'});
 const ip=String(req.headers['x-forwarded-for']||'unknown').split(',')[0],now=Date.now();
 for(const [key,value] of visitors)if(now-value.time>60000)visitors.delete(key);
 if(visitors.size>2000)return res.status(429).json({error:'The free converter is busy. Try shortly.'});
 const used=visitors.get(ip);if(used&&used.count>=6)return res.status(429).json({error:'Please wait a minute before converting again.'});
 visitors.set(ip,{time:used?.time||now,count:(used?.count||0)+1});
 if(!process.env.CONVERTER_URL||!process.env.CONVERTER_TOKEN)return res.status(503).json({error:'The template converter is not configured yet. Your source is unchanged.'});
 try{
  const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
  if(JSON.stringify(body).length>140000||![1,2].includes(body.maxPages)||!Array.isArray(body.source)||!Array.isArray(body.blocks))throw Error();
  if(body.source.some(b=>!b.included))throw Error();
  validatePlan(body.source,body.blocks);
  const response=await fetch(new URL('/convert',process.env.CONVERTER_URL),{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${process.env.CONVERTER_TOKEN}`},body:JSON.stringify({blocks:body.blocks,maxPages:body.maxPages}),signal:AbortSignal.timeout(100000)});
  const data=await response.json();return res.status(response.status).json(data);
 }catch(e){return res.status(e.name==='TimeoutError'?504:400).json({error:e.name==='TimeoutError'?'The free converter is waking up or timed out. Try again shortly.':'Could not validate or convert this draft. No new document was applied.'});}
}
