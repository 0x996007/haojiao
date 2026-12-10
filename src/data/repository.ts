import { DataError, fetchJson } from './errors';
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
export function createBffRepository(url: string | undefined): Repository {
  const get = (path: string, signal?: AbortSignal) => fetchJson(url, path, signal);
  return {
  async directory(kind, q, signal) { return directorySchema.parse(await get(`/v1/catalog/${kind}?${new URLSearchParams(Object.entries(q).map(([k,v]) => [k, String(v)]))}`, signal)); },
  async entity(kind, id, signal) {
    const detail = entityDetailSchema.parse(await get(`/v1/entities/${kind}/${encodeURIComponent(id)}`, signal));
    if (detail.kind !== kind || detail.summary.id !== id) throw new Error('服务返回了不匹配的实体。');
    return detail;
  },
  async schedule(q, signal) { return scheduleSchema.parse(await get(`/v1/schedule?${new URLSearchParams(Object.entries(q).filter(([,v]) => v !== undefined).map(([k,v]) => [k,String(v)]))}`, signal)); },
  async match(id, signal) {
    const detail = detailSchema.parse(await get(`/v1/matches/${encodeURIComponent(id)}`, signal));
    if (detail.match.id !== id) throw new DataError('mismatch', '服务返回了不匹配的比赛，请返回赛程重新选择。');
    return detail;
  },
};
}
export const bffRepository = createBffRepository(baseUrl);
const invalidRepository: Repository = {
  async directory() { throw new Error('无效数据模式：仅支持 sample / bff。'); },
  async entity() { throw new Error('无效数据模式：仅支持 sample / bff。'); },
  async schedule() { throw new Error('无效数据模式：仅支持 sample / bff。'); },
  async match() { throw new Error('无效数据模式：仅支持 sample / bff。'); },
};
export const repository = dataMode === 'sample' ? sampleRepository : dataMode === 'bff' ? bffRepository : invalidRepository;
