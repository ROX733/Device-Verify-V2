'use strict';
const $=id=>document.getElementById(id);let cursor=null,records=[],filter='',registry=[];
async function request(body){const response=await fetch('/api/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',credentials:'same-origin'});const data=await response.json();if(!response.ok||!data.ok)throw Error(data.error||'Access denied.');return data;}
function showLogin(msg=''){records=[];cursor=null;filter='';$('dashboard').hidden=true;$('login').hidden=false;$('rows').replaceChildren();$('bots').replaceChildren();$('loginError').textContent=msg;$('loginError').hidden=!msg;}
function cell(tr,value,cls){const td=document.createElement('td');if(cls)td.className=cls;td.textContent=String(value);tr.append(td);return td;}
function empty(table,n,msg){const tr=document.createElement('tr');const td=cell(tr,msg,'empty');td.colSpan=n;table.append(tr);}
function stamp(s){return new Date(s).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'});}
function render(){
 const bots=new Map(registry.map(b=>[b.botId,{count:0,at:b.at}]));for(const row of records){let b=bots.get(row.botId);if(!b){b={count:0,at:row.at};bots.set(row.botId,b);}b.count++;if(row.at>b.at)b.at=row.at;}
 $('botCount').textContent=bots.size;$('botLabel').textContent='('+bots.size+')';$('count').textContent=records.length;$('sameCount').textContent=records.filter(r=>r.status==='same_installation').length;
 $('bots').replaceChildren();for(const [id,b] of bots){const tr=document.createElement('tr');cell(tr,'—','bot');cell(tr,id);cell(tr,'—');cell(tr,b.count,'b-success');cell(tr,'—');cell(tr,'—');cell(tr,stamp(b.at));const td=cell(tr,'');const btn=document.createElement('button');btn.className='btn view';btn.textContent='View';btn.onclick=()=>{filter=id;render();};td.append(btn);const del=document.createElement('button');del.className='btn danger';del.textContent='Delete';del.onclick=()=>manage('delete_bot',id);td.append(del);$('bots').append(tr);}
 if(!bots.size)empty($('bots'),8,'No Vercel bot receipts recorded yet.');
 const shown=records.filter(r=>!filter||r.botId===filter);$('userLabel').textContent='('+shown.length+')';$('filter').hidden=!filter;$('filter').textContent='Showing users for Telegram Bot ID: '+filter;$('rows').replaceChildren();
 shown.forEach((r,i)=>{const tr=document.createElement('tr');[i+1,r.userId,'—',r.botId,r.status==='same_installation'?'Same installation':'Receipt issued','Not recorded','Not recorded','Not collected',stamp(r.at)].forEach((v,j)=>cell(tr,v,j===4?'b-open':undefined));$('rows').append(tr);});if(!shown.length)empty($('rows'),9,'No user records found.');
 $('next').hidden=!cursor;
}
async function load(more=false,quiet=false){try{const data=await request({action:'list',cursor:more?cursor:null});records=more?records.concat(data.rows):data.rows;cursor=data.cursor;registry=data.bots||[];$('login').hidden=true;$('dashboard').hidden=false;$('status').textContent='';render();}catch(e){showLogin(quiet?'':e.message);}}
$('form').addEventListener('submit',async e=>{e.preventDefault();const password=$('password').value;$('password').value='';try{await request({action:'login',password});await load();}catch(e){showLogin(e.message);}});
$('refresh').onclick=()=>load();$('next').onclick=()=>load(true);$('all').onclick=()=>{filter='';render();};$('logout').onclick=async()=>{try{await request({action:'logout'});showLogin();}catch(e){$('status').textContent=e.message;}};async function manage(action,botId=''){if(!confirm('Delete selected Vercel records? This does not delete Telegram users or historical Render data.'))return;try{const data=await request({action,botId,confirm:action});await load();$('status').textContent='Deleted '+data.deleted+' record(s).'+(data.more?' Repeat to clear remaining records.':'');}catch(e){$('status').textContent=e.message;}}
$('clearBots').onclick=()=>manage('clear_bots');$('clearUsers').onclick=()=>manage('clear_users');load(false,true);
