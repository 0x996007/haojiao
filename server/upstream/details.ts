import { imageUrl } from '../../src/data/image-url';
import { adaptRecorded, endpoints } from '../adapters/recorded';
import { recordedDetailSchema, type RecordedDetail, type RecordedKind, type RecordedRef } from '../../src/data/recorded-contracts';
import { UpstreamClient, UpstreamError } from './client';

export async function loadLiveDetail(client: UpstreamClient, kind: RecordedKind, id: string, signal?: AbortSignal): Promise<RecordedDetail> {
  const { payload, meta } = await client.detail(kind, id, signal);
  try {
    const detail = adaptRecorded(kind, payload);
    if (detail.id !== id) throw new Error('ID mismatch');
    const ref = (r: RecordedRef) => ({ ...r, available: true });
    if (detail.kind === 'match') { detail.home = detail.home.map(ref); detail.away = detail.away.map(ref); detail.tournament = ref(detail.tournament); }
    if (detail.kind === 'player' && detail.currentTeam) detail.currentTeam = ref(detail.currentTeam);
    if (detail.kind === 'tournament') detail.maps = detail.maps.map(m => ({...m,iconUrl:imageUrl(m.iconPath)}));
    if (detail.kind === 'tournament' && detail.champion) detail.champion = ref(detail.champion);
    if (detail.kind === 'tournament') detail.participants = detail.participants.map(p => ({ team: ref(p.team), players: p.players.map(p => ({ ...p, person: ref(p.person) })) }));
    return recordedDetailSchema.parse({ ...detail, iconUrl:imageUrl(detail.iconPath),
      source: { mode: 'live', label: '实时请求 · 上游真实响应', snapshotId: `${kind}:${id}:${meta.receivedAt}`, receivedAt: meta.receivedAt, endpoint: endpoints[kind] },
      missing: detail.missing.filter(s => !['比赛状态和赛制枚举','当前阵容、历史归属','历史归属、荣誉、统计'].some(prefix=>s.startsWith(prefix))).map(s => s.startsWith('阶段拓扑、积分') ? '赛事名次和统计按上游可用范围加载，对阵图以分组响应为准。' : s.startsWith('单图比分、回合、选手统计') ? '单图比分、回合与选手统计在比赛数据区独立加载；装备经济及击杀时间线尚未接入。' : s.replaceAll('未录制', '尚未接入').replaceAll('录制时', '本次响应中的').replaceAll('录制比分', '本次响应比分')),
    });
  } catch { throw new UpstreamError('UPSTREAM_SCHEMA_INVALID'); }
}
