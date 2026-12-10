import { z } from 'zod';
import { awardsSchema, statsSchema, statsColumns, bracketSchema, entityId } from '../../src/data/tournament-stage';
import { UpstreamClient, UpstreamError } from './client';
import { source } from './live-list';

const text = z.string().nullish();
const number = z.number().nullish();

function data<T>(payload: unknown, schema: z.ZodType<T>): T {
  const parsed = z.object({ code: z.literal(200), data: schema }).safeParse(payload);
  if (!parsed.success) throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
  return parsed.data.data;
}

const award = z.object({
  unique_id: entityId, tournament_info: z.object({ tournament_id: entityId }), rank: text, prize: text,
  score: number, participant_info: z.array(z.object({
    participant_id: entityId, participant_type: z.number().int().nullish(), name_main: text, name_short: text,
  })).nullish(),
});
export function adaptAwards(payload: unknown, id: string, at: string) {
  const rows = data(payload, z.array(award).nullable()) ?? [];
  if (rows.some(row => row.tournament_info.tournament_id !== id)) throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
  return awardsSchema.parse({ source: source(at), rows: rows.map(row => ({
    id: row.unique_id, rank: row.rank || null, prize: row.prize?.trim() && row.prize.trim() !== '-' ? row.prize : null,
    score: row.score ?? null,
    participants: (row.participant_info ?? []).map(p => ({
      id: p.participant_id, name: p.name_short || p.name_main || '名称未提供',
      kind: p.participant_type === 1 ? 'team' : null,
    })),
  })) });
}

const metrics = Object.fromEntries(Object.keys(statsColumns).map(key => [key, number])) as Record<keyof typeof statsColumns, typeof number>;
const stat = z.object({
  ...metrics, player_info: z.object({ person_id: entityId, id_name: text, real_name: text }),
  career_info: z.object({ id_name: text }).nullish(),
  team_info: z.object({ team_id: z.union([entityId,z.literal('')]).nullish(), team_name: text, team_name_short: text }).nullish(),
  heroes: z.array(z.object({ hero_zh: text, hero_en: text })).nullish(),
});
export function adaptTournamentStats(payload: unknown, at: string) {
  const rows = data(payload, z.array(stat).nullable()) ?? [];
  return statsSchema.parse({ source: source(at), rows: rows.map(row => ({
    id: row.player_info.person_id, name: row.career_info?.id_name || row.player_info.id_name || row.player_info.real_name || '姓名未提供',
    team: row.team_info?.team_name_short || row.team_info?.team_name || null, teamId: row.team_info?.team_id || null,
    heroes: (row.heroes ?? []).flatMap(h => h.hero_zh || h.hero_en ? [h.hero_zh || h.hero_en] : []),
    metrics: Object.fromEntries(Object.keys(statsColumns).map(key => [key, row[key as keyof typeof statsColumns] ?? null])),
  })) });
}

const cellId = z.union([z.string().min(1), z.number()]).transform(String);
const element = z.object({
  element_id: cellId, element_type: z.number().int(), x: number, y: number,
  data: z.object({
    match_id: text, main_name: text, guest_name: text, schedule_name: text,
    source: z.object({ cell: cellId }).nullish(), target: z.object({ cell: cellId }).nullish(),
  }).nullish(),
});
export function adaptBracket(payload: unknown, at: string) {
  const graph = data(payload, z.object({ elements: z.array(element).nullish() }).nullable());
  const elements = graph?.elements ?? [];
  if (new Set(elements.map(e => e.element_id)).size !== elements.length) throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
  const nodes = elements.filter(e => [1,2,4,5].includes(e.element_type)).map(e => {
    const d = e.data;
    return {
      id: e.element_id, label: d?.schedule_name || [d?.main_name, d?.guest_name].filter(Boolean).join(' vs ') ||
        ({1:'轮次',2:'对阵',4:'分组',5:'晋级节点'} as Record<number,string>)[e.element_type],
      matchId: e.element_type === 2 && entityId.safeParse(d?.match_id).success ? d?.match_id : null,
      x: e.x ?? null, y: e.y ?? null,
    };
  }).sort((a,b) => a.x == null || b.x == null ? Number(a.x == null) - Number(b.x == null) : a.x-b.x || (a.y ?? Infinity)-(b.y ?? Infinity));
  const ids = new Set(nodes.map(n => n.id));
  const edges = elements.flatMap(e => {
    const from = e.data?.source?.cell, to = e.data?.target?.cell;
    return e.element_type === 3 && from && to && ids.has(from) && ids.has(to) ? [{from,to}] : [];
  });
  return bracketSchema.parse({ source: source(at), nodes, edges });
}

export async function loadAwards(client: UpstreamClient, id: string, signal?: AbortSignal) {
  const r = await client.request('/api/v1/tournament/get_bonus', 'GET', { tournament_id: id }, signal);
  return adaptAwards(r.payload, id, r.meta.receivedAt);
}
export async function loadTournamentStats(client: UpstreamClient, id: string, signal?: AbortSignal) {
  const r = await client.request('/api/v1/tournament/get_valorant_stats', 'POST', { tournament_id: [id], full: false }, signal);
  return adaptTournamentStats(r.payload, r.meta.receivedAt);
}
export async function loadBracket(client: UpstreamClient, stage: string, group: string, signal?: AbortSignal) {
  const r = await client.request('/api/v1/tournament/stage_with_bracket', 'GET', { stage_id: stage, group_id: group }, signal);
  return adaptBracket(r.payload, r.meta.receivedAt);
}
