import {getReceipt} from '../lib/audit.mjs';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).json({ok:false});
 if(!String(req.headers['content-type']||'').startsWith('application/json'))return res.status(415).json({ok:false});
 try{const x=typeof req.body==='string'?JSON.parse(req.body):req.body;const r=await getReceipt(typeof x?.id==='string'?x.id:'');if(!r)return res.status(404).json({ok:false});return res.status(200).json({ok:true,receipt:r});}catch{return res.status(503).json({ok:false});}
}
