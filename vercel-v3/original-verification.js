'use strict';
const qs=new URLSearchParams(location.search);
const BOT_ID=qs.get('b')||qs.get('bot_id')||qs.get('id')||'';
const USER_ID=qs.get('u')||qs.get('user_id')||'';
const NONCE=qs.get('n')||'';
history.replaceState(null,'',location.pathname+location.hash);
const tg=window.Telegram?.WebApp;
const $=id=>document.getElementById(id);
let running=false,link='';
tg?.ready();tg?.expand();
const user=tg?.initDataUnsafe?.user;
$('userName').textContent=user?([user.first_name,user.last_name].filter(Boolean).join(' ')||'User'):'Telegram user';
$('userId').textContent='ID: '+(user?.id||'—');
$('avatar').textContent=(user?.first_name||'U')[0].toUpperCase();
function check(n,state,right){$('check'+n).className='check '+state;$('check'+n+'Right').textContent=right;}
function progress(n){$('scanBar').style.width=n+'%';}
function badge(state,label){$('badge').className='verified-badge '+state;$('badgeText').textContent=label;}
function result(ok,msg){
 $('scanPanel').classList.add('hidden');$('resultPanel').classList.remove('hidden');
 const cls=ok?'success':'failed';$('resultIcon').className='check-circle '+cls;$('resultIcon').textContent=ok?'✓':'⚠️';
 $('resultTitle').className=cls;$('resultTitle').textContent=ok?'Session Validated':'Verification Failed';
 $('resultSub').textContent=msg;badge(ok?'verified':'blocked',ok?'SIGNED':'FAILED');
 $('continueBtn').className='continue '+cls;$('continueBtn').textContent=ok?'Continue Securely':'Close';
 $('continueBtn').onclick=()=>{if(ok&&link){if(tg?.openTelegramLink)tg.openTelegramLink(link);else location.assign(link);}else tg?.close();};
 if(ok)try{navigator.vibrate?.([120,60,120]);}catch{}
}
function installation(){const key='wallet-dv3-install-'+BOT_ID;let id=localStorage.getItem(key);if(!/^[a-f0-9]{32}$/.test(id||'')){id=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');localStorage.setItem(key,id);}return id;}
$('agree').addEventListener('click',async()=>{
 if(running)return;running=true;$('agree').disabled=true;badge('pending','SCANNING');
 try{
 if(!tg?.initData||!BOT_ID||!USER_ID||!NONCE)throw Error('Open a new Vercel verification link from the bot. Legacy Render links cannot be used here.');
 $('scanSub').textContent='Preparing installation signal…';check(1,'running','…');progress(15);
 const installId=installation();check(1,'done','✓');progress(35);
 $('scanSub').textContent='Checking challenge format…';check(2,'running','…');
 if(!/^[1-9][0-9]{0,15}$/.test(BOT_ID)||!/^[1-9][0-9]{0,15}$/.test(USER_ID)||!/^[A-Za-z0-9_-]{43}=$/.test(NONCE))throw Error('Invalid challenge. Reopen the bot verification button.');
 check(2,'done','✓');progress(60);check(3,'running','…');$('scanSub').textContent='Validating signed Telegram session…';
 const response=await fetch('/api/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({botId:BOT_ID,userId:USER_ID,nonce:NONCE,installId,initData:tg.initData}),cache:'no-store',signal:AbortSignal.timeout(15000)});
 const data=await response.json();if(!response.ok||!data.ok||!/^[-_A-Za-z0-9]{32}$/.test(data.proof))throw Error(data.error||'Verification unavailable.');
 link='https://t.me/WalletCopyBot_Bot?start=dv4_'+data.proof;check(3,'done','✓');progress(100);
 result(true,(data.same_device?'Same browser installation signal detected. Referral eligibility may differ. ':'')+'Telegram session validated. Return to the bot to complete verification.');
 }catch(e){result(false,e.message||'Please reopen the verification link.');}
});
