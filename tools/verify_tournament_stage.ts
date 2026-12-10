import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { createBff } from '../server/app';
import { loadProtocol, UpstreamClient } from '../server/upstream/client';
import { createLiveDirectoryRepository } from '../src/data/live-repository';
import { createTournamentStageRepository } from '../src/data/tournament-stage-repository';

async function main() {
  const client = new UpstreamClient(await loadProtocol(process.env.HAOJIAO_BUNDLE_PATH));
  const server = createBff('live', undefined, client);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const filters = { region: 'CN', level: 'S', year: '2026', eventStatus: '3' } as const;
    const directory = await createLiveDirectoryRepository(base).directory('tournament', '', 1, undefined, filters);
    const load = createTournamentStageRepository(base);
    const id = 'aJ2a9NTGusnpq6cm';
    const stages = await load(id, 'stages', {});
    const standings = await load(id, 'standings', { stage: 'mJyAdIoidNij9eeh' });
    const empty = await load(id, 'matches', { stage: 'mJyAdIoidNij9eeh' });
    const matches = await load(id, 'matches', { stage: 'ZSx1S7g2SLnL6EQG', group: 'pQwwA9b6eeR2tP4f' });
    assert.ok(directory.total > 0);
    assert.equal(stages.stages.length, 3);
    assert.equal(standings.tables.length, 2);
    assert.equal(empty.total, 0);
    assert.equal(matches.total, 3);
    await writeFile('reference/tournament-stage-verification.json', JSON.stringify({
      tournamentId: id, filters, directoryTotal: directory.total, stages: stages.stages,
      tables: standings.tables.map(t => ({ id: t.id, groupId: t.groupId, rows: t.rows.length })),
      emptyStageMatches: empty.total, groupMatches: matches.items.map(m => ({ id: m.id, round: m.stage })),
      verifiedAt: matches.source.updatedAt,
    }, null, 2) + '\n');
    console.log('赛事筛选、阶段、分组积分、非空及空对阵通过真实 BFF 验证。');
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}
main().catch(e => { console.error(e instanceof Error ? e.message : 'VERIFICATION_FAILED'); process.exitCode = 1; });
