import assert from 'node:assert/strict';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import { createBff } from '../server/app';
import { UpstreamClient } from '../server/upstream/client';
import { adaptAwards, adaptBracket, adaptTournamentStats } from '../server/upstream/tournament-results';
import { createTournamentStageRepository } from '../src/data/tournament-stage-repository';

const at = '2026-12-10T00:00:00Z';
const envelope = (data: unknown) => ({code:200,data});

test('并列名次、原币种奖金和缺失占位按响应保留',()=>{
  const raw = { tournament_info:{tournament_id:'T'}, rank:'第5-6名', prize:'$1,000', score:0, participant_info:[
    { participant_id:'a', participant_type:1, name_main:'A' }, { participant_id:'b',participant_type:99,name_main:'B' },
  ] };
  const r = adaptAwards(envelope([{...raw,unique_id:'r1'},{...raw,unique_id:'r2',prize:'-'}]),'T',at);
  assert.equal(r.rows[0].rank,'第5-6名');
  assert.equal(r.rows[0].prize,'$1,000');
  assert.equal(r.rows[0].score,0);
  assert.deepEqual(r.rows[0].participants.map(p=>p.kind),['team',null]);
  assert.equal(r.rows[1].prize,null);
  assert.throws(()=>adaptAwards(envelope([{...raw,unique_id:'r1'}]),'Other',at),/UPSTREAM_SCHEMA_INVALID/);
});

test('统计保留 person ID、赛事队伍与上游精度，缺失比例不补值',()=>{
  const r = adaptTournamentStats(envelope([{
    player_info:{person_id:'p'},career_info:{id_name:'nick'},team_info:{team_id:'t',team_name_short:'T'},
    hs:27.123, kast:0, kills:14, deaths:5, heroes:[{hero_zh:'猎枭'}],
  }]),at).rows[0];
  assert.equal(r.id,'p');
  assert.equal(r.teamId,'t');
  assert.equal(r.metrics.hs,27.123);
  assert.equal(r.metrics.kast,0);
  assert.equal(r.metrics.kd,null);
  assert.deepEqual(r.heroes,['猎枭']);
  assert.throws(()=>adaptTournamentStats(envelope([{player_info:{person_id:'p'},acs:'bad'}]),at),/UPSTREAM_SCHEMA_INVALID/);
});

test('对阵只使用响应显式节点和连接，空图保持为空',()=>{
  const r = adaptBracket(envelope({elements:[
    {element_id:'a',element_type:2,x:20,data:{match_id:'m1',schedule_name:'半决赛'}},
    {element_id:'b',element_type:2,x:40,data:{match_id:'m2'}},
    {element_id:'c',element_type:5},
    {element_id:'e',element_type:3,data:{source:{cell:'a'},target:{cell:'b'}}},
    {element_id:'f',element_type:3,data:{source:{cell:'b'},target:{cell:'absent'}}},
  ]}),at);
  assert.deepEqual(r.edges,[{from:'a',to:'b'}]);
  assert.deepEqual(r.nodes.map(n=>n.matchId),['m1','m2',null]);
  assert.equal(r.nodes[2].x,null);
  assert.deepEqual(adaptBracket(envelope(null),at).nodes,[]);
});

test('赛事结果 BFF 按已核验参数请求，拒绝非法输入与上游拒绝',async()=>{
  const calls: [string, unknown][]=[];
  let denied = false;
  const client = new UpstreamClient({ signingValue:'test',key:Buffer.alloc(16),iv:Buffer.alloc(16),version:'test' },async(url,init)=>{
    const u=new URL(String(url));
    calls.push([u.pathname,init?.body ? JSON.parse(String(init.body)):Object.fromEntries(u.searchParams)]);
    return denied ? new Response('',{status:403}) : Response.json(envelope(null));
  });
  const server=createBff('live',undefined,client);
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    const base=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const load=createTournamentStageRepository(base);
    assert.deepEqual((await load('T','awards',{})).rows,[]);
    assert.deepEqual((await load('T','stats',{})).rows,[]);
    assert.deepEqual((await load('T','bracket',{stage:'S',group:'G'})).edges,[]);
    assert.deepEqual(calls,[
      ['/wiki/api/v1/tournament/get_bonus',{tournament_id:'T'}],
      ['/wiki/api/v1/tournament/get_valorant_stats',{tournament_id:['T'],full:false}],
      ['/wiki/api/v1/tournament/stage_with_bracket',{stage_id:'S',group_id:'G'}],
    ]);
    assert.equal((await fetch(base+'/v1/live/tournament-stage/T/bracket?stage=S')).status,400);
    denied=true;
    await assert.rejects(load('T','awards',{}));
    assert.equal(calls.length,4);
  } finally {await new Promise<void>(resolve=>server.close(()=>resolve()));}
});
