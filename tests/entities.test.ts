import assert from 'node:assert/strict';
import test from 'node:test';
import { directoryQuerySchema, entityDetailSchema, membershipSchema } from '../src/data/entity-contracts';
import { sampleEntities } from '../src/data/entity-fixtures';
import { sampleDetails, sampleMatches, sampleSource } from '../src/data/fixtures';
import { membershipAt, matchesForPlayer } from '../src/data/entity-domain';
import { sampleRepository } from '../src/data/repository';

const entity = (kind: string, id: string) => sampleEntities.find(e => e.kind === kind && e.summary.id === id);
test('every match entity link resolves; player identity remains stable across opponents', async () => {
  for (const detail of Object.values(sampleDetails)) {
    assert.ok(entity('tournament', detail.match.tournamentId));
    for (const team of [detail.match.home, detail.match.away]) if (team) assert.equal(entity('team', team.id)?.summary.name, team.name);
    for (const player of detail.stats) {
      const profile = await sampleRepository.entity('player', player.playerId);
      assert.equal(profile.summary.name, player.name);
      assert.equal(profile.kind, 'player');
      if (profile.kind === 'player') assert.ok(profile.memberships.some(m => m.teamId === player.teamId && membershipAt(m, detail.match.startsAt)));
    }
  }
});
test('all entity fixtures validate; participants, roster, honors and history links resolve', () => {
  for (const detail of sampleEntities) {
    entityDetailSchema.parse(detail);
    assert.equal(detail.source.mode, 'sample');
    if (detail.kind === 'tournament') {
      for (const team of detail.participants) assert.ok(entity('team', team.id));
      for (const stage of detail.stages) for (const matchId of stage.matchIds) assert.ok(detail.matches.some(m => m.id === matchId));
      for (const place of detail.placements) assert.ok(detail.participants.some(t => t.id === place.teamId));
      if (detail.summary.champion) assert.equal(detail.placements[0]?.teamId, detail.summary.champion.id);
    } else {
      for (const honor of detail.honors) assert.ok(entity('tournament', honor.tournamentId));
      for (const membership of detail.memberships) { assert.ok(entity('team', membership.teamId)); assert.ok(entity('player', membership.playerId)); }
      if (detail.kind === 'team') for (const person of detail.roster) assert.ok(detail.memberships.some(m => m.playerId === person.id && membershipAt(m, sampleSource.updatedAt)));
    }
  }
});
test('membership boundary is inclusive start and exclusive end; historical matches keep old team', () => {
  const player = entity('player', 'demo-aurora-p1'); assert.ok(player?.kind === 'player');
  const [old, current] = player.memberships;
  const boundary = '2026-11-01T00:00:00Z';
  assert.equal(membershipAt(old, boundary), false); assert.equal(membershipAt(current, boundary), true);
  assert.equal(membershipSchema.safeParse({ ...old, until: old.from }).success, false);
  const historical = { ...sampleMatches[0], id: 'historical', startsAt: '2026-10-01T00:00:00Z', home: { id: old.teamId, name: '旧港竞技', shortName: 'OLD' } };
  const wrongCurrentTeam = { ...historical, id: 'wrong-current', home: sampleMatches[0].home };
  const result = matchesForPlayer([historical, wrongCurrentTeam, sampleMatches[0]], player.memberships);
  assert.deepEqual(result.map(m => m.id), ['historical', 'demo-live']);
});
test('directory combines search, region, year, level, status, identity and pagination before slicing', async () => {
  const tournaments = await sampleRepository.directory('tournament', directoryQuerySchema.parse({ region: 'CN', year: '2026', level: 'S', status: 'completed' }));
  assert.equal(tournaments.total, 1); assert.equal(tournaments.items[0].id, 'demo-autumn');
  const first = await sampleRepository.directory('player', directoryQuerySchema.parse({ role: 'player', country: '中国', pageSize: 4 }));
  const next = await sampleRepository.directory('player', directoryQuerySchema.parse({ role: 'player', country: '中国', pageSize: 4, page: 2 }));
  assert.equal(first.total, 15); assert.equal(first.hasMore, true);
  assert.equal(new Set([...first.items, ...next.items].map(i => i.id)).size, 8);
  const coach = await sampleRepository.directory('player', directoryQuerySchema.parse({ role: 'coach', search: '样例教练' }));
  assert.equal(coach.total, 1);
  const team = await sampleRepository.directory('team', directoryQuerySchema.parse({ search: ' old ', status: 'dissolved' }));
  assert.equal(team.items[0].id, 'demo-legacy');
  const none = await sampleRepository.directory('player', directoryQuerySchema.parse({ search: '不存在的人' }));
  assert.equal(none.total, 0);
});
test('invalid filters, wrong kind and missing IDs do not produce fake detail', async () => {
  assert.equal(directoryQuerySchema.safeParse({ year: 'yesterday' }).success, false);
  assert.equal(directoryQuerySchema.safeParse({ pageSize: 0 }).success, false);
  await assert.rejects(sampleRepository.entity('team', 'demo-invitational'));
  await assert.rejects(sampleRepository.entity('player', 'missing'));
});
test('coach has no fabricated player stats, legacy team has no current roster, settings remain empty', () => {
  const coach = entity('player', 'demo-coach'); assert.ok(coach?.kind === 'player');
  assert.equal(coach.metrics.length, 0); assert.equal(coach.matches.length, 0); assert.equal(coach.settings.length, 0);
  const legacy = entity('team', 'demo-legacy'); assert.ok(legacy?.kind === 'team');
  assert.equal(legacy.roster.length, 0); assert.equal(legacy.memberships.length, 1);
});

test('all directory, entity match, bracket and current-team destinations resolve with matching IDs', async () => {
  for (const kind of ['tournament', 'team', 'player'] as const) {
    const directory = await sampleRepository.directory(kind, directoryQuerySchema.parse({ pageSize: 50 }));
    for (const item of directory.items) assert.equal((await sampleRepository.entity(kind, item.id)).summary.id, item.id);
  }
  for (const detail of sampleEntities) {
    for (const match of detail.matches) assert.deepEqual((await sampleRepository.match(match.id)).match, match);
    if (detail.kind === 'player' && detail.currentTeam) assert.equal((await sampleRepository.entity('team', detail.currentTeam.id)).summary.name, detail.currentTeam.name);
    if (detail.kind === 'tournament') for (const stage of detail.stages) for (const round of stage.rounds) for (const pair of round.pairs) {
      if (pair.matchId) await sampleRepository.match(pair.matchId);
      for (const id of [pair.homeId, pair.awayId]) if (id) await sampleRepository.entity('team', id);
    }
  }
  await assert.rejects(sampleRepository.match('missing'), /未找到/);
});
