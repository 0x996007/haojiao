import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { createBff } from '../server/app';
import { UpstreamClient, loadProtocol } from '../server/upstream/client';
import { createProfileRepository } from '../src/data/profile-repository';
import { createLiveDirectoryRepository } from '../src/data/live-repository';

async function main() {
  const server = createBff('live',undefined,new UpstreamClient(await loadProtocol(process.env.HAOJIAO_BUNDLE_PATH)));
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const load = createProfileRepository(url);
    const directory = createLiveDirectoryRepository(url);
    const evidence: unknown[] = [];
    for (const [kind,id] of [['team','1dcrEchr3gawICgu'],['player','rYivH2wSFKWYTIPj']] as const) {
      for (const section of ['career','honors','matches','stats'] as const) {
        const r = await load(kind,id,section,1);
        assert.ok(r.rows.length || r.matches.length);
        const groups=Object.fromEntries([...new Set(r.rows.map(x=>x.group))].map(g=>[g,r.rows.filter(x=>x.group===g).length]));
        evidence.push({kind,id,section,groups,matches:r.matches.length,hasMore:r.hasMore,at:r.source.updatedAt});
        console.log(kind,section,r.rows.length,r.matches.length);
      }
    }
    const first = await load('player','rYivH2wSFKWYTIPj','matches',1);
    const second = await load('player','rYivH2wSFKWYTIPj','matches',2);
    assert.ok(second.matches.length);
    assert.ok(second.matches.every(m=>!first.matches.some(n=>n.id===m.id)));
    const roots = await fetch(url+'/v1/live/player-regions').then(r=>r.json());
    const asia = roots.find((r:{name:string})=>r.name==='亚洲');
    const children = await fetch(url+'/v1/live/player-regions?parent='+encodeURIComponent(asia.id)).then(r=>r.json());
    assert.ok(children.length);
    evidence.push({section:'player-match-pagination',page2:second.matches.length,overlap:0});
    evidence.push({section:'player-regions',roots:roots.length,asiaChildren:children.length});
    const empty = await load('player','rYivH2wSFKWYTIPj','settings',1);
    const filled = await load('player','8pE1b6eKyQdsbNSD','settings',1);
    assert.equal(empty.rows.length,0);
    assert.equal(filled.rows.length,5);
    evidence.push({section:'settings',empty:empty.id,filled:filled.id,groups:filled.rows.map(r=>r.title)});
    for(const [kind,filters] of [
      ['team',{region:'CN',teamStatus:'1'}],['player',{careerType:'2'}],['player',{country:'中国',careerType:'1'}],
    ] as const){
      const result=await directory.directory(kind,filters && 'country' in filters?'Ye':'',1,undefined,filters);
      assert.ok(result.items.length);
      evidence.push({section:'catalog',kind,filters,total:result.total});
    }
    await writeFile('reference/profile-verification.json',JSON.stringify(evidence,null,2)+'\n');
  } finally {
    await new Promise<void>(resolve=>server.close(()=>resolve()));
  }
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
