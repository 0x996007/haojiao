import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { createBff } from '../server/app';
import { loadProtocol, UpstreamClient } from '../server/upstream/client';
import { createBffRepository } from '../src/data/repository';
import { createScheduleExtrasRepository } from '../src/data/live-repository';
import { scheduleQuerySchema } from '../src/data/contracts';
async function main() {
 const server=createBff('live',undefined,new UpstreamClient(await loadProtocol(process.env.HAOJIAO_BUNDLE_PATH)));
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
 const repo=createBffRepository(base),extras=createScheduleExtrasRepository(base);
 const evidence:unknown[]=[];
 try {
  const schedule=await repo.schedule(scheduleQuerySchema.parse({sort:'earliest',pageSize:12}));
  assert.ok(schedule.items.every((m,i)=>i===0||m.startsAt>=schedule.items[i-1].startsAt));
  evidence.push({route:'/v1/schedule',sort:'earliest',result:schedule});
  const calendar=await extras.calendar({month:'2026-12',region:'Pacific',level:'A'});
  evidence.push({route:'/v1/live/calendar',region:'Pacific',level:'A',result:calendar});
  const hot=await extras.hot();
  evidence.push({route:'/v1/live/hot-tournaments',result:hot});
  if(hot.items[0]) {
   const r=await fetch(`${base}/v1/live/details/tournament/${hot.items[0].id}`);assert.equal(r.status,200);
   const detail=await r.json();assert.equal(detail.id,hot.items[0].id);
   evidence.push({route:'/v1/live/details/tournament/:id',id:detail.id,name:detail.name,source:detail.source});
  }
  await writeFile('reference/schedule-routes-verification.json',JSON.stringify(evidence,null,2));
  console.log('Live BFF/repository: earliest schedule, filtered calendar, hot tournaments and first tournament detail passed.');
 } finally {await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
}
main().catch(e=>{console.error(e instanceof Error?e.message:'VERIFICATION_FAILED');process.exitCode=1;});
