import {passwordMatches,issueSession,validSession,cookieValue} from '../lib/admin-auth.mjs';
import {auditPage,manage} from '../lib/audit.mjs';
const cookie=(value,age)=>'__Host-dvadmin='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age;
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({ok:false});}
 if(!String(req.headers['content-type']||'').startsWith('application/json'))return res.status(415).json({ok:false});
 if(req.headers['sec-fetch-site']==='cross-site')return res.status(403).json({ok:false});
 const origin=req.headers.origin;
 if(origin&&origin!=='https://'+req.headers.host)return res.status(403).json({ok:false});
 let input;
 try{input=typeof req.body==='string'?JSON.parse(req.body):req.body;if(!input||JSON.stringify(input).length>4000)return res.status(400).json({ok:false});}catch{return res.status(400).json({ok:false});}
 if(input.action==='login'){
  if(!passwordMatches(input.password))return res.status(403).json({ok:false,error:'Invalid administrator password.'});
  res.setHeader('Set-Cookie',cookie(issueSession(),1800));
  return res.status(200).json({ok:true});
 }
 if(input.action==='logout'){res.setHeader('Set-Cookie',cookie('',0));return res.status(200).json({ok:true});}
 if(!validSession(cookieValue(req.headers.cookie)))return res.status(403).json({ok:false,error:'Administrator login required.'});
 if(['clear_users','clear_bots','delete_bot'].includes(input.action)){
  if(input.confirm!==input.action)return res.status(400).json({ok:false});
  try{return res.status(200).json({ok:true,...await manage(input.action,String(input.botId||''))});}catch{return res.status(503).json({ok:false,error:'Storage operation failed.'});}
 }
 if(input.action!=='list')return res.status(400).json({ok:false});
 if(input.cursor!=null&&(typeof input.cursor!=='string'||input.cursor.length>2048))return res.status(400).json({ok:false});
 try{return res.status(200).json({ok:true,...await auditPage(input.cursor)});}catch{console.error('Audit read unavailable');return res.status(503).json({ok:false,error:'Audit storage temporarily unavailable.'});}
}
