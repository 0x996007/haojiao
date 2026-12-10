import assert from 'node:assert/strict';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import { createBff } from '../server/app';
import { detailSchema, scheduleSchema } from '../src/data/contracts';

async function withBff(mode: string, run: (base: string) => Promise<void>) {
  const server = createBff(mode);
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  try { await run(`http://127.0.0.1:${(server.address() as AddressInfo).port}`); }
  finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
}
test('BFF schedule, detail and recorded samples have explicit provenance', async () => {
  await withBff('sample', async base => {
    const response = await fetch(`${base}/v1/schedule?date=2026-12-10&pageSize=2`);
    assert.equal(response.status, 200);
    const schedule = scheduleSchema.parse(await response.json());
    assert.equal(schedule.source.mode, 'sample'); assert.equal(schedule.total, 4); assert.equal(schedule.hasMore, true);
    const detail = detailSchema.parse(await (await fetch(`${base}/v1/matches/${schedule.items[0].id}`)).json());
    assert.equal(detail.match.id, schedule.items[0].id);
    for (const kind of ['team', 'player', 'tournament', 'match']) {
      const recorded = await (await fetch(`${base}/v1/recorded/${kind}`)).json();
      assert.equal(recorded.source.mode, 'recorded'); assert.equal(recorded.payload.code, 200);
    }
  });
});
test('BFF rejects invalid input, unknown entities and writes', async () => {
  await withBff('sample', async base => {
    assert.equal((await fetch(`${base}/v1/schedule?page=-1`)).status, 400);
    assert.equal((await fetch(`${base}/v1/schedule?date=2026-02-30`)).status, 400);
    assert.equal((await fetch(`${base}/v1/schedule?unverified=1`)).status, 400);
    assert.equal((await fetch(`${base}/v1/matches/unknown`)).status, 404);
    assert.equal((await fetch(`${base}/v1/schedule`, { method: 'POST' })).status, 405);
  });
});
test('live mode never silently falls back to samples', async () => {
  await withBff('live', async base => {
    const response = await fetch(`${base}/v1/schedule`);
    assert.equal(response.status, 503);
    const body = await response.json(); assert.equal(body.error.code, 'UPSTREAM_NOT_CONFIGURED'); assert.equal(body.items, undefined);
    const health = await (await fetch(`${base}/health`)).json(); assert.equal(health.upstreamConnected, false);
  });
});
test('entity catalogs and details work over HTTP; invalid and unavailable modes stay explicit', async () => {
  await withBff('sample', async base => {
    for (const kind of ['tournament', 'team', 'player']) {
      const response = await fetch(`${base}/v1/catalog/${kind}?pageSize=2`);
      assert.equal(response.status, 200);
      const catalog = await response.json(); assert.equal(catalog.items.length, 2); assert.equal(catalog.source.mode, 'sample');
      const detail = await (await fetch(`${base}/v1/entities/${kind}/${catalog.items[0].id}`)).json();
      assert.equal(detail.summary.id, catalog.items[0].id); assert.equal(detail.kind, kind); assert.equal(detail.source.mode, 'sample');
    }
    assert.equal((await fetch(`${base}/v1/catalog/player?page=-1`)).status, 400);
    assert.equal((await fetch(`${base}/v1/catalog/team?token=unrecognized`)).status, 400);
    assert.equal((await fetch(`${base}/v1/entities/team/missing`)).status, 404);
    assert.equal((await fetch(`${base}/v1/entities/team/demo-invitational`)).status, 404);
  });
  await withBff('live', async base => {
    assert.equal((await fetch(`${base}/v1/catalog/team`)).status, 503);
    assert.equal((await fetch(`${base}/v1/entities/player/demo-aurora-p1`)).status, 503);
  });
});
