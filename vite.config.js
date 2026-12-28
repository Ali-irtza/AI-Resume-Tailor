import {defineConfig,loadEnv} from 'vite';import react from '@vitejs/plugin-react';
import configHandler from './api/config.js';
import aiHandler from './api/ai.js';
import convertHandler from './api/convert.js';
export default defineConfig(({mode})=>{
 const env=loadEnv(mode,process.cwd(),'');for(const name of ['GOOGLE_CLIENT_ID','GOOGLE_PICKER_API_KEY','GOOGLE_PROJECT_NUMBER','GROQ_API_KEY','GROQ_MODEL','CONVERTER_URL','CONVERTER_TOKEN'])if(env[name])process.env[name]=env[name];
 return{plugins:[react(),{name:'local-api',configureServer(server){for(const [path,handler] of [['/api/config',configHandler],['/api/ai',aiHandler],['/api/convert',convertHandler]])server.middlewares.use(path,async(req,res)=>{res.status=n=>{res.statusCode=n;return res;};res.json=data=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data));};if(req.method==='POST'){let body='';for await(const chunk of req){body+=chunk;if(body.length>3000000)return res.status(413).json({error:'Request too large.'});}try{req.body=JSON.parse(body);}catch{return res.status(400).json({error:'Invalid JSON.'});}}return handler(req,res);});}}]};
});
