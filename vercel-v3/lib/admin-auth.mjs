import { createHash,timingSafeEqual } from 'node:crypto';
import { validateTelegram } from './verification.mjs';
export function adminAuthorized(input,env=process.env,now,keyHex){
 if(!input||typeof input!=='object')return false;
 const password=env.DV_ADMIN_PASSWORD;
 if(typeof password==='string'&&password.length>=32&&typeof input.password==='string'&&input.password.length<=512){
  const hash=s=>createHash('sha256').update(s).digest();
  if(timingSafeEqual(hash(password),hash(input.password)))return true;
 }
 try{
  if(typeof input.botId!=='string'||typeof input.initData!=='string')return false;
  if(env.DEVICE_VERIFY_BOT_ID&&input.botId!==env.DEVICE_VERIFY_BOT_ID)return false;
  const uid=validateTelegram(input.initData,input.botId,now,keyHex);
  return String(env.DV_ADMIN_IDS||'').split(',').map(s=>s.trim()).includes(uid);
 }catch{return false;}
}
