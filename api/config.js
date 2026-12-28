export default function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET')return res.status(405).json({error:'Use GET.'});
 res.status(200).json({googleClientId:process.env.GOOGLE_CLIENT_ID||'',googlePickerKey:process.env.GOOGLE_PICKER_API_KEY||'',googleProjectNumber:process.env.GOOGLE_PROJECT_NUMBER||'',groqReady:!!process.env.GROQ_API_KEY,converterReady:!!(process.env.CONVERTER_URL&&process.env.CONVERTER_TOKEN)});
}
