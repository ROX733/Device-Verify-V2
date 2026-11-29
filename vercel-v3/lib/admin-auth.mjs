import { createHash,createHmac,timingSafeEqual,randomBytes } from 'node:crypto';
const valid=p=>typeof p==='string'&&p.length>=32&&p.length<=512;
const digest=s=>createHash('sha256').update(s).digest();
export function passwordMatches(input,env=process.env){
 const expected=env.DV_ADMIN_PASSWORD;
 return valid(expected)&&typeof input==='string'&&input.length<=512&&timingSafeEqual(digest(input),digest(expected));
}
const mac=(s,p)=>createHmac('sha256',s).update('dv3-admin-session|'+p).digest('base64url');
export function issueSession(env=process.env,now=Math.floor(Date.now()/1000)){
 if(!valid(env.DV_ADMIN_PASSWORD))throw Error('Admin login unavailable');
 const payload=String(now+1800)+'.'+randomBytes(24).toString('base64url');
 return payload+'.'+mac(env.DV_ADMIN_PASSWORD,payload);
}
export function validSession(token,env=process.env,now=Math.floor(Date.now()/1000)){
 if(!valid(env.DV_ADMIN_PASSWORD)||typeof token!=='string'||!/^[0-9]{1,12}\.[A-Za-z0-9_-]{32}\.[A-Za-z0-9_-]{43}$/.test(token))return false;
 const [expires,nonce,sig]=token.split('.');
 if(Number(expires)<=now||Number(expires)>now+1800)return false;
 return timingSafeEqual(digest(sig),digest(mac(env.DV_ADMIN_PASSWORD,expires+'.'+nonce)));
}
export function cookieValue(header){
 if(typeof header!=='string')return '';
 const match=header.split(';').map(s=>s.trim()).filter(s=>s.startsWith('__Host-dvadmin='));
 return match.length===1?match[0].slice('__Host-dvadmin='.length):'';
}
