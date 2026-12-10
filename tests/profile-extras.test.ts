import assert from 'node:assert/strict';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import { adaptCareer, adaptHonors, adaptProfileMatches, adaptProfileStats, adaptSettings } from '../server/upstream/profile-extras';
import { createBff } from '../server/app';
import { UpstreamClient } from '../server/upstream/client';
import { createProfileRepository } from '../src/data/profile-repository';

const at='2026-12-10T00:00:00Z';
const response=(data:unknown)=>({code:200,data});
test('历史归属使用记录的队伍与日期，现役和历史 roster 分开',()=>{
  const rows=adaptCareer('player',response([
    {unique_id:'old',start_date:'2023/1/2',end_date:'2024/03/12',team_info:{team_id:'former',team_name:'前队'}},
    {unique_id:'new',start_date:'2024-04-12',end_date:'至今'},
  ]));
  assert.equal(rows[0].title,'队伍未提供');assert.deepEqual(rows[0].links,[]);
  assert.equal(rows[1].links[0].id,'former');
  assert.equal(rows[1].fields.find(f=>f.label==='开始日期')?.value,'2023-01-02');
  const member={unique_id:'one',player_info:{person_id:'person'},career_info:{career_id_name:'Alias',career_type:1}};
  const roster=adaptCareer('team',response({active_rosters:[member],former_rosters:[{...member,unique_id:'two'}]}));
  assert.deepEqual(roster.map(r=>r.group),['现役阵容','历史成员']);
  assert.equal(roster[0].links[0].id,'person');
});
test('荣誉保留当时队伍和源站名次，拒绝其他档案数据',()=>{
  const record={unique_id:'medal',person_id:'P',ranking:'第5-6名',tournament_info:{tournament_id:'E'},
    team_info:{team_id:'old-team',team_name:'历史队伍'}};
  const r=adaptHonors('player','P',response({count:'15',list:[record]}),1);
  assert.equal(r.rows[0].description,'第5-6名');assert.equal(r.rows[0].links[1].id,'old-team');assert.equal(r.hasMore,true);
  assert.throws(()=>adaptHonors('player','Q',response({count:'1',list:[record]}),1),/UPSTREAM_SCHEMA_INVALID/);
});
test('统计保留零值与缺值，设置只有归属匹配才展示',()=>{
  const r=adaptProfileStats('player',response({total:{hs:0,acs:234.52},hero_list:[]}));
  assert.equal(r[0].fields.find(f=>f.label==='HS%')?.value,0);
  assert.equal(r[0].fields.find(f=>f.label==='ADR')?.value,null);
  const payload=response({player_id:'p',mouse_setting:{dpi:800,sensitivity:0,raw_input_buffer:1},crosshair:null});
  assert.equal(adaptSettings(payload,'p')[0].fields[1].value,0);
  assert.throws(()=>adaptSettings(payload,'other'),/UPSTREAM_SCHEMA_INVALID/);
  assert.deepEqual(adaptSettings(response({player_id:'',mouse_setting:null}),'p'),[]);
});
test('选手赛程 count 为零仍保留满页，历史对阵使用上游 CAMP',()=>{
  const row={match_start_time:Date.parse(at),match_status:3,box_num:3,level:'A',is_can_view:true,
    tournament_info:{tournament_id:'E',display_name:'赛事'}, main:[{participant_id:'old',name_main:'旧队',name_short:'OLD'}],
    guest:null, main_score:'2', guest_score:'0'};
  const r=adaptProfileMatches('player',response({count:'0',list:Array.from({length:12},(_,i)=>({...row,unique_id:`m${i}`}))}),1,at);
  assert.equal(r.matches.length,12);assert.equal(r.hasMore,true);assert.equal(r.matches[0].home?.id,'old');
  assert.equal(r.matches[0].awayScore,0);
  assert.equal(adaptProfileMatches('player',response({count:'0',list:[]}),2,at).hasMore,false);
});
test('档案 BFF 校验区块与分页，真实参数透传且失败不回退',async()=>{
  let denied=false;
  const calls: {path:string;params:unknown}[]=[];
  const client=new UpstreamClient({signingValue:'test',key:Buffer.alloc(16),iv:Buffer.alloc(16),version:'test'},async(url,init)=>{
    const u=new URL(String(url));calls.push({path:u.pathname,params:init?.body?JSON.parse(String(init.body)):Object.fromEntries(u.searchParams)});
    return denied?new Response('',{status:403}):Response.json(response(u.pathname.endsWith('national/list')?[{unique_id:'',name:'中国'}]:null));
  });
  const server=createBff('live',undefined,client);
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    const base=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const load=createProfileRepository(base);
    assert.deepEqual((await load('player','P','career',1)).rows,[]);
    assert.deepEqual(calls[0],{path:'/wiki/api/v1/player/career_info',params:{player_id:'P',platform:'h5',career_relation:[1,2,3]}});
    assert.deepEqual(await fetch(base+'/v1/live/player-regions?parent=R').then(r=>r.json()),[{id:'',name:'中国'}]);
    assert.deepEqual(calls[1].params,{platform:'h5',select_parent_national:true,parent_id:'R'});
    assert.equal((await fetch(base+'/v1/live/profile/player/P/career?page=2')).status,400);
    denied=true;await assert.rejects(load('player','P','settings',1));
    assert.equal(calls.length,3);
  }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));}
});
