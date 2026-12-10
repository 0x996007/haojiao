import type { Match } from './contracts';
import type { DirectoryQuery, EntityKind, EntitySummary, Membership } from './entity-contracts';
export function membershipAt(m: Membership, at: string) { return m.from <= at && (m.until === null || at < m.until); }
export function matchesForPlayer(matches: Match[], memberships: Membership[]) {
  return matches.filter(match => memberships.some(m => m.role === 'player' && membershipAt(m, match.startsAt) && [match.home?.id, match.away?.id].includes(m.teamId)));
}
export function filterDirectory(items: EntitySummary[], kind: EntityKind, q: DirectoryQuery) {
  const search = q.search.trim().toLocaleLowerCase();
  const found = items.filter(e => e.kind === kind && (!search || `${e.name} ${e.subtitle}`.toLocaleLowerCase().includes(search)) &&
    (q.region === 'all' || e.region === q.region) && (q.status === 'all' || e.status === q.status) &&
    (q.level === 'all' || e.level === q.level) && (q.year === 'all' || e.year === q.year) &&
    (q.role === 'all' || e.role === q.role) && (q.country === 'all' || e.country === q.country));
  const start = (q.page - 1) * q.pageSize;
  return { items: found.slice(start, start + q.pageSize), total: found.length, page: q.page, pageSize: q.pageSize, hasMore: start + q.pageSize < found.length };
}
export const entityStatusLabels: Record<string, string> = { all: '全部状态', upcoming: '未开始', live: '进行中', completed: '已结束', active: '在役', dissolved: '已解散', retired: '已退役' };
export const roleLabels = { player: '选手', coach: '教练', manager: '管理' };
