import assert from 'node:assert/strict';
import test from 'node:test';
import { DataError, dataErrorMessage, fetchJson } from '../src/data/errors';
import { createBffRepository } from '../src/data/repository';
import { detailSchema, scheduleQuerySchema } from '../src/data/contracts';
import { sampleDetails, sampleSource } from '../src/data/fixtures';

const q = scheduleQuerySchema.parse({});
const base = 'http://local.test';
test('client reports HTTP, network, JSON and schema failures without sample fallback, then recovers', async t => {
  const repo = createBffRepository(base);
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));
  await assert.rejects(repo.schedule(q), /尚未接通真实数据/);
  fetchMock.mock.mockImplementation(async () => new Response('', { status: 404 }));
  await assert.rejects(repo.match('missing'), /未找到/);
  fetchMock.mock.mockImplementation(async () => { throw new TypeError('Network request failed'); });
  await assert.rejects(repo.schedule(q), /无法连接数据服务/);
  fetchMock.mock.mockImplementation(async () => new Response('<html>not json</html>'));
  await assert.rejects(repo.schedule(q), /无法读取的内容/);
  fetchMock.mock.mockImplementation(async () => Response.json({ items: [] }));
  await assert.rejects(repo.schedule(q), error => {
    assert.match(dataErrorMessage(error as Error), /数据格式不符合/);
    assert.doesNotMatch(dataErrorMessage(error as Error), /Zod|invalid_type/);
    return true;
  });
  fetchMock.mock.mockImplementation(async () => Response.json({ items: [], total: 0, page: 1, pageSize: 10, hasMore: false, source: sampleSource }));
  const recovered = await repo.schedule(q);
  assert.equal(recovered.total, 0);
  assert.deepEqual(recovered.items, []);
  assert.equal(recovered.source.mode, 'sample');
});
test('client rejects a mismatched match and wrong entity response', async t => {
  const repo = createBffRepository(base);
  t.mock.method(globalThis, 'fetch', async () => Response.json(sampleDetails['demo-live']));
  await assert.rejects(repo.match('demo-next'), /不匹配的比赛/);
  assert.equal((await repo.match('demo-live')).match.id, 'demo-live');
  await assert.rejects(repo.entity('team', 'demo-live'));
});
test('timeout and caller cancellation are distinguished; unconfigured BFF never fetches', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async (_url: unknown, options?: RequestInit) => new Promise<Response>((_, reject) => {
    const abort = () => reject(new DOMException('Aborted', 'AbortError'));
    if (options?.signal?.aborted) abort();
    else options?.signal?.addEventListener('abort', abort, { once: true });
  }));
  await assert.rejects(fetchJson(base, '/v1/schedule', undefined, 10), error => error instanceof DataError && error.code === 'timeout');
  const controller = new AbortController();
  const cancelled = fetchJson(base, '/v1/schedule', controller.signal);
  controller.abort();
  await assert.rejects(cancelled, { name: 'AbortError' });
  const calls = fetchMock.mock.callCount();
  await assert.rejects(createBffRepository(undefined).schedule(q), /地址未配置/);
  assert.equal(fetchMock.mock.callCount(), calls);
});
test('empty optional match sections remain valid; unavailable is not zero', () => {
  const parsed = detailSchema.parse({ ...sampleDetails['demo-next'], maps: [], veto: [], stats: [], preview: { ...sampleDetails['demo-next'].preview, scopes: [] } });
  assert.equal(parsed.match.homeScore, null);
  assert.deepEqual(parsed.maps, []);
});
