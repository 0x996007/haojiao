import assert from 'node:assert/strict';
import {writeFile,readFile} from 'node:fs/promises';
import type {AddressInfo} from 'node:net';
import {UpstreamClient,loadProtocol} from '../server/upstream/client';
import {adaptMatchData,matchDataInput} from '../server/upstream/match-data';
import {createBff} from '../server/app';
import {createMatchDataRepository} from '../src/data/match-data-repository';
async function main(){
 const id='y2SNJJJmRwwrlTg7';
 const payload=matchDataInput.parse(JSON.parse(await readFile('work/upstream/results/match-rounds.json','utf8')));
 await writeFile('api-samples/verified/match-data.json',JSON.stringify(payload,null,2));
 const offline=adaptMatchData(payload,id,'2026-12-10T12:55:41.724Z');
 assert.equal(offline.maps.length,3);assert.equal(offline.maps[0].homeRounds,11);assert.equal(offline.maps[0].awayRounds,13);
 const client=new UpstreamClient(await loadProtocol(process.env.HAOJIAO_BUNDLE_PATH));
 const server=createBff('live',undefined,client);await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const repo=createMatchDataRepository(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
 const evidence=[];
 try {
  for(const matchId of [id,'FWUMPGkatzR39Sbw']) {
   const d=await repo.detail(matchId);
   evidence.push({request:{method:'GET',path:'/api/v1/match/get_valorant_round',match_id:matchId,platform:'h5'},route:`/v1/live/match-data/${matchId}`,source:d.source,
    maps:d.maps.map(m=>({id:m.id,mapId:m.mapId,number:m.number,name:m.name,homeRounds:m.homeRounds,awayRounds:m.awayRounds,rounds:m.rounds.length})),
    statsScopes:[null,...d.maps.map(m=>m.id)].map(mapId=>({mapId,all:d.stats.filter(p=>p.mapId===mapId&&p.side==='all').length,attack:d.stats.filter(p=>p.mapId===mapId&&p.side==='attack').length,defense:d.stats.filter(p=>p.mapId===mapId&&p.side==='defense').length}))});
   console.log(JSON.stringify({matchId,maps:d.maps.length,rows:d.stats.length}));
  }
  await writeFile('reference/match-data-verification.json',JSON.stringify(evidence,null,2));
 }finally{await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
