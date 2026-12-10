import { createHash, createDecipheriv, randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import type { RecordedKind } from '../../src/data/recorded-contracts';
import { endpoints } from '../adapters/recorded';

export class UpstreamError extends Error {
  constructor(public readonly code: string, public readonly status = 502) { super(code); this.name = 'UpstreamError'; }
}
export interface Protocol { signingValue: string; key: Buffer; iv: Buffer; version: string }
export function parseProtocol(bundle: string): Protocol {
  const extract = (pattern: RegExp) => { const value = pattern.exec(bundle)?.[1]; if (!value) throw new UpstreamError('PROTOCOL_UNAVAILABLE', 503); return value; };
  const signingValue = extract(/SHA1\(""\.concat\("([^"\n]+)"\)\.concat\(t\)\.concat\(e\)\)/);
  const key = Buffer.from(extract(/AES.decrypt\(e,u.enc.Utf8.parse\("([^"]+)"\)/));
  const iv = Buffer.from(extract(/AES.decrypt\(e,u.enc.Utf8.parse\("[^"]+"\),\{iv:u.enc.Utf8.parse\("([^"]+)"\)/)).subarray(0, 16);
  const version = extract(/815:function\(e\).*?"version":"([^"]+)"/);
  if (![16,24,32].includes(key.length) || iv.length !== 16) throw new UpstreamError('PROTOCOL_UNAVAILABLE', 503);
  return { signingValue, key, iv, version };
}
export async function loadProtocol(path: string | undefined) {
  if (!path) throw new UpstreamError('UPSTREAM_NOT_CONFIGURED', 503);
  try { return parseProtocol(await readFile(path, 'utf8')); }
  catch { throw new UpstreamError('PROTOCOL_UNAVAILABLE', 503); }
}
export function requestHeaders(protocol: Protocol, timestamp = String(Date.now()), nonce = randomBytes(5).toString('hex')) {
  return { Accept: 'application/json', 'Content-Type': 'application/json', 'x-hj-os': 'web',
    'x-hj-timestamp': timestamp, 'x-hj-nonce': nonce, 'x-hj-version': protocol.version,
    'x-hj-sign': createHash('sha1').update(protocol.signingValue + nonce + timestamp).digest('hex'),
  };
}
export function decodeResponse(raw: string, contentType: string, protocol: Protocol): unknown {
  try {
    let json = raw;
    if (contentType.toLowerCase().includes('text/plain')) {
      const base64 = raw.trim();
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4) throw new Error('invalid base64');
      const decipher = createDecipheriv(`aes-${protocol.key.length * 8}-cbc`, protocol.key, protocol.iv);
      json = Buffer.concat([decipher.update(Buffer.from(base64, 'base64')), decipher.final()]).toString('utf8');
    } else if (!contentType.toLowerCase().includes('application/json')) throw new Error('unsupported content type');
    return JSON.parse(json);
  } catch { throw new UpstreamError('UPSTREAM_DECODE_FAILED'); }
}
const params: Record<RecordedKind, string> = { team: 'team_id', player: 'player_id', tournament: 'tournament_id', match: 'match_id' };
export type RequestMeta = { httpStatus: number; contentType: string; receivedAt: string };
export class UpstreamClient {
  lastSuccessAt: string | null = null;
  constructor(private readonly protocol: Protocol, private readonly fetcher: typeof fetch = fetch, private readonly timeoutMs = 10000) {}
  async request(path: string, method: 'GET' | 'POST', data: Record<string, unknown>, signal?: AbortSignal): Promise<{ payload: unknown; meta: RequestMeta }> {
    if (![...Object.values(endpoints), '/api/v1/foresight/recent_big_match', '/api/v1/foresight/fight_big_match', '/api/v1/foresight/valorant_map', '/api/v1/foresight/valorant_player', '/api/v1/match/get_valorant_round', '/api/v1/match/list_visitor', '/api/v1/hot/tournament_recommend', '/api/v2/match/list_index', '/api/v1/match/match_calendar', '/api/v1/team/roster', '/api/v1/national/list', '/api/v1/player/list_by_national', '/api/v1/team/get_stats', '/api/v1/team/reward', '/api/v1/player/career_info', '/api/v1/player/achievement', '/api/v1/player/get_prosettings', '/api/v1/player/get_valorant_hero_data', '/api/v1/match/get_valorant_player_match', '/api/v1/team/list', '/api/v1/player/list', '/api/v1/tournament/stage_with_group', '/api/v1/tournament/stage_with_bracket', '/api/v1/tournament/get_bonus', '/api/v1/tournament/get_valorant_stats', '/api/v1/tournament/integral/table/v2', '/api/v1/tournament/list'].includes(path)) throw new UpstreamError('UNSUPPORTED_ENDPOINT', 400);
    const controller = new AbortController();
    let timedOut = false;
    const cancel = () => controller.abort();
    if (signal?.aborted) cancel();
    signal?.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(() => { timedOut = true; cancel(); }, this.timeoutMs);
    try {
      const url = new URL(`https://api.haojiao.cc/wiki${path}`);
      if (method === 'GET') for (const [key, value] of Object.entries(data)) url.searchParams.set(key, String(value));
      const response = await this.fetcher(url, { method, headers: requestHeaders(this.protocol), body: method === 'POST' ? JSON.stringify(data) : undefined, signal: controller.signal, redirect: 'error' });
      if (!response.ok) throw new UpstreamError(response.status === 401 || response.status === 403 ? 'UPSTREAM_DENIED' : response.status === 429 ? 'UPSTREAM_RATE_LIMITED' : 'UPSTREAM_HTTP_ERROR');
      const contentType = response.headers.get('content-type') ?? '';
      const raw = await response.text();
      if (Buffer.byteLength(raw) > 5_000_000) throw new UpstreamError('UPSTREAM_RESPONSE_TOO_LARGE');
      const payload = decodeResponse(raw, contentType, this.protocol);
      const envelope = z.object({ code: z.number(), data: z.unknown() }).safeParse(payload);
      if (!envelope.success) throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
      if (envelope.data.code !== 200) throw new UpstreamError('UPSTREAM_BUSINESS_ERROR');
      const receivedAt = new Date().toISOString();
      this.lastSuccessAt = receivedAt;
      return { payload, meta: { httpStatus: response.status, contentType, receivedAt } };
    } catch (error) {
      if (signal?.aborted) throw new UpstreamError('REQUEST_CANCELLED', 499);
      if (timedOut) throw new UpstreamError('UPSTREAM_TIMEOUT', 504);
      if (error instanceof UpstreamError) throw error;
      throw new UpstreamError('UPSTREAM_NETWORK_ERROR');
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', cancel); }
  }
  detail(kind: RecordedKind, id: string, signal?: AbortSignal) {
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) throw new UpstreamError('INVALID_ID', 400);
    return this.request(endpoints[kind], 'GET', { [params[kind]]: id }, signal);
  }
}
