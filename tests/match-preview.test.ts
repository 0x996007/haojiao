import assert from 'node:assert/strict';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import { adaptPreview } from '../server/upstream/match-preview';
import { recentResult } from '../src/data/match-preview';
import { createPreviewRepository } from '../src/data/match-preview-repository';
import { createBff } from '../server/app';
import { UpstreamClient } from '../server/upstream/client';

const at = '2026-12-10T00:00:00.000Z';
const result = (data: unknown) => ({ code: 200, data });
const row = {
  unique_id: 'previous', match_status: 3, match_start_time: Date.parse(at),
  versus_info: { main_camp: [{ participant_id: 'A' }], guest_camp: [{ participant_id: 'B' }], main_score: '2', guest_score: '0' },
};
test('交手空态与近期胜负按历史比赛主客身份转换', () => {
  const fight = adaptPreview(result({ match_list: [] }), 'match', { section: 'fight', range: 'recent_10' }, at);
  assert.deepEqual(fight.data, { section: 'fight', matches: [] });
  const recent = adaptPreview(result({ guest_team_match: [row, { ...row, match_status: 1 }] }), 'match', { section: 'recent', range: 'recent_10' }, at);
  assert.equal(recent.data.section, 'recent');
  const [previous] = recent.data.away;
  assert.equal(recent.data.away.length, 1);
  assert.equal(recentResult(previous, ['B']), '负');
  assert.equal(recentResult(previous, ['A']), '胜');
  assert.equal(recentResult(previous, ['C']), null);
  assert.equal(recentResult({ ...previous, homeScore: null }, ['A']), null);
});

test('八项遵循上游单位，零样本不除零，特工次数与地图分母保留', () => {
  const players = adaptPreview(result([{ is_main: true, player_info: { person_id: 'P' }, round_times: 10, assists: 3, deaths: 0, assist: 9, hs: 31, hero: [{ unique_id: 'H', times: 0 }] }]), 'match', { section: 'players', range: 'season' }, at);
  assert.equal(players.data.section, 'players');
  assert.deepEqual(players.data.players[0].metrics, { Clutch: null, ACS: null, ADR: null, 'HS%': 31, 'FK/R': null, 'A/R': .3, 'D/R': 0, 'K/R': null });
  assert.equal(players.data.players[0].heroes[0].picks, 0);
  const maps = adaptPreview(result([{ map_id: 'M', main_attack_wins: 0, main_attack_times: 6 }]), 'match', { section: 'maps', range: 'recent_5' }, at);
  assert.equal(maps.data.section, 'maps');
  assert.deepEqual(maps.data.maps[0].home.attack, { wins: 0, total: 6 });
  assert.deepEqual(maps.data.maps[0].away.attack, { wins: null, total: null });
  assert.throws(() => adaptPreview(result({}), 'match', { section: 'maps', range: 'recent_5' }, at), /UPSTREAM_SCHEMA_INVALID/);
});

test('前瞻 BFF 转发已核验的范围，拒绝无效范围和上游失败', async () => {
  const requests: string[] = [];
  let denied = false;
  const client = new UpstreamClient({ signingValue: 'test', key: Buffer.alloc(16), iv: Buffer.alloc(16), version: 'test' }, async url => {
    requests.push(String(url));
    return denied ? new Response('', { status: 403 }) : Response.json(result([]));
  });
  const server = createBff('live', undefined, client);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const load = createPreviewRepository(base);
    for (const range of ['season','recent_5','recent_10'] as const) {
      assert.deepEqual(await load('match', { section: 'players', range }), { section: 'players', players: [] });
      const url = new URL(requests.at(-1)!);
      assert.ok(url.pathname.endsWith('/valorant_player'));
      assert.deepEqual(Object.fromEntries(url.searchParams), { match_id: 'match', range });
    }
    assert.equal((await fetch(base + '/v1/live/match-preview/match?section=fight&range=season')).status, 400);
    denied = true;
    await assert.rejects(load('match', { section: 'maps', range: 'recent_5' }));
    assert.equal(requests.length, 4);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
