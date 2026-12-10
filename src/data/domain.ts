import type { Match, Metric, PlayerStats, ScheduleQuery } from './contracts';

export const TIME_ZONE = 'Asia/Shanghai';
export const regionLabels = { all: '全部赛区', CN: '中国', Pacific: '太平洋', Americas: '美洲', EMEA: 'EMEA' };
export const statusLabels = { all: '全部状态', scheduled: '未开始', live: '进行中', completed: '已结束', postponed: '延期', cancelled: '取消', unknown: '状态待确认' };
export function dateInShanghai(utc: string) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(utc));
  const part = (type: string) => parts.find(p => p.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
export function timeInShanghai(utc: string) {
  return new Intl.DateTimeFormat('zh-CN', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(utc));
}
export function shiftDate(day: string, offset: number) {
  const date = new Date(`${day}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
export function filterSchedule(matches: Match[], q: ScheduleQuery) {
  const filtered = matches.filter(m => (!q.date || dateInShanghai(m.startsAt) === q.date) &&
    (q.region === 'all' || m.region === q.region) && (q.level === 'all' || m.level === q.level) &&
    (q.status === 'all' || m.status === q.status)).sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id));
  const start = (q.page - 1) * q.pageSize;
  return { items: filtered.slice(start, start + q.pageSize), total: filtered.length, page: q.page, pageSize: q.pageSize, hasMore: start + q.pageSize < filtered.length };
}
export function scoreText(match: Match, hide: boolean) {
  if (hide) return '•• : ••';
  if (['scheduled', 'postponed', 'cancelled'].includes(match.status)) return 'VS';
  return `${match.homeScore ?? '—'} : ${match.awayScore ?? '—'}`;
}
export function sortStats<T extends Pick<PlayerStats, 'metrics'>>(rows: T[], key: Metric, descending = true) {
  return [...rows].sort((a, b) => {
    const av = a.metrics[key], bv = b.metrics[key];
    if (av === null) return bv === null ? 0 : 1;
    if (bv === null) return -1;
    return descending ? bv - av : av - bv;
  });
}
