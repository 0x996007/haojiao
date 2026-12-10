import assert from 'node:assert/strict';
import test from 'node:test';
import { detailSchema, scheduleQuerySchema } from '../src/data/contracts';
import { dateInShanghai, filterSchedule, scoreText, shiftDate, sortStats } from '../src/data/domain';
import { sampleDetails, sampleMatches } from '../src/data/fixtures';
import { sampleRepository } from '../src/data/repository';

test('UTC midnight boundary uses Shanghai date, including year and leap-day shifts', () => {
  assert.equal(dateInShanghai('2026-12-31T16:00:00Z'), '2027-01-01');
  assert.equal(dateInShanghai('2026-12-31T15:59:59Z'), '2026-12-31');
  assert.equal(shiftDate('2028-03-01', -1), '2028-02-29');
});
test('filter applies before pagination; pages do not overlap', () => {
  const q = scheduleQuerySchema.parse({ date: '2026-12-10', region: 'CN', pageSize: 2 });
  const first = filterSchedule(sampleMatches, q), second = filterSchedule(sampleMatches, { ...q, page: 2 });
  assert.equal(first.total, 3); assert.equal(first.items.length, 2); assert.equal(second.items.length, 1);
  assert.equal(new Set([...first.items, ...second.items].map(m => m.id)).size, 3);
  assert.ok(first.items.every(m => m.region === 'CN'));
  assert.equal(first.hasMore, true); assert.equal(second.hasMore, false);
  assert.equal(filterSchedule(sampleMatches, { ...q, status: 'cancelled' }).total, 0);
});
test('unplayed, cancelled and unknown scores are not fabricated as zero; spoiler masks results', () => {
  const match = sampleMatches[0];
  assert.equal(scoreText({ ...match, status: 'scheduled' }, false), 'VS');
  assert.equal(scoreText({ ...match, status: 'cancelled' }, false), 'VS');
  assert.equal(scoreText({ ...match, homeScore: null, awayScore: 0 }, false), '— : 0');
  assert.equal(scoreText(match, true), '•• : ••');
});
test('null statistics sort last in either direction and zero stays zero', () => {
  const rows = sampleDetails['demo-live'].stats.slice(0, 3).map((p, i) => ({ ...p, metrics: { ...p.metrics, rating: [null, 0, 1.3][i] } }));
  assert.deepEqual(sortStats(rows, 'rating').map(p => p.metrics.rating), [1.3, 0, null]);
  assert.deepEqual(sortStats(rows, 'rating', false).map(p => p.metrics.rating), [0, 1.3, null]);
});
test('all fixtures validate; map rounds sum to map score, series score counts maps', () => {
  for (const detail of Object.values(sampleDetails)) {
    detailSchema.parse(detail);
    for (const map of detail.maps) {
      assert.equal(map.rounds.filter(r => r.winner === 'home').length, map.homeRounds ?? 0);
      assert.equal(map.rounds.filter(r => r.winner === 'away').length, map.awayRounds ?? 0);
      if (map.status === 'completed') assert.equal(map.rounds.at(-1)?.winner, map.homeRounds! > map.awayRounds! ? 'home' : 'away');
    }
    if (['live', 'completed'].includes(detail.match.status)) {
      assert.equal(detail.match.homeScore, detail.maps.filter(m => m.status === 'completed' && m.homeRounds! > m.awayRounds!).length);
      assert.equal(detail.match.awayScore, detail.maps.filter(m => m.status === 'completed' && m.awayRounds! > m.homeRounds!).length);
    }
  }
});
test('invalid query and unknown entity fail explicitly', async () => {
  assert.equal(scheduleQuerySchema.safeParse({ date: '2026-02-30' }).success, false);
  assert.equal(scheduleQuerySchema.safeParse({ page: 0 }).success, false);
  assert.equal(scheduleQuerySchema.safeParse({ pageSize: 999 }).success, false);
  await assert.rejects(sampleRepository.match('unknown'));
});
test('preview scopes are explicit and preserve missing opponent values', () => {
  const detail = sampleDetails['demo-live'];
  assert.deepEqual(detail.preview.scopes.map(s => s.id), ['season', 'last5', 'last10']);
  assert.ok(detail.preview.scopes.every(s => s.comparisons.length === 8));
  assert.notDeepEqual(detail.preview.scopes[0].comparisons, detail.preview.scopes[1].comparisons);
  assert.ok(sampleDetails['demo-pacific'].preview.scopes.every(s => s.comparisons.every(c => c.away === null)));
});
test('source provenance is required by the normalized detail contract', () => {
  const detail = structuredClone(sampleDetails['demo-live']);
  assert.equal(detailSchema.safeParse({ ...detail, source: undefined }).success, false);
  assert.equal(detailSchema.safeParse({ ...detail, source: { ...detail.source, mode: 'unknown' } }).success, false);
});
