import { writeFile } from 'node:fs/promises';
import { loadProtocol, UpstreamClient } from '../server/upstream/client';
async function main() {
 const client = new UpstreamClient(await loadProtocol('work/upstream/app.js'));
 for (const kind of ['team', 'player', 'tournament'] as const) {
  const result = await client.request(`/api/v1/${kind}/list`, kind === 'player' ? 'GET' : 'POST', {game_id:'t2Ud5pOQlscKLbRC',page:1,page_size:6});
  await writeFile(`work/upstream/results/${kind}-list.json`,JSON.stringify(result.payload,null,2));
  const data = (result.payload as {data: {count:number;list:unknown[]}}).data;
  console.log(JSON.stringify({kind,...result.meta,count:data.count,items:data.list.length}));
 }
}
main().catch(e=>{console.error(e.code ?? 'FAILED');process.exitCode=1});
