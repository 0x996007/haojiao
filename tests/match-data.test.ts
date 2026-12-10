import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {adaptMatchData,loadMatchData} from '../server/upstream/match-data';
import {createBff} from '../server/app';
import {UpstreamClient} from '../server/upstream/client';
import {createMatchDataRepository} from '../src/data/match-data-repository';
import {matchDataKey} from '../src/data/match-data';
const id='y2SNJJJmRwwrlTg7',at='2026-12-10T12:55:41.724Z';
const fixture=async()=>JSON.parse(await readFile(new URL('../api-samples/verified/match-data.json',import.meta.url),'utf8'));
const protocol={signingValue:'test',key:Buffer.alloc(16),iv:Buffer.alloc(16),version:'test'};
test('真实三图保留单图记录ID/地图ID，70个回合与双方各5人、全场/单图/攻防独立',async()=>{
 const payload=await fixture(),d=adaptMatchData(payload,id,at);
 assert.equal(d.maps.length,3);assert.equal(d.stats.length,120);assert.equal(d.maps.reduce((n,m)=>n+m.rounds.length,0),70);
 for(const m of d.maps){
  assert.notEqual(m.id,m.mapId);assert.equal(m.rounds.length,m.homeRounds!+m.awayRounds!);
  assert.equal(m.rounds.filter(r=>r.winner==='home').length,m.homeRounds);
 }
 for(const mapId of [null,...d.maps.map(m=>m.id)])for(const side of ['all','attack','defense'])for(const camp of ['home','away'])assert.equal(d.stats.filter(p=>p.mapId===mapId&&p.side===side&&p.camp===camp).length,5);
 const p=payload.data.all[0],all=d.stats.find(r=>r.mapId===null&&r.side==='all'&&r.playerId===p.player_info.person_id)!;
 assert.equal(all.metrics.acs,p.acs);assert.equal(all.metrics.kast,p.kast);assert.equal(all.metrics.rating,p.rating);assert.equal(all.metrics.hs,p.hs);
 assert.equal(all.playerId,p.player_info.person_id);assert.notEqual(all.playerId,p.career_info?.career_id);
 assert.equal(all.metrics.multiKills,p.multi_kills.two+p.multi_kills.three+p.multi_kills.four+p.multi_kills.five);
 assert.equal(all.metrics.ace,p.multi_kills.five);assert.equal(all.metrics.clutch,1);
 assert.equal(all.metrics.diff,p.kills-p.deaths);assert.equal(all.camp,'home');
});
test('回合胜方阵营与选手攻防的枚举相反；未知枚举不猜，空回合位置不移位',async()=>{
 const payload=await fixture();payload.data.list[0].round_detail=[{win_team:1,win_camp:2,mode:1},{win_team:2,win_camp:1,mode:4},null,{win_team:99,win_camp:99,mode:99}];
 const d=adaptMatchData(payload,id,at),r=d.maps[0].rounds;
 assert.deepEqual(r[0],{number:1,winner:'home',winningSide:'attack',reason:'time'});
 assert.deepEqual(r[1],{number:2,winner:'away',winningSide:'defense',reason:'defuse'});
 assert.deepEqual(r[2],{number:3,winner:null,winningSide:null,reason:null});assert.equal(r[3].reason,null);
 const raw=payload.data.all[0],attack=d.stats.find(p=>p.mapId===null&&p.playerId===raw.player_info.person_id&&p.side==='attack')!;
 assert.equal(attack.metrics.acs,raw.side_stats.list.find((s:{side:number})=>s.side===1).acs);
 assert.equal(attack.metrics.multiKills,null);assert.equal(attack.metrics.clutch,null);assert.equal(attack.metrics.ace,null);
});
test('null与0区别保留，不把全场统计补入攻防，不从单图平均缺失全场',async()=>{
 const payload=await fixture(),p=payload.data.all[0];p.acs=null;p.kills=null;p.hs=0;p.multi_kills.available=false;p.clutches.available=false;p.side_stats.available=false;
 const d=adaptMatchData(payload,id,at),rows=d.stats.filter(r=>r.mapId===null&&r.playerId===p.player_info.person_id);
 assert.equal(rows.length,1);assert.equal(rows[0].metrics.acs,null);assert.equal(rows[0].metrics.diff,null);assert.equal(rows[0].metrics.hs,0);assert.equal(rows[0].metrics.multiKills,null);assert.equal(rows[0].metrics.clutch,null);
 payload.data.all=[];const without=adaptMatchData(payload,id,at);assert.equal(without.stats.filter(p=>p.mapId===null).length,0);assert.ok(without.stats.length>0);
 payload.data.list[0].main_score=null;assert.equal(adaptMatchData(payload,id,at).maps[0].homeRounds,null);
});
test('弃用单图不输出回合和选手，已知空响应不产生样例',async()=>{
 const payload=await fixture();payload.data.list[0].is_drop=true;
 const d=adaptMatchData(payload,id,at);assert.equal(d.maps[0].dropped,true);assert.equal(d.maps[0].rounds.length,0);assert.ok(d.stats.every(p=>p.mapId!==d.maps[0].id));
 const empty=adaptMatchData({code:200,data:{all:[],list:[]}},id,at);assert.deepEqual(empty.maps,[]);assert.deepEqual(empty.stats,[]);
});
test('身份不匹配、重复记录与损坏指标拒绝而非补值',async()=>{
 const original=await fixture();
 for(const mutate of [
  (p:typeof original)=>{p.data.list[0].match_id='other';},
  (p:typeof original)=>{p.data.list[0].player_info[0].valorant_round_id='other';},
  (p:typeof original)=>{p.data.list.push(p.data.list[0]);},
  (p:typeof original)=>{p.data.all.push(p.data.all[0]);},
  (p:typeof original)=>{p.data.all[0].acs='broken';},
  (p:typeof original)=>{p.data.all[0].side_stats.list.push(p.data.all[0].side_stats.list[0]);},
 ]){const p=structuredClone(original);mutate(p);assert.throws(()=>adaptMatchData(p,id,at),/UPSTREAM_SCHEMA_INVALID/);}
 assert.throws(()=>adaptMatchData({code:200,data:null},id,at),/UPSTREAM_SCHEMA_INVALID/);
});
test('只请求已核验GET参数，不对地图/攻防逐个抓取；非法ID不触达上游',async()=>{
 let calls=0;
 const client=new UpstreamClient(protocol,async url=>{calls++;const u=new URL(String(url));assert.equal(u.pathname,'/wiki/api/v1/match/get_valorant_round');assert.deepEqual(Object.fromEntries(u.searchParams),{match_id:id,platform:'h5'});return Response.json(await fixture());});
 await loadMatchData(client,id);assert.equal(calls,1);await assert.rejects(loadMatchData(client,'../bad'),/INVALID_ID/);assert.equal(calls,1);
 assert.notDeepEqual(matchDataKey(id),matchDataKey('other'));
});
test('repository→BFF真实数据路由、空态、非法参数、拒绝不重试不回退及取消',async()=>{
 let denied=false,calls=0;
 const client=new UpstreamClient(protocol,async()=>{calls++;return denied?new Response('',{status:403}):Response.json(await fixture());});
 const server=createBff('live',undefined,client);await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const a=server.address();assert.ok(a&&typeof a!=='string');const base=`http://127.0.0.1:${a.port}`,repo=createMatchDataRepository(base);
  const d=await repo.detail(id);assert.equal(d.maps.length,3);assert.equal(d.source.mode,'live');assert.equal(calls,1);
  assert.equal((await fetch(`${base}/v1/live/match-data/${id}?map_id=unverified`)).status,400);
  denied=true;await assert.rejects(repo.detail(id));assert.equal(calls,2);
  const controller=new AbortController();controller.abort();await assert.rejects(repo.detail(id,controller.signal));
 }finally{await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
});
