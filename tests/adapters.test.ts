import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { adaptRecorded, connectRecordedReferences } from '../server/adapters/recorded';
import { loadRecordings, RecordingError } from '../server/recordings';
import { createBff } from '../server/app';
import { recordedDetailSchema, recordedKindSchema, type RecordedKind, type RecordedRef } from '../src/data/recorded-contracts';
import { createRecordedRepository } from '../src/data/recorded-repository';

const payload = async (kind: RecordedKind) => JSON.parse(await readFile(new URL(`../api-samples/${kind}.json`, import.meta.url), 'utf8'));
test('four recorded details validate with explicit provenance and stable identities, without synthetic data', async () => {
  const records = await loadRecordings();
  assert.equal(records.length, 4);
  for (const d of records) {
    recordedDetailSchema.parse(d);
    assert.equal(d.source.mode, 'recorded');
    assert.equal(d.source.capturedOn, '2026-12-10');
    assert.ok(d.missing.length > 0);
    assert.doesNotMatch(d.id, /^demo-/);
    assert.equal('updatedAt' in d.source, false);
  }
  const team = records.find(d => d.kind === 'team'); assert.ok(team);
  assert.equal(team.name, 'Leviatán'); assert.equal(team.foundedOn, '2021-11-18');
  assert.equal(team.dissolvedOn, null); assert.equal(team.regionLabel, '美洲赛区');
  assert.equal(team.statusCode, 1); assert.ok(team.iconPath?.startsWith('/cms/'));
  const player = records.find(d => d.kind === 'player'); assert.ok(player);
  assert.equal(player.name, 'erde'); assert.equal(player.realName, 'Roberto Lobos');
  assert.equal(player.position, null); assert.equal(player.description, null); assert.equal(player.retired, false);
  assert.equal(player.currentTeam?.id, team.id); assert.equal(player.currentTeam?.available, true);
});
test('tournament preserves date precision, global region, null prize and person IDs distinct from career IDs', async () => {
  const d = adaptRecorded('tournament', await payload('tournament')); assert.equal(d.kind, 'tournament');
  if (d.kind !== 'tournament') return;
  assert.equal(d.name, '源能国际邀请赛 厦门'); assert.equal(d.edition, '2026');
  assert.equal(d.regionLabel, '全球（Global）'); assert.equal(d.startDate, '2026-12-06'); assert.equal(d.endDate, '2026-12-12');
  assert.equal(d.prize, null); assert.equal(d.maps.length, 7); assert.equal(d.participants.length, 9);
  const erde = d.participants.flatMap(p => p.players).find(p => p.person.name === 'erde'); assert.ok(erde);
  assert.equal(erde.person.id, 'rYivH2wSFKWYTIPj'); assert.equal(erde.careerId, 'tvsuYUWygscHhMlM');
  assert.notEqual(erde.person.id, erde.careerId); assert.equal(erde.rosterRole, 'starter');
  assert.equal('memberships' in d, false);
});
test('match converts milliseconds and numeric series scores; BP keeps map and game identities separate', async () => {
  const d = adaptRecorded('match', await payload('match')); assert.equal(d.kind, 'match');
  if (d.kind !== 'match') return;
  assert.equal(d.startsAt, '2026-12-10T08:00:00.000Z'); assert.equal(d.homeScore, 1); assert.equal(d.awayScore, 1);
  assert.equal(d.statusCode, 2); assert.equal(d.formatCode, 3); assert.equal('bestOf' in d, false);
  assert.equal(d.veto.length, 7); assert.equal(d.veto[6].action, 'REMAIN'); assert.equal(d.veto[6].operatorTeamId, null);
  assert.equal(d.veto[0].gameId, null); assert.notEqual(d.veto[2].mapId, d.veto[2].gameId);
  assert.equal('maps' in d, false); assert.equal('stats' in d, false);
  assert.equal(d.tournament.id, 'kHqFqBZv2hwv3K67');
});
test('only kind+ID matched recordings enable links; unrelated match tournament and teams stay unavailable', async () => {
  const records = connectRecordedReferences(await Promise.all(recordedKindSchema.options.map(async k => adaptRecorded(k, await payload(k)))));
  const refs: RecordedRef[] = [];
  for (const d of records) {
    if (d.kind === 'player' && d.currentTeam) refs.push(d.currentTeam);
    if (d.kind === 'match') { assert.equal(d.tournament.available, false); assert.ok(d.home.every(t => !t.available)); refs.push(d.tournament, ...d.home, ...d.away); }
    if (d.kind === 'tournament') refs.push(...d.participants.flatMap(p => [p.team, ...p.players.map(p => p.person)]));
  }
  for (const ref of refs) assert.equal(ref.available, records.some(d => d.kind === ref.kind && d.id === ref.id));
  assert.ok(refs.some(r => r.kind === 'player' && r.available));
});
test('bad business code, missing identity and nested schema changes reject rather than falling back', async () => {
  for (const kind of recordedKindSchema.options) {
    const raw = await payload(kind);
    assert.throws(() => adaptRecorded(kind, { ...raw, code: 403 }));
    assert.throws(() => adaptRecorded(kind, { code: 200, data: null }));
    if (kind === 'match') delete raw.data.match.match_id;
    else delete raw.data.unique_id;
    assert.throws(() => adaptRecorded(kind, raw));
  }
  const raw = await payload('tournament');
  raw.data.team_participant[0].initial_list[0].person_info.person_id = 42;
  assert.throws(() => adaptRecorded('tournament', raw));
  const player = await payload('player'); player.data.team_info = { team_id: 'known' };
  assert.throws(() => adaptRecorded('player', player));
});
test('null, missing optional data and empty strings are not converted to zero or fabricated arrays', async () => {
  const raw = await payload('match');
  raw.data.match.versus_info.main_score = '';
  raw.data.match.versus_info.guest_score = '0';
  raw.data.match.versus_info.guest_camp = null;
  raw.data.match.map_bp = null;
  delete raw.data.match.match_start_time;
  const d = adaptRecorded('match', raw); assert.equal(d.kind, 'match');
  if (d.kind !== 'match') return;
  assert.equal(d.homeScore, null); assert.equal(d.awayScore, 0); assert.deepEqual(d.away, []); assert.equal(d.startsAt, null); assert.deepEqual(d.veto, []);
  for (const value of ['abc', '-1', '1.5']) { raw.data.match.versus_info.main_score = value; assert.throws(() => adaptRecorded('match', raw)); }
  raw.data.match.versus_info.main_score = '1'; raw.data.match.match_start_time = 1796889600;
  assert.throws(() => adaptRecorded('match', raw), 'seconds cannot silently be treated as milliseconds');
  const team = await payload('team'); team.data.establish_date_str = ''; team.data.introduction = null; team.data.describe = '';
  const t = adaptRecorded('team', team); assert.equal(t.kind, 'team'); if (t.kind === 'team') { assert.equal(t.foundedOn, null); assert.equal(t.description, null); }
});
async function withServer(server: ReturnType<typeof createBff>, run: (base: string) => Promise<void>) {
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  try { await run(`http://127.0.0.1:${(server.address() as AddressInfo).port}`); }
  finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
}
test('BFF recorded index and four adapted details round-trip through client; sample lists remain explicit', async () => {
  await withServer(createBff(), async base => {
    const repo = createRecordedRepository(base);
    const index = await repo.index(); assert.equal(index.items.length, 4);
    for (const item of index.items) {
      const detail = await repo.detail(item.kind, item.id);
      assert.equal(detail.id, item.id); assert.equal(detail.source.mode, 'recorded');
    }
    const sample = await (await fetch(`${base}/v1/schedule`)).json(); assert.equal(sample.source.mode, 'sample');
    assert.equal((await fetch(`${base}/v1/adapted/team/missing`)).status, 404);
    assert.equal((await fetch(`${base}/v1/recordings?unknown=1`)).status, 400);
    const health = await (await fetch(`${base}/health`)).json(); assert.equal(health.upstreamConnected, false);
  });
});
test('adapter failure is 502, not client error or synthetic success; live mode is still unconnected', async () => {
  await withServer(createBff('sample', async () => { throw new RecordingError('invalid recording'); }), async base => {
    const response = await fetch(`${base}/v1/recordings`); assert.equal(response.status, 502);
    const body = await response.json(); assert.equal(body.error.code, 'RECORDING_INVALID'); assert.equal(body.items, undefined);
  });
  await withServer(createBff('live'), async base => { assert.equal((await fetch(`${base}/v1/recordings`)).status, 503); });
});

test('recorded client rejects kind/ID mismatch; unknown enum codes remain raw, not guessed statuses', async t => {
  const raw = await payload('match');
  raw.data.match.match_status = 999; raw.data.match.match_num_type = 99;
  const d = adaptRecorded('match', raw); assert.equal(d.kind, 'match');
  if (d.kind !== 'match') return;
  assert.equal(d.statusCode, 999); assert.equal(d.formatCode, 99);
  t.mock.method(globalThis, 'fetch', async () => Response.json(d));
  const repo = createRecordedRepository('http://local.test');
  await assert.rejects(repo.detail('team', d.id), /不匹配/);
  await assert.rejects(repo.detail('match', 'wrong-id'), /不匹配/);
  assert.equal('additional' in d, false); assert.equal('team_support' in d, false);
});
