import assert from 'node:assert/strict';
import test from 'node:test';
import { adaptFullSchedule, loadLiveSchedule } from '../server/upstream/live-list';
import { adaptCalendar, adaptHotTournaments, calendarRequest } from '../server/upstream/calendar';
import { scheduleQuerySchema } from '../src/data/contracts';
import { monthDays, shiftMonth } from '../src/data/calendar';
import { UpstreamClient } from '../server/upstream/client';
import { createBff } from '../server/app';
import { createBffRepository } from '../src/data/repository';
import { createScheduleExtrasRepository, calendarKey } from '../src/data/live-repository';
const at='2026-12-10T12:00:00Z';
// Synthetic boundary cases, never a live fallback.
const match={unique_id:'test-match',game_id:'t2Ud5pOQlscKLbRC',match_start_time:Date.parse('2026-12-10T16:00:00Z'),match_status:1,match_num_type:3,tournament_info:{tournament_id:'test-tour',display_name:'测试赛事'},level:'A',is_can_view:true,versus_info:{main_camp:null,guest_camp:null,main_score:'',guest_score:''}};
const protocol={signingValue:'test',key:Buffer.alloc(16),iv:Buffer.alloc(16),version:'test'};
test('完整列表保留上游页与总数，不做二次分页或本地状态过滤',()=>{
 const q=scheduleQuerySchema.parse({page:2,pageSize:12,status:'completed'});
 const r=adaptFullSchedule({code:200,data:{count:20,list:[match]}},q,at);
 assert.equal(r.total,20);assert.equal(r.page,2);assert.equal(r.items.length,1);assert.equal(r.hasMore,false);
 assert.equal(r.items[0].startsAt,'2026-12-10T16:00:00.000Z');assert.equal(r.items[0].homeScore,null);
 assert.throws(()=>adaptFullSchedule({code:200,data:{count:20,list:[match,match]}},q,at),/UPSTREAM_SCHEMA_INVALID/);
 assert.throws(()=>adaptFullSchedule({code:200,data:{count:null,list:[]}},q,at),/UPSTREAM_SCHEMA_INVALID/);
 assert.equal(adaptFullSchedule({code:200,data:{count:0,list:[]}},q,at).items.length,0);
});
test('完整赛程直接发送游客分页、真实筛选与排序，不附加周范围',async()=>{
 const client=new UpstreamClient(protocol,async(url,init)=>{
  assert.ok(String(url).endsWith('/api/v1/match/list_visitor'));
  assert.deepEqual(JSON.parse(init?.body as string),{game_id:match.game_id,page:2,page_size:12,zone_id:['IIerS4nJPeymSOTF'],level:['S'],match_status:[3],sort_by_start_time:1,platform:'h5'});
  return Response.json({code:200,data:{count:13,list:[match]}});
 });
 const r=await loadLiveSchedule(client,scheduleQuerySchema.parse({page:2,pageSize:12,region:'CN',level:'S',status:'completed',sort:'earliest'}));
 assert.equal(r.items.length,1);assert.equal(r.hasMore,false);
});
test('跨年/闰年日历使用北京时间范围，筛选参数与列表不同',()=>{
 assert.equal(shiftMonth('2026-12',1),'2027-01');assert.equal(shiftMonth('2027-01',-1),'2026-12');
 assert.equal(monthDays('2024-02').length,29);assert.equal(monthDays('2026-02').length,28);
 const body=calendarRequest({month:'2026-12',region:'CN',level:'S'});
 assert.deepEqual(body.date,['2026-11','2026-12','2027-01']);assert.deepEqual(body.zone_ids,['IIerS4nJPeymSOTF']);assert.deepEqual(body.levels,['S']);
 assert.equal(body.start_time,Date.parse('2026-11-01T00:00:00+08:00'));assert.equal(body.end_time,Date.parse('2027-02-01T00:00:00+08:00')-1);
 const plain=calendarRequest({month:'2026-12',region:'all',level:'all'});assert.equal(plain.start_time,undefined);assert.equal(plain.zone_ids,undefined);
});
test('日历缺失月/日保持未知，显式零保留，拒绝重复与非法日',()=>{
 const q={month:'2024-02',region:'all',level:'all'} as const;
 const r=adaptCalendar({code:200,data:[{date:q.month,calendar_info:[{day:1,count:0},{day:29,count:7}]}]},q,at);
 assert.equal(r.days.length,29);assert.equal(r.days[0].count,0);assert.equal(r.days[1].count,null);assert.equal(r.days[28].count,7);
 assert.ok(adaptCalendar({code:200,data:[]},q,at).days.every(d=>d.count===null));
 for(const data of [[{date:q.month,calendar_info:[{day:30,count:1}]}],[{date:q.month,calendar_info:[{day:1,count:1},{day:1,count:2}]}],[{date:q.month,calendar_info:[]},{date:q.month,calendar_info:[]}]]) assert.throws(()=>adaptCalendar({code:200,data},q,at),/UPSTREAM_SCHEMA_INVALID/);
 assert.notDeepEqual(calendarKey(q),calendarKey({...q,region:'CN'}));assert.notDeepEqual(calendarKey(q),calendarKey({...q,level:'A'}));assert.notDeepEqual(calendarKey(q),calendarKey({...q,month:'2024-03'}));
});
test('热门赛事使用真实ID，缺字段明确保留，错误不会变成空列表',()=>{
 const r=adaptHotTournaments({code:200,data:[{unique_id:'real-id',name_main:'2026',series_info:{series_name:'系列'},tournament_group_info:{name_main:'赛区'},supple_text:'阶段'}]},at);
 assert.equal(r.items[0].id,'real-id');assert.equal(r.items[0].name,'2026 系列 赛区 阶段');assert.equal(r.items[0].startDate,null);
 assert.throws(()=>adaptHotTournaments({code:200,data:[{}]},at),/UPSTREAM_SCHEMA_INVALID/);
 assert.deepEqual(adaptHotTournaments({code:200,data:[]},at).items,[]);
});
test('正常repository经BFF可访问完整赛程/日历/热门赛事，拒绝非法筛选且失败不回退',async()=>{
 let denied=false;
 const client=new UpstreamClient(protocol,async(url)=>{
  if(denied)return new Response('',{status:403});
  return Response.json({code:200,data:String(url).includes('list_visitor')?{count:1,list:[match]}:[]});
 });
 const server=createBff('live',undefined,client);await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 try {
  const address=server.address();assert.ok(address&&typeof address!=='string');const base=`http://127.0.0.1:${address.port}`;
  const repo=createBffRepository(base),extra=createScheduleExtrasRepository(base);
  assert.equal((await repo.schedule(scheduleQuerySchema.parse({}))).items[0].id,match.unique_id);
  assert.equal((await extra.calendar({month:'2026-12',region:'all',level:'all'})).days.length,31);
  assert.deepEqual((await extra.hot()).items,[]);
  for(const path of ['/v1/live/calendar?month=2026-13','/v1/live/calendar?month=2026-12&status=3','/v1/live/hot-tournaments?token=test','/v1/schedule?sort=bogus']) assert.equal((await fetch(base+path)).status,400);
  denied=true;
  await assert.rejects(extra.hot());await assert.rejects(extra.calendar({month:'2026-12',region:'all',level:'all'}));await assert.rejects(repo.schedule(scheduleQuerySchema.parse({})));
 } finally {await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
});
