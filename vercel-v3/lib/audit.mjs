import { put,list,get } from '@vercel/blob';
import { createHash } from 'node:crypto';
const prefix='dv3-audit/';
export async function recordIssuance(input,proof){
 const id=createHash('sha256').update(proof).digest('hex');
 const row={botId:input.botId,userId:input.userId,status:'issued',at:new Date().toISOString()};
 await put(prefix+id+'.json',JSON.stringify(row),{access:'private',addRandomSuffix:false,allowOverwrite:true,contentType:'application/json',cacheControlMaxAge:60});
}
export async function auditPage(cursor){
 const page=await list({prefix,limit:30,...(cursor?{cursor}:{})});
 const rows=await Promise.all(page.blobs.map(async b=>{
   const item=await get(b.pathname,{access:'private'});
   if(!item||item.statusCode!==200||!item.stream)return null;
   const row=await new Response(item.stream).json();
   return {botId:row.botId,userId:row.userId,status:row.status,at:row.at};
 }));
 return {rows:rows.filter(Boolean).sort((a,b)=>b.at.localeCompare(a.at)),cursor:page.hasMore?page.cursor:null};
}
