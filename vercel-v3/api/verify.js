import {validateTelegram} from '../lib/verification.mjs';
import {signingKey,makeReceipt,deviceSignal,unsupportedClient} from '../lib/receipt.mjs';
import {claimInstallation,saveReceipt} from '../lib/audit.mjs';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).json({ok:false});
 if(!String(req.headers['content-type']||'').startsWith('application/json'))return res.status(415).json({ok:false});
 let input,key,device;
 try{
 input=typeof req.body==='string'?JSON.parse(req.body):req.body;
 if(!input||JSON.stringify(input).length>12000||typeof input.botId!=='string'||typeof input.userId!=='string'||typeof input.nonce!=='string'||!/^[A-Za-z0-9_-]{43}=$/.test(input.nonce))throw Error('Invalid request');
 if(process.env.DEVICE_VERIFY_BOT_ID&&input.botId!==process.env.DEVICE_VERIFY_BOT_ID)throw Error('Wrong bot');
 if(validateTelegram(input.initData,input.botId)!==input.userId)throw Error('Wrong account');
 device=deviceSignal(input);
 }catch{return res.status(403).json({ok:false,error:'Signed session rejected. Reopen the bot button.'});}
 if(unsupportedClient(req.headers['user-agent']))return res.status(403).json({ok:false,error:'Unsupported client signature detected. Use official Telegram.'});
 try{
 key=signingKey();
 const same=await claimInstallation(input.botId,input.userId,device);
 const receipt=makeReceipt(input,same,device,key);
 await saveReceipt(receipt);
 return res.status(200).json({ok:true,proof:receipt.id,same_device:same});
 }catch{console.error('Receipt or storage unavailable');return res.status(503).json({ok:false,error:'Verification temporarily unavailable'});}
}
