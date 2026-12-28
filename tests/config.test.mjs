import {test} from 'node:test';import assert from 'node:assert/strict';import handler from '../api/config.js';
function response(){return{code:0,headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(data){this.data=data;return this;}};}
test('configuration returns only public Google settings, never provider secrets',()=>{
 process.env.GROQ_API_KEY='test-private-secret';process.env.GOOGLE_CLIENT_SECRET='another-private-secret';process.env.GOOGLE_CLIENT_ID='public-client';const r=response();handler({method:'GET'},r);
 assert.equal(r.code,200);assert.equal(r.headers['Cache-Control'],'no-store');assert.deepEqual(Object.keys(r.data).sort(),['converterReady','googleClientId','googlePickerKey','googleProjectNumber','groqReady']);assert.ok(!JSON.stringify(r.data).includes('private-secret'));delete process.env.GROQ_API_KEY;delete process.env.GOOGLE_CLIENT_SECRET;delete process.env.GOOGLE_CLIENT_ID;
});
test('config endpoint does not accept writes',()=>{const r=response();handler({method:'POST'},r);assert.equal(r.code,405);});
