'use strict';
const tg=window.Telegram?.WebApp;
const statusEl=document.getElementById('status'), button=document.getElementById('verify'), back=document.getElementById('return');
const p=new URLSearchParams(location.search);
const botId=p.get('b')||'', userId=p.get('u')||'', nonce=p.get('n')||'';
history.replaceState(null,'',location.pathname+location.hash);
tg?.ready();
function installation() {
  let id=localStorage.getItem('wallet-dv3-install-'+botId);
  if(!/^[a-f0-9]{32}$/.test(id||'')){
    id=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
    localStorage.setItem('wallet-dv3-install-'+botId,id);
  }
  return id;
}
button.addEventListener('click',async()=>{
  button.disabled=true;statusEl.textContent='Verifying signed Telegram session…';
  try{
    if(!tg?.initData||!botId||!userId||!nonce) throw Error('Open the verification button inside Telegram.');
    const installId=installation();
    const response=await fetch('/api/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({botId,userId,nonce,installId,initData:tg.initData}),cache:'no-store',signal:AbortSignal.timeout(12000)});
    const data=await response.json();
    if(!response.ok||!data.ok||!/^[-_A-Za-z0-9]{59}$/.test(data.proof)) throw Error(data.error||'Verification unavailable.');
    const link='https://t.me/WalletCopyBot_Bot?start=dv_'+data.proof;
    back.href=link;back.hidden=false;
    back.onclick=(e)=>{if(tg?.openTelegramLink){e.preventDefault();tg.openTelegramLink(link);}};
    statusEl.textContent='Session validated. Return to the bot and press Start if prompted to complete verification.';
  }catch(e){statusEl.textContent=e.message||'Please try again.';button.disabled=false;}
});