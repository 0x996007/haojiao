import assert from 'node:assert/strict';
import test from 'node:test';
import { createCipheriv, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { UpstreamClient, UpstreamError, decodeResponse, parseProtocol, requestHeaders, type Protocol } from '../server/upstream/client';
import { loadLiveDetail } from '../server/upstream/details';
import { indexResponseSchema, calendarResponseSchema } from '../server/upstream/schedule';
import { createBff } from '../server/app';
import { createRecordedRepository } from '../src/data/recorded-repository';

// Synthetic protocol values only; real website protocol material stays outside git.
const protocol: Protocol = { signingValue: 'synthetic-signing-value', key: Buffer.from('123456789012345678901234'), iv: Buffer.from('abcdefghijklmnop'), version: 'test' };
const encrypt = (payload: unknown) => {
  const cipher = createCipheriv('aes-192-cbc', protocol.key, protocol.iv);
  return Buffer.concat([cipher.update(JSON.stringify(payload)), cipher.final()]).toString('base64');
};
const fixture = async (kind: string) => JSON.parse(await readFile(new URL(`../api-samples/${kind}.json`, import.meta.url), 'utf8'));
const responseFetch = (response: () => Response): typeof fetch => async () => response();

test('protocol extraction and SHA1 headers match public algorithm without a login token', () => {
  const bundle = 'SHA1("".concat("synthetic-signing-value").concat(t).concat(e)); AES.decrypt(e,u.enc.Utf8.parse("123456789012345678901234"),{iv:u.enc.Utf8.parse("abcdefghijklmnopqrstuvwx")});815:function(e){"version":"test"}';
  const parsed = parseProtocol(bundle);
  assert.equal(parsed.iv.toString(), 'abcdefghijklmnop');
  assert.deepEqual(parsed.key, protocol.key);
  const headers = requestHeaders(parsed, '123', 'nonce');
  assert.equal(headers['x-hj-sign'], createHash('sha1').update('synthetic-signing-valuenonce123').digest('hex'));
  assert.equal('Authorization' in headers, false); assert.equal('Cookie' in headers, false);
  assert.throws(() => parseProtocol('changed website bundle'), error => error instanceof UpstreamError && error.code === 'PROTOCOL_UNAVAILABLE');
});
test('JSON and AES-CBC/PKCS7 text responses decode; corrupt payloads fail explicitly', () => {
  const data = { code: 200, data: { name: '测试', score: null } };
  assert.deepEqual(decodeResponse(JSON.stringify(data), 'application/json; charset=utf-8', protocol), data);
  assert.deepEqual(decodeResponse(encrypt(data), 'text/plain', protocol), data);
  for (const [raw, type] of [['not-base64', 'text/plain'], ['AAAA', 'text/plain'], ['{bad', 'application/json'], ['<html/>', 'text/html']]) {
    assert.throws(() => decodeResponse(raw, type, protocol), error => error instanceof UpstreamError && error.code === 'UPSTREAM_DECODE_FAILED');
  }
});
test('request sends verified detail parameter and POST JSON to fixed host; no retries on denial or rate limit', async () => {
  let calls = 0;
  const fake: typeof fetch = async (input, init) => {
    calls++;
    const url = new URL(String(input)); assert.equal(url.origin, 'https://api.haojiao.cc');
    assert.equal(init?.redirect, 'error');
    if (init?.method === 'GET') assert.equal(url.searchParams.get('team_id'), 'known');
    else assert.deepEqual(JSON.parse(init?.body as string), { game_id: 'game', date: ['2026-12'], platform: 'h5' });
    return Response.json({ code: 200, data: {} });
  };
  const client = new UpstreamClient(protocol, fake);
  await client.detail('team', 'known');
  await client.request('/api/v1/match/match_calendar', 'POST', { game_id: 'game', date: ['2026-12'], platform: 'h5' });
  assert.equal(calls, 2); assert.ok(client.lastSuccessAt);
  await assert.rejects(client.request('https://untrusted.example', 'GET', {}), { code: 'UNSUPPORTED_ENDPOINT' });
  assert.throws(() => client.detail('team', '../bad'), { code: 'INVALID_ID' });
  for (const status of [401, 403, 429, 500]) {
    let attempts = 0;
    const failed = new UpstreamClient(protocol, async () => { attempts++; return new Response('', { status }); });
    await assert.rejects(failed.detail('team', 'known'), { code: status === 429 ? 'UPSTREAM_RATE_LIMITED' : status === 500 ? 'UPSTREAM_HTTP_ERROR' : 'UPSTREAM_DENIED' });
    assert.equal(attempts, 1); assert.equal(failed.lastSuccessAt, null);
  }
});
test('business error, schema drift, network failure, timeout and caller abort remain distinct', async () => {
  await assert.rejects(new UpstreamClient(protocol, responseFetch(() => Response.json({ code: 403, data: null }))).detail('team', 'id'), { code: 'UPSTREAM_BUSINESS_ERROR' });
  await assert.rejects(new UpstreamClient(protocol, responseFetch(() => Response.json({ data: {} }))).detail('team', 'id'), { code: 'UPSTREAM_SCHEMA_INVALID' });
  await assert.rejects(new UpstreamClient(protocol, async () => { throw new Error('private network details'); }).detail('team', 'id'), { code: 'UPSTREAM_NETWORK_ERROR' });
  const waiting: typeof fetch = async (_url, init) => new Promise((_resolve, reject) => {
    const abort = () => reject(new DOMException('Aborted', 'AbortError'));
    if (init?.signal?.aborted) abort(); else init?.signal?.addEventListener('abort', abort, { once: true });
  });
  await assert.rejects(new UpstreamClient(protocol, waiting, 10).detail('team', 'id'), { code: 'UPSTREAM_TIMEOUT', status: 504 });
  const controller = new AbortController();
  const pending = new UpstreamClient(protocol, waiting).detail('team', 'id', controller.signal);
  controller.abort(); await assert.rejects(pending, { code: 'REQUEST_CANCELLED' });
});
test('live adapter retains fetched time and nulls, checks identity, and never emits recorded provenance', async () => {
  const raw = await fixture('player');
  const client = new UpstreamClient(protocol, responseFetch(() => new Response(encrypt(raw), { headers: { 'content-type': 'text/plain' } })));
  const d = await loadLiveDetail(client, 'player', raw.data.unique_id);
  assert.equal(d.source.mode, 'live'); if (d.source.mode === 'live') assert.equal(d.source.receivedAt, client.lastSuccessAt);
  assert.equal('capturedOn' in d.source, false); assert.equal(d.kind, 'player');
  if (d.kind === 'player') { assert.equal(d.position, null); assert.equal(d.currentTeam?.available, true); }
  await assert.rejects(loadLiveDetail(client, 'player', 'different'), { code: 'UPSTREAM_SCHEMA_INVALID' });
});
async function withServer(server: ReturnType<typeof createBff>, run: (base: string) => Promise<void>) {
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  try { await run(`http://127.0.0.1:${(server.address() as AddressInfo).port}`); }
  finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
}
test('hybrid BFF live route reaches client with live source; sample and recorded routes stay separate', async () => {
  const raw = await fixture('team');
  const upstream = new UpstreamClient(protocol, responseFetch(() => Response.json(raw)));
  await withServer(createBff('hybrid', undefined, upstream), async base => {
    const before = await (await fetch(`${base}/health`)).json(); assert.equal(before.upstreamConnected, false);
    const result = await createRecordedRepository(base).detail('team', raw.data.unique_id, undefined, true);
    assert.equal(result.source.mode, 'live');
    const sample = await (await fetch(`${base}/v1/schedule`)).json(); assert.equal(sample.source.mode, 'sample');
    const recorded = await (await fetch(`${base}/v1/adapted/team/${raw.data.unique_id}`)).json(); assert.equal(recorded.source.mode, 'recorded');
    assert.equal((await fetch(`${base}/v1/live/details/team/${raw.data.unique_id}?extra=1`)).status, 400);
    const after = await (await fetch(`${base}/health`)).json(); assert.equal(after.upstreamConnected, true); assert.ok(after.lastUpstreamSuccessAt);
  });
});
test('BFF does not substitute samples for failed live requests or missing configuration', async () => {
  const failed = new UpstreamClient(protocol, responseFetch(() => new Response('', { status: 403 })));
  await withServer(createBff('hybrid', undefined, failed), async base => {
    const response = await fetch(`${base}/v1/live/details/team/known`); assert.equal(response.status, 502);
    const error = await response.json(); assert.equal(error.error.code, 'UPSTREAM_DENIED'); assert.equal(error.source, undefined);
  });
  await withServer(createBff('hybrid'), async base => { assert.equal((await fetch(`${base}/v1/live/details/team/known`)).status, 503); });
});
test('verified list and calendar fixtures preserve null opponents and omitted months, not synthetic zero counts', async () => {
  const list = indexResponseSchema.parse(await fixture('verified/schedule'));
  const calendar = calendarResponseSchema.parse(await fixture('verified/calendar'));
  assert.equal(list.data.length, 69); assert.equal(new Set(list.data.map(m => m.unique_id)).size, 69);
  assert.ok(list.data.some(m => m.versus_info.guest_camp === null));
  assert.deepEqual(calendar.data.map(m => m.date), ['2026-11', '2026-12']);
  assert.equal(calendar.data.some(m => m.date === '2027-01'), false);
  assert.equal(calendarResponseSchema.safeParse({ code: 200, data: [{ date: '2026-02', calendar_info: [{ day: 30, count: 0 }] }] }).success, false);
});
