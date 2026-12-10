import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { adaptFullSchedule } from '../server/upstream/live-list';
import { adaptCalendar, adaptHotTournaments } from '../server/upstream/calendar';
import { scheduleQuerySchema } from '../src/data/contracts';
import { UpstreamClient, loadProtocol } from '../server/upstream/client';
async function main() {
const client = new UpstreamClient(await loadProtocol(process.env.HAOJIAO_BUNDLE_PATH));
const game_id='t2Ud5pOQlscKLbRC';
const list={game_id,page:1,page_size:12,zone_id:[],level:[],match_status:[],sort_by_start_time:2,platform:'h5'};
const cases = [
 {name:'full-first',path:'/api/v1/match/list_visitor',method:'POST' as const,body:list},
 {name:'full-second',path:'/api/v1/match/list_visitor',method:'POST' as const,body:{...list,page:2}},
 {name:'full-filter',path:'/api/v1/match/list_visitor',method:'POST' as const,body:{...list,zone_id:['IIerS4nJPeymSOTF'],level:['S'],match_status:[3]}},
 {name:'full-upcoming',path:'/api/v1/match/list_visitor',method:'POST' as const,body:{...list,match_status:[1,2,4],sort_by_start_time:1}},
 {name:'calendar-default',path:'/api/v1/match/match_calendar',method:'POST' as const,body:{game_id,date:['2026-11','2026-12','2027-01'],platform:'h5'}},
 {name:'calendar-filter',path:'/api/v1/match/match_calendar',method:'POST' as const,body:{game_id,date:['2026-11','2026-12','2027-01'],levels:['S'],zone_ids:['IIerS4nJPeymSOTF'],start_time:Date.parse('2026-11-01T00:00:00+08:00'),end_time:Date.parse('2027-01-31T23:59:59.999+08:00'),platform:'h5'}},
 {name:'hot',path:'/api/v1/hot/tournament_recommend',method:'GET' as const,body:{game_id}},
];
const evidence=[];
for(const c of cases){
 const r=await client.request(c.path,c.method,c.body);
 await writeFile(`work/upstream/results/${c.name}.json`,JSON.stringify(r.payload,null,2));
 const adapted=c.name.startsWith('full-')?adaptFullSchedule(r.payload,scheduleQuerySchema.parse({page:c.name==='full-second'?2:1,pageSize:12}),r.meta.receivedAt):c.name==='hot'?adaptHotTournaments(r.payload,r.meta.receivedAt):adaptCalendar(r.payload,{month:'2026-12',region:c.name==='calendar-filter'?'CN':'all',level:c.name==='calendar-filter'?'S':'all'},r.meta.receivedAt);
 const summary={name:c.name,path:c.path,method:c.method,request:c.body,...r.meta,adapted};
 evidence.push(summary);
 console.log(JSON.stringify({name:c.name,ok:true}));
}
const schedules=evidence.filter(e=>'total' in e.adapted).map(e=>e.adapted).filter(e=>'total' in e);
const [first,second,filtered,upcoming]=schedules;
assert.ok(second.items.every(m=>!first.items.some(a=>a.id===m.id)));
assert.ok(first.items.every((m,i)=>i===0||m.startsAt<=first.items[i-1].startsAt));
assert.ok(filtered.items.every(m=>m.level==='S'&&m.status==='completed'));
assert.ok(upcoming.items.every((m,i)=>i===0||m.startsAt>=upcoming.items[i-1].startsAt));
await writeFile('reference/full-schedule-verification.json' ,JSON.stringify(evidence,null,2));

}
main().catch(error=>{console.error(error instanceof Error ? error.message : "VERIFICATION_FAILED");process.exitCode=1;});
