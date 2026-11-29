import { createPublicKey, verify, createHmac } from 'node:crypto';
const telegramKey = 'e7bf03a2fa4602af4580703d88dda5bb59f32ed8b02a56c187fe7d34caed242d';
const digits = /^[1-9][0-9]{0,15}$/;
const hex = /^[a-f0-9]{32}$/;
const noncePattern = /^[A-Za-z0-9_-]{43}=$/;
export function validateTelegram(raw, botId, now = Math.floor(Date.now()/1000), keyHex = telegramKey) {
  if (typeof raw !== 'string' || raw.length > 10000 || !digits.test(botId)) throw Error('invalid session');
  const fields = new Map();
  for (const [k,v] of new URLSearchParams(raw)) {
    if (fields.has(k) || !/^[a-z_]+$/.test(k) || /[\r\n]/.test(v)) throw Error('invalid fields');
    fields.set(k,v);
  }
  const sig = fields.get('signature');
  const date = fields.get('auth_date');
  if (!sig || !/^[A-Za-z0-9_-]{86}={0,2}$/.test(sig) || !date || !/^\d{1,12}$/.test(date)) throw Error('invalid session');
  const ts=Number(date);
  if (ts > now+30 || now-ts > 300) throw Error('expired session');
  const body = botId+':WebAppData\n'+[...fields].filter(([k])=>k!=='hash'&&k!=='signature').sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+'='+v).join('\n');
  const key=createPublicKey({key:Buffer.concat([Buffer.from('302a300506032b6570032100','hex'),Buffer.from(keyHex,'hex')]),format:'der',type:'spki'});
  const signature=Buffer.from(sig,'base64url');
  if (signature.length!==64 || !verify(null,Buffer.from(body),key,signature)) throw Error('invalid signature');
  const user=JSON.parse(fields.get('user')||'null');
  if (!user || !Number.isSafeInteger(user.id) || !digits.test(String(user.id))) throw Error('invalid user');
  return String(user.id);
}
export function issueProof(input, secret, now, keyHex) {
  if (typeof secret!=='string' || !/^[a-f0-9]{64}$/.test(secret)) throw Error('server not configured');
  if (!input || typeof input!=='object' || typeof input.botId!=='string' || typeof input.userId!=='string' || !digits.test(input.botId) || !digits.test(input.userId) || typeof input.nonce!=='string' || !noncePattern.test(input.nonce) || typeof input.installId!=='string' || !hex.test(input.installId)) throw Error('invalid request');
  const uid=validateTelegram(input.initData,input.botId,now,keyHex);
  if(uid!==input.userId) throw Error('wrong account');
  // Bot-scoped, pseudonymous installation signal; not a hardware fingerprint.
  const device=createHmac('sha256',secret).update('install-v3|'+input.botId+'|'+input.installId).digest().subarray(0,12);
  const data='dv3|'+input.botId+'|'+uid+'|'+input.nonce+'|'+device.toString('hex');
  const mac=createHmac('sha256',secret).update(data).digest();
  return Buffer.concat([device,mac]).toString('base64url');
}
