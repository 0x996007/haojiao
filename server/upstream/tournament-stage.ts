import { z } from 'zod';
import { entityId, stagesSchema, standingsSchema, type stageMatchesQuery } from '../../src/data/tournament-stage';
import { scheduleQuerySchema } from '../../src/data/contracts';
import { UpstreamClient, UpstreamError } from './client';
import { adaptFullSchedule, GAME_ID, source } from './live-list';

const timestamp = z.number().int().min(1).max(8_640_000_000_000_000).nullish();
const name = z.string().nullish();
const integer = z.number().int().nonnegative().nullish();
const stageInput = z.object({
  unique_id: entityId, stage_name: name, start_date: timestamp, end_date: timestamp,
  promotion_map_exist: z.boolean().nullish(),
  group_list: z.array(z.object({
    unique_id: entityId, stage_id: entityId, tournament_id: entityId, group_name: name,
  })).nullish(),
});
const tableInput = z.object({
  unique_id: entityId, stage_id: entityId, tournament_id: entityId, group_id: z.union([entityId, z.literal('')]).nullish(),
  score_multiplier: z.tuple([z.number(), z.number(), z.number()]).nullish(),
  is_show_score: z.boolean().optional(), is_use_draw: z.boolean().optional(),
  is_show_round_score: z.boolean().optional(), is_show_attack_defense: z.boolean().optional(), is_show_promoted: z.boolean().optional(),
  integral_list: z.array(z.object({
    participant_info: z.object({ participant_id: entityId, name_main: name, name_short: name }),
    win: integer, lose: integer, draw: integer, round_win: integer, round_lose: integer,
    attack_round: integer, defense_round: integer, attack_round_lose: integer, defense_round_lose: integer,
    promotion_status: integer,
  })).nullish(),
});
const sum = (a: number | null | undefined, b: number | null | undefined) => a == null || b == null ? null : a + b;

function read<T>(schema: z.ZodType<T>, payload: unknown): T[] {
  const parsed = z.object({ code: z.literal(200), data: z.array(schema).nullable() }).safeParse(payload);
  if (!parsed.success) throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
  return parsed.data.data ?? [];
}
export function adaptStages(payload: unknown, id: string, at: string) {
  const stages = read(stageInput, payload);
  if (stages.some(stage => stage.group_list?.some(group => group.stage_id !== stage.unique_id || group.tournament_id !== id))) {
    throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
  }
  return stagesSchema.parse({ source: source(at), stages: stages.map(stage => ({
    id: stage.unique_id, name: stage.stage_name || '阶段名称未提供',
    start: stage.start_date == null ? null : new Date(stage.start_date).toISOString(),
    end: stage.end_date == null ? null : new Date(stage.end_date).toISOString(),
    hasBracket: stage.promotion_map_exist ?? null,
    groups: (stage.group_list ?? []).map(g => ({ id: g.unique_id, name: g.group_name || '分组名称未提供' })),
  })) });
}
export function adaptStandings(payload: unknown, id: string, stage: string, at: string) {
  const tables = read(tableInput, payload);
  if (tables.some(table => table.stage_id !== stage || table.tournament_id !== id)) throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
  return standingsSchema.parse({ source: source(at), tables: tables.map(table => ({
    id: table.unique_id, groupId: table.group_id || null, showDraw: table.is_use_draw === true,
    showPoints: table.is_show_score === true, showMapDiff: table.is_show_round_score === true,
    showRounds: table.is_show_attack_defense === true,
    rows: (table.integral_list ?? []).map(row => {
      const multiplier = table.score_multiplier;
      const points = multiplier && row.win != null && row.lose != null && row.draw != null ?
        row.win * multiplier[0] + row.lose * multiplier[1] + row.draw * multiplier[2] : null;
      const promotion = row.promotion_status === 1 ? '待定' : row.promotion_status === 2 ? '晋级' : row.promotion_status === 3 ? '淘汰' : null;
      return {
        id: row.participant_info.participant_id, name: row.participant_info.name_short || row.participant_info.name_main || '名称未提供',
        win: row.win ?? null, loss: row.lose ?? null, draw: row.draw ?? null, points,
        mapWins: row.round_win ?? null, mapLosses: row.round_lose ?? null,
        roundWins: sum(row.attack_round, row.defense_round), roundLosses: sum(row.attack_round_lose, row.defense_round_lose),
        promotion: table.is_show_promoted ? promotion : null,
      };
    }),
  })) });
}
export async function loadStages(client: UpstreamClient, id: string, signal?: AbortSignal) {
  const r = await client.request('/api/v1/tournament/stage_with_group', 'GET', { game_id: GAME_ID, tournament_id: id, platform: 'h5' }, signal);
  return adaptStages(r.payload, id, r.meta.receivedAt);
}
export async function loadStandings(client: UpstreamClient, id: string, stage: string, signal?: AbortSignal) {
  const r = await client.request('/api/v1/tournament/integral/table/v2', 'GET', { tournament_id: id, stage_id: stage }, signal);
  return adaptStandings(r.payload, id, stage, r.meta.receivedAt);
}
export async function loadStageMatches(client: UpstreamClient, id: string, q: z.infer<typeof stageMatchesQuery>, signal?: AbortSignal) {
  const r = await client.request('/api/v1/match/list_visitor', 'POST', {
    game_id: GAME_ID, tournament_id: id, stage_ids: [q.stage], ...(q.group ? { group_id: q.group } : {}),
    page: q.page, page_size: 12, platform: 'h5', match_status: [], sort_by_start_time: 1,
  }, signal);
  const scope = z.object({ data: z.object({ list: z.array(z.object({
    tournament_info: z.object({ tournament_id: entityId }),
    stage_info: z.object({ stage_id: entityId }),
    group_info: z.array(z.object({ group_id: entityId })).nullish(),
  })) }) }).safeParse(r.payload);
  if (!scope.success || scope.data.data.list.some(m => m.tournament_info.tournament_id !== id ||
    m.stage_info.stage_id !== q.stage || (q.group && !m.group_info?.some(g => g.group_id === q.group)))) {
    throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
  }
  return adaptFullSchedule(r.payload, scheduleQuerySchema.parse({ page: q.page, pageSize: 12 }), r.meta.receivedAt);
}
