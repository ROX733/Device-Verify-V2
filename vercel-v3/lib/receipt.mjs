import {createPrivateKey,createPublicKey,sign,verify,createHmac,randomBytes} from 'node:crypto';
const digits=/^[1-9][0-9]{0,15}$/;
export const publicKeyHex='cf2e56f3ef10e5881dc58f680fb9e0cc45bc2fa07f20c3f3f72d5d7c31ee0717';
export function signingKey(seed=process.env.DV_SIGNING_SEED){
 if(!/^[0-9a-f]{64}$/.test(seed||''))throw Error('Signing unavailable');
 const key=createPrivateKey({key:Buffer.concat([Buffer.from('302e020100300506032b657004220420','hex'),Buffer.from(seed,'hex')]),format:'der',type:'pkcs8'});
 if(createPublicKey(key).export({format:'der',type:'spki'}).subarray(-32).toString('hex')!==publicKeyHex)throw Error('Signing key mismatch');
 return key;
}
export function messageOf(r){return ['dv4',r.botId,r.userId,r.nonce,r.device,r.same?'1':'0',String(r.expires),r.id].join('|');}
export function makeReceipt(input,same,device,key,now=Math.floor(Date.now()/1000)){
 if(!digits.test(input.botId)||!digits.test(input.userId)||!/^[A-Za-z0-9_-]{43}=$/.test(input.nonce)||!/^[0-9a-f]{24}$/.test(device))throw Error('Invalid binding');
 const r={id:randomBytes(24).toString('base64url'),botId:input.botId,userId:input.userId,nonce:input.nonce,device,same:!!same,expires:now+300};
 return {...r,signature:sign(null,Buffer.from(messageOf(r)),key).toString('hex')};
}
export function deviceSignal(input,secret=process.env.DEVICE_VERIFY_SECRET){
 if(!/^[0-9a-f]{64}$/.test(secret||'')||!/^[a-f0-9]{32}$/.test(input.installId))throw Error('Invalid installation signal');
 return createHmac('sha256',secret).update('install-v3|'+input.botId+'|'+input.installId).digest('hex').slice(0,24);
}
export function unsupportedClient(ua){return /\b(?:turbotel|turbo\s*tel)\b/i.test(String(ua||''));}
