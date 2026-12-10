import { writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { createBff } from '../server/app';
import { loadProtocol,UpstreamClient } from '../server/upstream/client';
import { scheduleSchema } from '../src/data/contracts';
import { liveDirectorySchema } from '../src/data/live-contracts';
import { recordedDetailSchema } from '../src/data/recorded-contracts';
async function main() {
 const server=createBff('live',undefined,new UpstreamClient(await loadProtocol('work/upstream/app.js')));
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
 const evidence:unknown[]=[];
 const read=async(path:string)=>{const response=await fetch(base+path);const body=await response.json();if(!response.ok)throw new Error(`${path}: ${body.error?.code}`);return body;};
 try {
  const schedule=scheduleSchema.parse(await read('/v1/schedule?date=2026-12-10&pageSize=50'));
  evidence.push({route:'/v1/schedule',date:'2026-12-10',total:schedule.total,source:schedule.source,items:schedule.items.map(m=>({id:m.id,name:`${m.home?.name??'待定'} vs ${m.away?.name??'待定'}`,homeScore:m.homeScore,awayScore:m.awayScore}))});
  const match=schedule.items.find(m=>m.home&&m.away);
  if(match) {const d=recordedDetailSchema.parse(await read(`/v1/live/details/match/${match.id}`));evidence.push({kind:'match',id:d.id,name:d.name,source:d.source});}
  for(const kind of ['team','player','tournament'] as const) {
   const list=liveDirectorySchema.parse(await read(`/v1/live/catalog/${kind}?pageSize=6`));
   const next=liveDirectorySchema.parse(await read(`/v1/live/catalog/${kind}?pageSize=6&page=2`));
   const overlap=next.items.filter(x=>list.items.some(y=>y.id===x.id)).length;
   evidence.push({kind,total:list.total,source:list.source,first:list.items[0],page2Overlap:overlap});
   if(overlap) throw new Error(`${kind} pagination overlaps`);
   const d=recordedDetailSchema.parse(await read(`/v1/live/details/${kind}/${list.items[0].id}`));
   evidence.push({kind,id:d.id,name:d.name,source:d.source});
  }
 } finally {
  console.log(JSON.stringify(evidence,null,2));
  await writeFile('reference/main-live-verification.json',JSON.stringify(evidence,null,2));
  await new Promise<void>(resolve=>server.close(()=>resolve()));
 }
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
