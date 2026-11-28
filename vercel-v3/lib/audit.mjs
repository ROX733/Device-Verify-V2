import {put,list,get,del} from '@vercel/blob';
const opt={access:'private',addRandomSuffix:false,contentType:'application/json',cacheControlMaxAge:60};
const digits=/^[1-9][0-9]{0,15}$/;
async function read(path){
 const item=await get(path,{access:'private',useCache:false});
 if(!item)return null;if(item.statusCode!==200||!item.stream)throw Error('Storage read failed');return new Response(item.stream).json();
}
async function write(path,row,overwrite=false){return put(path,JSON.stringify(row),{...opt,allowOverwrite:overwrite});}
export async function claimInstallation(botId,userId,device){
 const path='dv4-install/'+botId+'/'+device+'.json';
 try{await write(path,{owner:userId});return false;}
 catch(e){const old=await read(path);if(!old||!digits.test(old.owner))throw e;return old.owner!==userId;}
}
export async function saveReceipt(r){
 await write('dv4-receipt/'+r.id+'.json',r);
 await write('dv4-bots/'+r.botId+'.json',{botId:r.botId,at:new Date().toISOString()},true);
 await write('dv4-users/'+r.botId+'/'+r.id+'.json',{botId:r.botId,userId:r.userId,status:r.same?'same_installation':'issued',at:new Date().toISOString(),network:'not checked'});
}
export async function getReceipt(id){
 if(!/^[A-Za-z0-9_-]{32}$/.test(id))return null;
 const r=await read('dv4-receipt/'+id+'.json');
 return r&&r.expires>Math.floor(Date.now()/1000)?r:null;
}
export async function auditPage(cursor){
 const p=await list({prefix:'dv4-users/',limit:30,...(cursor?{cursor}:{})});
 const rows=await Promise.all(p.blobs.map(b=>read(b.pathname)));
 const botPage=await list({prefix:'dv4-bots/',limit:100});
 const bots=await Promise.all(botPage.blobs.map(b=>read(b.pathname)));
 return {rows:rows.filter(Boolean).sort((a,b)=>b.at.localeCompare(a.at)),bots:bots.filter(Boolean),cursor:p.hasMore?p.cursor:null};
}
async function clearPrefix(prefix){
 // Bounded batch; repeated requests can finish larger datasets.
 const p=await list({prefix,limit:100});
 if(p.blobs.length)await del(p.blobs.map(b=>b.url));
 return {deleted:p.blobs.length,more:p.hasMore};
}
export async function manage(action,botId){
 if(action==='clear_users')return clearPrefix('dv4-users/');
 if(action==='clear_bots')return clearPrefix('dv4-bots/');
 if(action==='delete_bot'&&digits.test(botId)){await del('dv4-bots/'+botId+'.json');return {deleted:1,more:false};}
 throw Error('Unsupported action');
}
