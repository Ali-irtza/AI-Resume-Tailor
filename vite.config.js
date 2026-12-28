import {defineConfig,loadEnv} from 'vite';import react from '@vitejs/plugin-react';
import configHandler from './api/config.js';
export default defineConfig(({mode})=>{
 const env=loadEnv(mode,process.cwd(),'');for(const name of ['GOOGLE_CLIENT_ID','GOOGLE_PICKER_API_KEY','GOOGLE_PROJECT_NUMBER'])if(env[name])process.env[name]=env[name];
 return{plugins:[react(),{name:'local-config',configureServer(server){server.middlewares.use('/api/config',(req,res)=>{res.status=n=>{res.statusCode=n;return res;};res.json=data=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data));};return configHandler(req,res);});}}]};
});
