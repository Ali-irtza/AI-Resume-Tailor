export default function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 res.status(200).json({googleClientId:process.env.GOOGLE_CLIENT_ID||'',converterReady:!!(process.env.CONVERTER_URL&&process.env.CONVERTER_TOKEN),groqConfigured:!!process.env.GROQ_API_KEY});
}
