'use strict';
const $=id=>document.getElementById(id);
const tg=window.Telegram?.WebApp;
const botId=new URLSearchParams(location.search).get('b')||'';
let auth=null,cursor=null;
tg?.ready();
if(tg?.initData&&botId)$('telegram').hidden=false;
async function load(next=null){
 $('status').textContent='Loading…';
 try{
 const response=await fetch('/api/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...auth,cursor:next}),cache:'no-store'});
 const data=await response.json();
 if(!response.ok||!data.ok)throw Error(data.error||'Access denied.');
 $('login').hidden=true;$('dashboard').hidden=false;
 $('rows').replaceChildren();
 for(const row of data.rows){const tr=document.createElement('tr');for(const value of [row.userId,row.botId,'Receipt issued',new Date(row.at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})]){const td=document.createElement('td');td.textContent=String(value);tr.append(td);} $('rows').append(tr);}
 if(!data.rows.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=4;td.textContent='No V3 receipts recorded yet.';tr.append(td);$('rows').append(tr);}
 $('count').textContent=String(data.rows.length);cursor=data.cursor;$('next').hidden=!cursor;$('status').textContent='';
 }catch(e){auth=null;cursor=null;$('dashboard').hidden=true;$('rows').replaceChildren();$('login').hidden=false;$('status').textContent=e.message||'Unable to load audit.';}
}
$('form').addEventListener('submit',e=>{e.preventDefault();auth={password:$('password').value};$('password').value='';load();});
$('telegram').addEventListener('click',()=>{auth={botId,initData:tg.initData};load();});
$('refresh').addEventListener('click',()=>load());
$('next').addEventListener('click',()=>load(cursor));
$('logout').addEventListener('click',()=>{auth=null;cursor=null;$('rows').replaceChildren();$('dashboard').hidden=true;$('login').hidden=false;$('status').textContent='Signed out.';});
