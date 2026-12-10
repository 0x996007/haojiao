import { directoryQuerySchema, directorySchema, entityDetailSchema, type Directory, type DirectoryQuery, type EntityDetail, type EntityKind } from './entity-contracts';
import { sampleEntities, sampleSummaries } from './entity-fixtures';
import { filterDirectory } from './entity-domain';
import { detailSchema, scheduleQuerySchema, scheduleSchema, type MatchDetail, type Schedule, type ScheduleQuery } from './contracts';
import { filterSchedule } from './domain';
import { sampleDetails, sampleMatches, sampleSource } from './fixtures';

export interface Repository {
  directory(kind: EntityKind, query: DirectoryQuery, signal?: AbortSignal): Promise<Directory>;
  entity(kind: EntityKind, id: string, signal?: AbortSignal): Promise<EntityDetail>;
  schedule(query: ScheduleQuery, signal?: AbortSignal): Promise<Schedule>;
  match(id: string, signal?: AbortSignal): Promise<MatchDetail>;
}
export const dataMode = process.env.EXPO_PUBLIC_DATA_MODE ?? 'sample';
const baseUrl = process.env.EXPO_PUBLIC_BFF_URL?.replace(/\/$/, '');
export const sampleRepository: Repository = {
  async directory(kind, input) { const q = directoryQuerySchema.parse(input); return directorySchema.parse({ ...filterDirectory(sampleSummaries, kind, q), source: sampleSource }); },
  async entity(kind, id) {
    const detail = sampleEntities.find(e => e.kind === kind && e.summary.id === id);
    if (!detail) throw new Error('未找到该资料，请返回目录重新选择。');
    return entityDetailSchema.parse(detail);
  },
  async schedule(input) { const q = scheduleQuerySchema.parse(input); return scheduleSchema.parse({ ...filterSchedule(sampleMatches, q), source: sampleSource }); },
  async match(id) {
    const detail = sampleDetails[id];
    if (!detail) throw new Error('未找到这场样例比赛，请返回赛程重新选择。');
    return detailSchema.parse(detail);
  },
};
async function get(path: string, signal?: AbortSignal) {
  if (!baseUrl || !/^https?:\/\//.test(baseUrl)) throw new Error('BFF 模式需要配置 EXPO_PUBLIC_BFF_URL（手机可访问的 HTTP/HTTPS 地址）。');
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener('abort', abort);
  const timeout = setTimeout(abort, 10000);
  try {
    const response = await fetch(`${baseUrl}${path}`, { signal: controller.signal });
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(body?.error?.message ?? `数据服务返回 HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}
export const bffRepository: Repository = {
  async directory(kind, q, signal) { return directorySchema.parse(await get(`/v1/catalog/${kind}?${new URLSearchParams(Object.entries(q).map(([k,v]) => [k, String(v)]))}`, signal)); },
  async entity(kind, id, signal) {
    const detail = entityDetailSchema.parse(await get(`/v1/entities/${kind}/${encodeURIComponent(id)}`, signal));
    if (detail.kind !== kind || detail.summary.id !== id) throw new Error('服务返回了不匹配的实体。');
    return detail;
  },
  async schedule(q, signal) { return scheduleSchema.parse(await get(`/v1/schedule?${new URLSearchParams(Object.entries(q).filter(([,v]) => v !== undefined).map(([k,v]) => [k,String(v)]))}`, signal)); },
  async match(id, signal) { return detailSchema.parse(await get(`/v1/matches/${encodeURIComponent(id)}`, signal)); },
};
const invalidRepository: Repository = {
  async directory() { throw new Error('无效数据模式：仅支持 sample / bff。'); },
  async entity() { throw new Error('无效数据模式：仅支持 sample / bff。'); },
  async schedule() { throw new Error('无效数据模式：仅支持 sample / bff。'); },
  async match() { throw new Error('无效数据模式：仅支持 sample / bff。'); },
};
export const repository = dataMode === 'sample' ? sampleRepository : dataMode === 'bff' ? bffRepository : invalidRepository;
