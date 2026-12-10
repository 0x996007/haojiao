import { writeFile } from 'node:fs/promises';
import { loadProtocol,UpstreamClient } from '../server/upstream/client';
import { loadLiveDirectory,loadLiveSchedule } from '../server/upstream/live-list';
import { scheduleQuerySchema } from '../src/data/contracts';
async function main() {
 const client=new UpstreamClient(await loadProtocol('work/upstream/app.js'));
 const evidence=[];
 for(const [kind,search] of [['team','Fnatic'],['player','Boaster'],['tournament','2027']] as const) {
  const d=await loadLiveDirectory(client,kind,{search,page:1,pageSize:6});
  evidence.push({kind,search,total:d.total,items:d.items,source:d.source});
 }
 for(const query of [{date:'2026-12-10',region:'CN'},{date:'2026-12-10',level:'S'}]) {
  const d=await loadLiveSchedule(client,scheduleQuerySchema.parse(query));
  evidence.push({query,total:d.total,items:d.items.map(m=>({id:m.id,tournament:m.tournament,level:m.level})),source:d.source});
 }
 await writeFile('reference/live-filter-verification.json',JSON.stringify(evidence,null,2));
 console.log(JSON.stringify(evidence,null,2));
}
main().catch(e=>{console.error(e.code??'FAILED');process.exitCode=1;});
