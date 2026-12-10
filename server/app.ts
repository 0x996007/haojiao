import { loadRecordings, RecordingError, type RecordingLoader } from './recordings';
import { recordedSource } from './adapters/recorded';
import { directoryQuerySchema } from '../src/data/entity-contracts';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { scheduleQuerySchema } from '../src/data/contracts';
import { sampleRepository } from '../src/data/repository';

// This BFF deliberately does not guess upstream request parameters or credentials.
export function createBff(mode: string = 'sample', recordingLoader: RecordingLoader = loadRecordings) {
  if (!['sample', 'live'].includes(mode)) throw new Error('BFF_DATA_MODE must be sample or live');
  const recorded: Record<string, string> = { team: 'team.json', player: 'player.json', tournament: 'tournament.json', match: 'match.json' };
  return createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    const send = (status: number, body: unknown) => { res.statusCode = status; res.end(JSON.stringify(body)); };
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    if (req.method !== 'GET') { send(405, { error: { code: 'METHOD_NOT_ALLOWED', message: '仅支持只读 GET 请求。' } }); return; }
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (url.pathname === '/health') { send(200, { status: 'ok', mode, upstreamConnected: false }); return; }
      if (mode === 'live') {
        send(503, { error: { code: 'UPSTREAM_NOT_CONFIGURED', message: '真实上游 adapter 尚未接入；不会自动返回样例。' } }); return;
      }
      if (url.pathname === '/v1/recordings' || /^\/v1\/adapted\/(team|player|tournament|match)\/[^/]+$/.test(url.pathname)) {
        z.object({}).strict().parse(Object.fromEntries(url.searchParams));
        const records = await recordingLoader();
        if (url.pathname === '/v1/recordings') {
          send(200, { items: records.map(d => ({ kind: d.kind, id: d.id, name: d.name, available: true })), source: recordedSource() }); return;
        }
        const [, , , kind, encodedId] = url.pathname.split('/');
        const detail = records.find(d => d.kind === kind && d.id === decodeURIComponent(encodedId));
        if (!detail) { send(404, { error: { code: 'RECORDING_NOT_FOUND', message: 'No recorded detail for this ID.' } }); return; }
        send(200, detail); return;
      }
      if (url.pathname === '/v1/schedule') {
        const params = Object.fromEntries(url.searchParams);
        const result = await sampleRepository.schedule(scheduleQuerySchema.strict().parse(params));
        send(200, result); return;
      }
      const match = /^\/v1\/matches\/([^/]+)$/.exec(url.pathname);
      if (match) {
        try { send(200, await sampleRepository.match(decodeURIComponent(match[1]))); }
        catch { send(404, { error: { code: 'NOT_FOUND', message: '未找到这场样例比赛。' } }); }
        return;
      }
      const catalog = /^\/v1\/catalog\/(tournament|team|player)$/.exec(url.pathname);
      if (catalog) {
        const kind = catalog[1] as 'tournament' | 'team' | 'player';
        send(200, await sampleRepository.directory(kind, directoryQuerySchema.strict().parse(Object.fromEntries(url.searchParams)))); return;
      }
      const entity = /^\/v1\/entities\/(tournament|team|player)\/([^/]+)$/.exec(url.pathname);
      if (entity) {
        const kind = entity[1] as 'tournament' | 'team' | 'player';
        try { send(200, await sampleRepository.entity(kind, decodeURIComponent(entity[2]))); }
        catch { send(404, { error: { code: 'NOT_FOUND', message: '未找到该实体资料。' } }); }
        return;
      }
      const snapshot = /^\/v1\/recorded\/(team|player|tournament|match)$/.exec(url.pathname);
      if (snapshot) {
        const payload = JSON.parse(await readFile(new URL(`../api-samples/${recorded[snapshot[1]]}`, import.meta.url), 'utf8'));
        z.object({ code: z.literal(200), data: z.record(z.string(), z.unknown()) }).parse(payload);
        send(200, { source: { mode: 'recorded', label: '已录制响应样例 · 非实时', snapshotId: 'upstream-2026-12-10', capturedOn: '2026-12-10' }, payload }); return;
      }
      send(404, { error: { code: 'NOT_FOUND', message: '接口不存在。' } });
    } catch (error) {
      if (error instanceof RecordingError) send(502, { error: { code: 'RECORDING_INVALID', message: error.message } });
      else if (error instanceof URIError) send(400, { error: { code: 'INVALID_INPUT', message: 'Invalid URL encoding.' } });
      else if (error instanceof z.ZodError) send(400, { error: { code: 'INVALID_INPUT', message: '参数格式或范围不正确。' } });
      else send(500, { error: { code: 'INTERNAL_ERROR', message: '数据服务暂时不可用。' } });
    }
  });
}
