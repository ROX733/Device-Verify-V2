import { recordIssuance } from '../lib/audit.mjs';
import { issueProof } from '../lib/verification.mjs';
export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='POST') {res.setHeader('Allow','POST');return res.status(405).json({ok:false});}
  if (!String(req.headers['content-type']||'').startsWith('application/json')) return res.status(415).json({ok:false});
  const secret=process.env.DEVICE_VERIFY_SECRET;
  if (!secret || !/^[a-f0-9]{64}$/.test(secret)) return res.status(503).json({ok:false,error:'Verification unavailable'});
  try {
    const input=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(JSON.stringify(input).length>12000) return res.status(413).json({ok:false});
    if(process.env.DEVICE_VERIFY_BOT_ID && input.botId!==process.env.DEVICE_VERIFY_BOT_ID) return res.status(403).json({ok:false});
    const proof=issueProof(input,secret);
    try { await recordIssuance(input,proof); } catch { console.error('Audit write unavailable'); return res.status(503).json({ok:false,error:'Verification temporarily unavailable'}); }
    return res.status(200).json({ok:true,proof});
  } catch {return res.status(403).json({ok:false,error:'Session rejected. Reopen the bot verification button.'});}
}
