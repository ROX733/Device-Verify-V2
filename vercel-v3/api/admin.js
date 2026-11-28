import {adminAuthorized} from '../lib/admin-auth.mjs';
import {auditPage} from '../lib/audit.mjs';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({ok:false});}
 if(!String(req.headers['content-type']||'').startsWith('application/json'))return res.status(415).json({ok:false});
 let input;
 try{input=typeof req.body==='string'?JSON.parse(req.body):req.body;if(!input||JSON.stringify(input).length>16000)return res.status(400).json({ok:false});}catch{return res.status(400).json({ok:false});}
 if(!adminAuthorized(input))return res.status(403).json({ok:false,error:'Administrator authentication required.'});
 if(input.cursor!=null&&(typeof input.cursor!=='string'||input.cursor.length>2048))return res.status(400).json({ok:false});
 try{return res.status(200).json({ok:true,...await auditPage(input.cursor)});}catch{console.error('Audit read unavailable');return res.status(503).json({ok:false,error:'Audit storage temporarily unavailable.'});}
}
