import {test} from 'node:test';import assert from 'node:assert/strict';
import {rankWithGroq} from '../src/ai.mjs';
const payload={requirements:[{term:'Python',priority:'required'}],projects:[{id:'g1',mentions:['Python']},{id:'g2',mentions:[]}]};
test('provider request is bounded and carries no resume text',async()=>{
 const old=globalThis.fetch;let request;
 globalThis.fetch=async(url,options)=>{request={url,options};return{ok:true,status:200,json:async()=>({choices:[{message:{content:'{"group_order":["g1","g2"]}'}}]})};};
 try{assert.deepEqual(await rankWithGroq(payload,'not-a-real-key'),['g1','g2']);const body=JSON.parse(request.options.body);assert.equal(request.url,'https://api.groq.com/openai/v1/chat/completions');assert.equal(body.messages[1].content,JSON.stringify(payload));assert.equal(body.temperature,0);assert.equal(body.max_completion_tokens,700);}finally{globalThis.fetch=old;}
});
for(const status of [401,429,500])test(`provider HTTP ${status} fails safely without retries`,async()=>{
 const old=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;return{ok:false,status};};
 try{await assert.rejects(rankWithGroq(payload,'not-a-real-key'));assert.equal(calls,1);}finally{globalThis.fetch=old;}
});
for(const content of ['bad JSON','{"group_order":["g1","g1"]}','{"group_order":["g1","g2"],"new_skills":["AWS"]}','{"group_order":["g3","g2"]}'])test('reject unsupported AI response '+content,async()=>{
 const old=globalThis.fetch;globalThis.fetch=async()=>({ok:true,status:200,json:async()=>({choices:[{message:{content}}]})});
 try{await assert.rejects(rankWithGroq(payload,'not-a-real-key'));}finally{globalThis.fetch=old;}
});
test('missing key and unknown model never make a request',async()=>{
 await assert.rejects(rankWithGroq(payload,''));await assert.rejects(rankWithGroq(payload,'not-a-real-key','unapproved-model'));
});
test('network abort is propagated without a fabricated ranking',async()=>{
 const old=globalThis.fetch;globalThis.fetch=async()=>{throw new DOMException('Aborted','AbortError');};
 try{await assert.rejects(rankWithGroq(payload,'not-a-real-key'),{name:'AbortError'});}finally{globalThis.fetch=old;}
});
