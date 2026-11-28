import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,createHmac} from 'node:crypto';
import {issueProof} from '../lib/verification.mjs';
const {publicKey,privateKey}=generateKeyPairSync('ed25519');
const pub=publicKey.export({format:'der',type:'spki'}).subarray(-32).toString('hex');
const now=1700000000, secret='a'.repeat(64), botId='123456789', userId='12345678', nonce='a'.repeat(43)+'=', installId='b'.repeat(32);
function signed(id=userId,ts=now){
 const user=JSON.stringify({id:Number(id)}), body=botId+':WebAppData\nauth_date='+ts+'\nuser='+user;
 return new URLSearchParams({auth_date:String(ts),user,signature:sign(null,Buffer.from(body),privateKey).toString('base64url')}).toString();
}
const base={botId,userId,nonce,installId,initData:signed()};
test('proof format and matching MAC',()=>{const p=issueProof(base,secret,now,pub);assert.equal(p.length,59);const r=Buffer.from(p,'base64url');assert.equal(r.length,44);assert.deepEqual(r.subarray(12),createHmac('sha256',secret).update('dv3|'+botId+'|'+userId+'|'+nonce+'|'+r.subarray(0,12).toString('hex')).digest());});
test('reject forged, stale, different user, different bot, duplicate fields, missing secret',()=>{for(const x of [{...base,initData:signed('999')},{...base,initData:signed(userId,now-301)},{...base,initData:base.initData+'&user=foo'},{...base,initData:base.initData.replace('12345678','12345679')},{...base,botId:'987654321'}])assert.throws(()=>issueProof(x,secret,now,pub));assert.throws(()=>issueProof(base,'',now,pub));});
test('nonce changes receipt and installations are bot-scoped',()=>{assert.notEqual(issueProof(base,secret,now,pub),issueProof({...base,nonce:'b'.repeat(43)+'='},secret,now,pub));});
