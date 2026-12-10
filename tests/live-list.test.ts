import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { adaptSchedule, adaptDirectory, loadLiveSchedule, weekRange } from '../server/upstream/live-list';
import { scheduleQuerySchema } from '../src/data/contracts';
import { UpstreamClient } from '../server/upstream/client';
import { createBff } from '../server/app';
const at='2026-12-10T12:00:00Z';
const fixture=async(name:string)=>JSON.parse(await readFile(new URL(`../api-samples/verified/${name}.json`,import.meta.url),'utf8'));
const protocol={signingValue:'test',key:Buffer.alloc(16),iv:Buffer.alloc(16),version:'test'};
test('真实赛程北京时间跨日、分页和未知字段不伪造',async()=>{
 const payload=await fixture('schedule');
 const q=scheduleQuerySchema.parse({date:'2026-12-10',pageSize:3});
 const result=adaptSchedule(payload,q,at);
 assert.equal(result.source.mode,'live');assert.equal(result.items.length,3);
 assert.ok(result.items.every(m=>m.startsAt >= '2026-12-09T16:00:00.000Z' && m.startsAt<'2026-12-10T16:00:00.000Z'));
 assert.ok(result.items.every(m=>m.region===null));
 const page2=adaptSchedule(payload,{...q,page:2},at);
 assert.equal(result.total,page2.total);assert.ok(page2.items.every(m=>!result.items.some(a=>a.id===m.id)));
 const changed=structuredClone(payload);changed.data[0].match_status=999;changed.data[0].match_num_type=999;changed.data[0].versus_info.main_camp=null;changed.data[0].versus_info.main_score='';
 const edge=adaptSchedule(changed,scheduleQuerySchema.parse({}),at).items[0];
 assert.equal(edge.status,'unknown');assert.equal(edge.bestOf,null);assert.equal(edge.home,null);assert.equal(edge.homeScore,null);
 assert.throws(()=>adaptSchedule({code:200,data:[{}]},q,at),/UPSTREAM_SCHEMA_INVALID/);
});
test('周范围使用北京时间周一至周日，列表传递原站筛选ID',async()=>{
 assert.deepEqual(weekRange('2026-12-13'),{start:Date.parse('2026-12-07T00:00:00+08:00'),end:Date.parse('2026-12-13T23:59:59.999+08:00')});
 const client=new UpstreamClient(protocol,async(url,init)=>{
  assert.ok(String(url).endsWith('/api/v2/match/list_index'));
  const body=JSON.parse(init?.body as string);assert.deepEqual(body.zone_id,['IIerS4nJPeymSOTF']);assert.deepEqual(body.level,['S']);
  assert.equal(body.start_time,weekRange('2026-12-10').start);
  return Response.json({code:200,data:[]});
 });
 const result=await loadLiveSchedule(client,scheduleQuerySchema.parse({anchorDate:'2026-12-10',region:'CN',level:'S'}));
 assert.equal(result.total,0);assert.equal(result.source.mode,'live');
});
test('三个真实目录保留上游ID、名字、总数，不使用样例实体',async()=>{
 for(const kind of ['team','player','tournament'] as const) {
  const payload=await fixture(`${kind}-list`);
  const result=adaptDirectory(kind,payload,1,6,at);
  assert.equal(result.items.length,6);assert.equal(result.total,payload.data.count);assert.equal(result.source.mode,'live');
  const raw=payload.data.list[0];assert.equal(result.items[0].id,raw.team_id??raw.unique_id??raw.tournament_id);
  assert.ok(result.items.every(x=>x.name.length>0));
 }
 assert.throws(()=>adaptDirectory('team',{code:200,data:{count:1,list:[{}]}},1,6,at),/UPSTREAM_SCHEMA_INVALID/);
});
test('live BFF主赛程与目录可达，未接通路由及失败不回退样例',async()=>{
 const client=new UpstreamClient(protocol,async(url)=>Response.json(await fixture(String(url).includes('/team/list')?'team-list':'schedule')));
 const server=createBff('live',undefined,client);
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 try {
  const address=server.address();assert.ok(address&&typeof address!=='string');
  const base=`http://127.0.0.1:${address.port}`;
  const schedule=await fetch(`${base}/v1/schedule?date=2026-12-10`).then(r=>r.json());assert.equal(schedule.source.mode,'live');
  const teams=await fetch(`${base}/v1/live/catalog/team?pageSize=6`).then(r=>r.json());assert.equal(teams.source.mode,'live');assert.equal(teams.items[0].name,'Fnatic');
  assert.equal((await fetch(`${base}/v1/catalog/team`)).status,503);
  assert.equal((await fetch(`${base}/v1/live/catalog/team?page=0`)).status,400);
 } finally {await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
 const unavailable=createBff('live');await new Promise<void>(resolve=>unavailable.listen(0,'127.0.0.1',resolve));
 try {const a=unavailable.address();assert.ok(a&&typeof a!=='string');assert.equal((await fetch(`http://127.0.0.1:${a.port}/v1/schedule`)).status,503);}
 finally {await new Promise<void>(resolve=>unavailable.close(()=>resolve()));}
});

test('空赛事显示名使用真实层级名称，空BP与待定阵容仍可打开详情',async()=>{
 const {adaptRecorded}=await import('../server/adapters/recorded');
 const match=JSON.parse(await readFile(new URL('../api-samples/match.json',import.meta.url),'utf8'));
 match.data.match.tournament_info.display_name='';match.data.match.tournament_info.name_main='2026';
 match.data.match.series_info={series_name:'Spike Series'};match.data.match.tournament_group_info={name_main:'Convergence - DACH'};
 match.data.match.map_bp={available:false,actions:[]};match.data.match.versus_info.main_camp=null;
 const detail=adaptRecorded('match',match);
 assert.equal(detail.kind,'match');if(detail.kind!=='match')return;
 assert.equal(detail.tournament.name,'2026 Spike Series Convergence - DACH');assert.deepEqual(detail.home,[]);assert.deepEqual(detail.veto,[]);
 const tournament=JSON.parse(await readFile(new URL('../api-samples/tournament.json',import.meta.url),'utf8'));
 tournament.data.display_name='';tournament.data.name_main='2027';tournament.data.series_info={series_name:'冠军巡回赛'};tournament.data.tournament_group_info={name_main:'全球冠军赛'};
 assert.equal(adaptRecorded('tournament',tournament).name,'2027 冠军巡回赛 全球冠军赛');
});
