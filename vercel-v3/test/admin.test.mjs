import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {adminAuthorized} from '../lib/admin-auth.mjs';
const {publicKey,privateKey}=generateKeyPairSync('ed25519');
const pub=publicKey.export({format:'der',type:'spki'}).subarray(-32).toString('hex');
const now=1700000000,botId='123456789';
function input(uid,ts=now){const user=JSON.stringify({id:uid});const body=botId+':WebAppData\nauth_date='+ts+'\nuser='+user;return {botId,initData:new URLSearchParams({auth_date:String(ts),user,signature:sign(null,Buffer.from(body),privateKey).toString('base64url')}).toString()};}
test('Telegram admin allowlist is enforced server-side',()=>{const env={DV_ADMIN_IDS:'42',DEVICE_VERIFY_BOT_ID:botId};assert.equal(adminAuthorized(input(42),env,now,pub),true);assert.equal(adminAuthorized(input(43),env,now,pub),false);assert.equal(adminAuthorized(input(42,now-301),env,now,pub),false);assert.equal(adminAuthorized({...input(42),botId:'987654321'},env,now,pub),false);assert.equal(adminAuthorized({},env,now,pub),false);});
test('browser password disabled by default and requires strong configured value',()=>{assert.equal(adminAuthorized({password:'x'},{}),false);assert.equal(adminAuthorized({password:'x'},{DV_ADMIN_PASSWORD:'x'}),false);assert.equal(adminAuthorized({password:'a'.repeat(32)},{DV_ADMIN_PASSWORD:'a'.repeat(32)}),true);assert.equal(adminAuthorized({password:'b'.repeat(32)},{DV_ADMIN_PASSWORD:'a'.repeat(32)}),false);});
