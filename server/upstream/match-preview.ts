import { z } from 'zod';
import { previewResponse, type PreviewQuery } from '../../src/data/match-preview';
import { UpstreamClient, UpstreamError } from './client';

const endpoints = {
  fight: 'fight_big_match', recent: 'recent_big_match', players: 'valorant_player', maps: 'valorant_map',
};
const number = z.number().nullish();
const count = z.number().int().nonnegative().nullish();
const name = z.string().nullish();
const camp = z.object({ name_main: name, name_short: name, participant_id: name });
const score = z.string().nullish();
const history = z.object({
  unique_id: z.string().min(1), match_start_time: z.number().int().positive().max(8_640_000_000_000_000),
  tournament_info: z.object({ display_name: name, name_main: name }).nullish(),
  tournament_group_info: z.object({ name_main: name }).nullish(),
  versus_info: z.object({ main_camp: z.array(camp).nullish(), guest_camp: z.array(camp).nullish(), main_score: score, guest_score: score }),
  match_status: z.number().nullish(), is_can_view: z.boolean().optional(), mars_id: name,
});
const player = z.object({
  is_main: z.boolean(), round_times: count,
  player_info: z.object({ person_id: z.string().min(1), id_name: name, real_name: name }),
  career_info: z.object({ id_name: name }).nullish(),
  hero: z.array(z.object({ unique_id: z.string().min(1), hero_zh: name, hero_en: name, times: count })).nullish(),
  clutch: number, acs: number, adr: number, hs: number, fk: number, assist: number, kill: number,
  deaths: count, assists: count, first_kills: count,
});
const map = z.object({ map_id: z.string().min(1), name_zh: name, name_en: name }).catchall(z.unknown());
const nullableCount = (v: unknown) => count.parse(v) ?? null;

function mapSide(row: Record<string, unknown>, side: 'main' | 'guest') {
  const ratio = (wins: string, total: string) => ({
    wins: nullableCount(row[side + '_' + wins]), total: nullableCount(row[side + '_' + total]),
  });
  return {
    map: ratio('win_times', 'match_times'), attack: ratio('attack_wins', 'attack_times'),
    defense: ratio('defense_wins', 'defense_times'), pistol: ratio('pistol_wins', 'pistol_times'),
    pick: nullableCount(row[side + '_pick_times']), ban: nullableCount(row[side + '_ban_times']),
  };
}
function matches(rows: z.infer<typeof history>[]) {
  const scoreValue = (v: string | null | undefined) => v && /^\d+$/.test(v) && Number.isSafeInteger(Number(v)) ? Number(v) : null;
  const team = (v: z.infer<typeof camp>[] | null | undefined) => v?.map(t => t.name_short || t.name_main).filter(Boolean).join(' / ') || '队伍未提供';
  const ids = (v: z.infer<typeof camp>[] | null | undefined) => v?.flatMap(t => t.participant_id ? [t.participant_id] : []) ?? [];
  return rows.filter(r => r.match_status === 3).map(r => ({
    id: r.unique_id, date: new Date(r.match_start_time).toISOString(),
    event: r.tournament_info?.display_name || [r.tournament_info?.name_main, r.tournament_group_info?.name_main].filter(Boolean).join(' ') || '赛事未提供',
    home: team(r.versus_info.main_camp), away: team(r.versus_info.guest_camp),
    homeScore: scoreValue(r.versus_info.main_score), awayScore: scoreValue(r.versus_info.guest_score),
    homeIds: ids(r.versus_info.main_camp), awayIds: ids(r.versus_info.guest_camp), viewable: Boolean(r.is_can_view || r.mars_id),
  }));
}
export function adaptPreview(payload: unknown, matchId: string, q: PreviewQuery, receivedAt: string) {
  try {
    const raw = z.object({ code: z.literal(200), data: z.unknown().refine(v => v !== undefined) }).parse(payload).data;
    const { section } = q;
    const list = z.array(history).nullish();
    let data;
    if (section === 'fight') {
      data = { section, matches: matches(z.object({ match_list: list }).nullable().parse(raw)?.match_list ?? []) };
    } else if (section === 'recent') {
      const recent = z.object({ main_team_match: list, guest_team_match: list }).nullable().parse(raw);
      data = { section, home: matches(recent?.main_team_match ?? []), away: matches(recent?.guest_team_match ?? []) };
    } else if (section === 'players') {
      data = { section, players: (z.array(player).nullable().parse(raw) ?? []).map(p => {
        const perRound = (total: number | null | undefined) => (p.round_times && total != null) ? total / p.round_times : null;
        return {
          id: p.player_info.person_id, main: p.is_main, rounds: p.round_times ?? null,
          name: p.career_info?.id_name || p.player_info.id_name || p.player_info.real_name || '姓名未提供',
          metrics: { Clutch: p.clutch ?? null, ACS: p.acs ?? null, ADR: p.adr ?? null, 'HS%': p.hs ?? null,
            'FK/R': p.fk ?? perRound(p.first_kills), 'A/R': perRound(p.assists) ?? p.assist ?? null,
            'D/R': perRound(p.deaths), 'K/R': p.kill ?? null },
          heroes: (p.hero ?? []).map(h => ({ id: h.unique_id, name: h.hero_zh || h.hero_en || '特工未提供', picks: h.times ?? null })),
        };
      }) };
    } else {
      data = { section, maps: (z.array(map).nullable().parse(raw) ?? []).map(m => ({
        id: m.map_id, name: m.name_zh || m.name_en || m.map_id, home: mapSide(m, 'main'), away: mapSide(m, 'guest'),
      })) };
    }
    return previewResponse.parse({ matchId, range: q.range, receivedAt, data });
  } catch {
    throw new UpstreamError('UPSTREAM_SCHEMA_INVALID');
  }
}

export async function loadPreview(client: UpstreamClient, id: string, q: PreviewQuery, signal?: AbortSignal) {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) throw new UpstreamError('INVALID_ID', 400);
  const { payload, meta } = await client.request('/api/v1/foresight/' + endpoints[q.section], 'GET', { match_id: id, range: q.range }, signal);
  return adaptPreview(payload, id, q, meta.receivedAt);
}
