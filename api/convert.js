import {authorize,sameOrigin} from '../server/auth.mjs';
export const config={maxDuration:120};
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');if(req.method!=='POST')return res.status(405).json({error:'Use POST.'});if(!sameOrigin(req))return res.status(403).json({error:'Use this app to render your document.'});
 if(!process.env.CONVERTER_URL||!process.env.CONVERTER_TOKEN)return res.status(503).json({error:'PDF conversion is not configured yet. Word download remains available; its page count is unverified.'});
 try{const body=typeof req.body==='string'?JSON.parse(req.body):req.body;if(body.consent!==true||typeof body.docx!=='string'||body.docx.length>2700000||!body.docx.length||!Number.isInteger(body.maxPages)||![1,2].includes(body.maxPages))return res.status(400).json({error:'Invalid or oversized document.'});
  await authorize(req,body.context);
  const response=await fetch(new URL('/convert',process.env.CONVERTER_URL),{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${process.env.CONVERTER_TOKEN}`},body:JSON.stringify({docx:body.docx,maxPages:body.maxPages}),signal:AbortSignal.timeout(100000)});
  const data=await response.json();return res.status(response.status).json(data);
 }catch(e){return res.status(e.status||400).json({error:e.name==='TimeoutError'?'The free converter is waking up or timed out. Please retry.':e.message||'Document conversion failed.'});}
}
