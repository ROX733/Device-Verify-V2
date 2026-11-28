'use strict';
const $=id=>document.getElementById(id);
let cursor=null;
async function request(body){
 const response=await fetch('/api/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',credentials:'same-origin'});
 const data=await response.json();
 if(!response.ok||!data.ok)throw Error(data.error||'Access denied.');
 return data;
}
function showLogin(message=''){
 cursor=null;$('dashboard').hidden=true;$('rows').replaceChildren();$('login').hidden=false;$('status').textContent=message;
}
async function load(next=null,quiet=false){
 if(!quiet)$('status').textContent='Loading…';
 try{
 const data=await request({action:'list',cursor:next});
 $('login').hidden=true;$('dashboard').hidden=false;
 $('rows').replaceChildren();
 for(const row of data.rows){const tr=document.createElement('tr');for(const value of [row.userId,row.botId,'Receipt issued',new Date(row.at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})]){const td=document.createElement('td');td.textContent=String(value);tr.append(td);} $('rows').append(tr);}
 if(!data.rows.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=4;td.textContent='No V3 receipts recorded yet.';tr.append(td);$('rows').append(tr);}
 $('count').textContent=String(data.rows.length);cursor=data.cursor;$('next').hidden=!cursor;$('status').textContent='';
 }catch(e){showLogin(quiet?'':e.message);}
}
$('form').addEventListener('submit',async e=>{e.preventDefault();const password=$('password').value;$('password').value='';$('status').textContent='Signing in…';try{await request({action:'login',password});await load();}catch(e){showLogin(e.message);}});
$('refresh').addEventListener('click',()=>load());
$('next').addEventListener('click',()=>load(cursor));
$('logout').addEventListener('click',async()=>{try{await request({action:'logout'});showLogin('Signed out.');}catch(e){$('status').textContent='Sign out failed. Try again.';}});
load(null,true);
