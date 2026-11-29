import {test} from 'node:test';
import assert from 'node:assert/strict';
import {passwordMatches,issueSession,validSession,cookieValue} from '../lib/admin-auth.mjs';
const env={DV_ADMIN_PASSWORD:'a'.repeat(48)},now=1700000000;
test('browser password requires configured strong value and rejects wrong password',()=>{assert.equal(passwordMatches('a'.repeat(48),env),true);assert.equal(passwordMatches('wrong',env),false);assert.equal(passwordMatches('a'.repeat(48),{}),false);assert.equal(passwordMatches('short',{DV_ADMIN_PASSWORD:'short'}),false);});
test('admin sessions expire, reject tampering and revoke on password rotation',()=>{const token=issueSession(env,now);assert.equal(validSession(token,env,now),true);assert.equal(validSession(token,env,now+1800),false);assert.equal(validSession(token.slice(0,-1)+(token.endsWith('a')?'b':'a'),env,now),false);assert.equal(validSession(token,{DV_ADMIN_PASSWORD:'b'.repeat(48)},now),false);assert.equal(validSession('',env,now),false);assert.equal(cookieValue('__Host-dvadmin='+token),token);assert.equal(cookieValue('__Host-dvadmin=a; __Host-dvadmin=b'),'');});
