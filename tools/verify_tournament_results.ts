import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { createBff } from '../server/app';
import { loadProtocol, UpstreamClient } from '../server/upstream/client';
import { createRecordedRepository } from '../src/data/recorded-repository';
import { createTournamentStageRepository } from '../src/data/tournament-stage-repository';

async function main() {
  const client = new UpstreamClient(await loadProtocol(process.env.HAOJIAO_BUNDLE_PATH));
  const server = createBff('live', undefined, client);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const id = 'ROnDIFJUFQcvcffT';
    const load = createTournamentStageRepository(url);
    const core = await createRecordedRepository(url).detail('tournament',id,undefined,true);
    assert.equal(core.kind,'tournament');
    assert.equal(core.champion?.name,'TYLOO');
    const awards = await load(id,'awards',{});
    const stats = await load(id,'stats',{});
    const bracket = await load(id,'bracket',{stage:'IcOpJV35UgDfvegx', group:'LyGZqTTKo8TzSC9G'});
    const prize = await load('x58jnA1dv1CyStZm','awards',{});
    assert.ok(awards.rows.length && stats.rows.length);
    assert.equal(awards.rows[0].prize,null);
    assert.equal(prize.rows[0].prize,'$1,000,000');
    assert.equal(bracket.nodes.length,0);
    await writeFile('reference/tournament-results-verification.json', JSON.stringify({
      verifiedAt: stats.source.updatedAt, id, champion: core.champion, awards: awards.rows.length,
      stats: stats.rows.length, firstStat: stats.rows[0], globalPrize: prize.rows[0].prize,
      bracketNodes: bracket.nodes.length,
      additionalEmptyUpstreamBrackets: [
        ['ZQe3KLb9ntACnags','gy4IZj13RuIvpFnV','gljdrCTSxSg4ZLP5'],
        ['x58jnA1dv1CyStZm','Fr31Kk8vhcdEpGVf','IVPkDgxzMvujiTRD'],
        ['kHqFqBZv2hwv3K67','Q4bwwsy5H1OhAWgS','my16P4inVZFVMzKw'],
      ],
    },null,2)+'\n');
  } finally { await new Promise<void>(resolve=>server.close(()=>resolve())); }
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
