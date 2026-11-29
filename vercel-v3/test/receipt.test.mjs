import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,verify} from 'node:crypto';
import {makeReceipt,messageOf,deviceSignal,unsupportedClient} from '../lib/receipt.mjs';
test('receipt bound to bot, account, nonce, installation and expiry',()=>{const {privateKey,publicKey}=generateKeyPairSync('ed25519');const input={botId:'123',userId:'456',nonce:'a'.repeat(43)+'=',installId:'a'.repeat(32)};const r=makeReceipt(input,true,deviceSignal(input,'b'.repeat(64)),privateKey,1700000000);assert.equal(r.id.length,32);assert.equal(r.expires,1700000300);assert.equal(verify(null,Buffer.from(messageOf(r)),publicKey,Buffer.from(r.signature,'hex')),true);assert.equal(verify(null,Buffer.from(messageOf({...r,userId:'789'})),publicKey,Buffer.from(r.signature,'hex')),false);assert.equal(verify(null,Buffer.from(messageOf({...r,same:false})),publicKey,Buffer.from(r.signature,'hex')),false);});
test('unofficial client check is a limited user-agent heuristic',()=>{assert.equal(unsupportedClient('TurboTel'),true);assert.equal(unsupportedClient('Telegram Android'),false);});
