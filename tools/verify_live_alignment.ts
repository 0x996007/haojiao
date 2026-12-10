import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { createBff } from '../server/app';
import { UpstreamClient, loadProtocol } from '../server/upstream/client';
import { createBffRepository } from '../src/data/repository';
import { createLiveDirectoryRepository } from '../src/data/live-repository';
import { createRecordedRepository } from '../src/data/recorded-repository';
import { createMatchDataRepository } from '../src/data/match-data-repository';
import { scheduleQuerySchema } from '../src/data/contracts';
import { dateInShanghai, scoreText } from '../src/data/domain';
import { imageUrl } from '../src/data/image-url';

class ObservedClient extends UpstreamClient {
  readonly observed = new Map<string, unknown>();
  override async request(...args: Parameters<UpstreamClient['request']>) {
    const response=await super.request(...args);
    this.observed.set(args[0],response.payload);
    return response;
  }
  raw(path: string) {
    return (this.observed.get(path) as {data:any}).data;
  }
}
async function main(){
  const client=new ObservedClient(await loadProtocol(process.env.HAOJIAO_BUNDLE_PATH));
  const server=createBff('live',undefined,client);
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const evidence:unknown[]=[];
  try{
    const dir=createLiveDirectoryRepository(base),core=createRecordedRepository(base);
    for(const [kind,search,matchId] of [
      ['tournament','源能国际邀请赛','aJ2a9NTGusnpq6cm'],
      ['team','Leviatán','1dcrEchr3gawICgu'],
      ['player','erde','rYivH2wSFKWYTIPj'],
    ] as const){
      const list=await dir.directory(kind,search,1);
      const dirRaw=client.raw('/api/v1/'+kind+'/list');
      const rawRow=dirRaw.list.find((r:{team_id?:string;tournament_id?:string;unique_id?:string})=>
        (r.team_id??r.tournament_id??r.unique_id)===matchId);
      const row=list.items.find(r=>r.id===matchId);
      assert.ok(row&&rawRow);
      assert.equal(list.total,Number(dirRaw.count));
      assert.equal(row.iconUrl,imageUrl(rawRow.icon));
      const detail=await core.detail(kind,row.id,undefined,true);
      const baseRaw=client.raw('/api/v1/'+kind+'/base');
      assert.equal(detail.id,baseRaw.unique_id);
      assert.equal(detail.iconUrl,imageUrl(baseRaw.icon));
      if(detail.kind==='player') assert.equal(detail.currentTeam?.id,baseRaw.team_info?.team_id);
      const map=detail.kind==='tournament'?detail.maps.find(m=>m.iconUrl):undefined;
      if(map) assert.equal(map.iconUrl,imageUrl(baseRaw.maps.find((m:{map_id:string})=>m.map_id===map.id).icon));
      evidence.push({menu:kind,search,id:row.id,name:detail.name,iconUrl:detail.iconUrl,map:map?.iconUrl});
    }
    const schedule=await createBffRepository(base).schedule(scheduleQuerySchema.parse({date:'2026-12-10',pageSize:12}));
    const rawSchedule=client.raw('/api/v2/match/list_index');
    assert.equal(schedule.total,rawSchedule.filter((m:{match_start_time:number})=>dateInShanghai(new Date(m.match_start_time).toISOString())==='2026-12-10').length);
    const item=schedule.items.find(m=>m.home&&m.away);
    assert.ok(item);
    const match=await core.detail('match',item.id,undefined,true);
    assert.equal(match.kind,'match');
    assert.equal(match.tournament.id,item.tournamentId);
    assert.equal(match.home[0]?.id,item.home?.id);
    assert.equal(match.away[0]?.id,item.away?.id);
    assert.equal(match.homeScore,item.homeScore);
    assert.equal(match.awayScore,item.awayScore);
    assert.equal(scoreText(item,true),'•• : ••');
    const liveData=await createMatchDataRepository(base).detail('y2SNJJJmRwwrlTg7');
    const map=liveData.maps[0];
    assert.equal(map.iconUrl,imageUrl(client.raw('/api/v1/match/get_valorant_round').list[0].map.icon));
    evidence.push({menu:'schedule',date:'2026-12-10',total:schedule.total,matchId:item.id,home:match.home[0]?.id,away:match.away[0]?.id,tournament:match.tournament.id,
      matchMap:{id:map.mapId,iconUrl:map.iconUrl},scoreHidden:true});
    const assets=['/cms/20240516/1715851165670.png','/cms/20260925/1790343002308.png','/cms/20240613/1718259564729.png'];
    for(const path of assets){
      const url=imageUrl(path)!;
      const r=await fetch(url,{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(8000)});
      assert.equal(r.status,200);
      assert.ok(r.headers.get('content-type')?.startsWith('image/'));
      evidence.push({asset:url,status:r.status,contentType:r.headers.get('content-type')});
    }
    await writeFile('reference/live-alignment-verification.json',JSON.stringify({at:new Date().toISOString(),checks:evidence},null,2)+'\n');
    console.log('四菜单、真实详情 ID/字段、比赛关联和 CDN 验证通过。');
  }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
