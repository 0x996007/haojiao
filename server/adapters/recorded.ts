import { imageUrl } from '../../src/data/image-url';
import { z } from 'zod';
import { recordedDetailSchema, type RecordedDetail, type RecordedKind, type RecordedRef } from '../../src/data/recorded-contracts';

const id = z.string().trim().min(1);
const text = z.string().nullable().optional().transform(v => v?.trim() || null);
const date = text.pipe(z.iso.date().nullable());
const code = z.number().int().nullable().optional().transform(v => v ?? null);
const flag = z.boolean().nullable().optional().transform(v => v ?? null);
const list = <T extends z.ZodType>(item: T) => z.array(item).nullable().optional().transform(v => v ?? []);
const teamRef = z.object({ team_id: id, team_name: id, team_name_short: text });
const personEntry = z.object({
  person_info: z.object({ person_id: id }),
  career_info: z.object({ career_id: id, career_id_name: id, position: text }),
});
const teamInput = z.object({ unique_id: id, name_main: id, name_short: text, icon: text, describe: text, introduction: text,
  zone_name: text, city: text, establish_date_str: date, dismiss_date_str: date, operate_status: code,
});
const playerInput = z.object({ unique_id: id, career_id_name: id, real_name: text, nationality: text, position: text, icon: text,
  introduction: text, describe: text, is_retire: flag, is_inactive: flag, team_info: teamRef.nullable().optional(),
});
const hierarchy = { series_info: z.object({ series_name: text }).nullable().optional(), second_series_info: z.object({ series_name: text }).nullable().optional(), tournament_group_info: z.object({ name_main: text }).nullable().optional() };
const tournamentInput = z.object({ ...hierarchy, unique_id: id, display_name: text, name_main: text, introduction: text, describe: text, icon: text,
  rules_introduction: text, operator: text, place: text, level: text, total_bonus: text,
  start_date: date, end_date: date, time_accuracy: code, operation_status: code,
  zone: z.object({ name: text }).nullable().optional(),
  champion_info: z.object({ id: text, name: text, name_short: text, participant_type: code }).nullish(),
  is_show_valorant_stat: flag,
  maps: list(z.object({ map_id: id, name_zh: text, name_en: text, icon: text }).refine(m => !!(m.name_zh || m.name_en))),
  team_participant: list(teamRef.extend({ initial_list: list(personEntry), sub_list: list(personEntry), coach_list: list(personEntry) })),
});
const camp = z.object({ participant_id: id, participant_type: z.literal(1), name_main: id, icon: text });
const score = z.union([z.string().regex(/^\d+$/).transform(Number), z.literal('').transform(() => null), z.null()])
  .pipe(z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable());
const timestamp = z.number().int().min(1_000_000_000_000).max(8_640_000_000_000_000).nullable().optional()
  .transform(v => v == null ? null : new Date(v).toISOString());
const matchInput = z.object({ match: z.object({ ...hierarchy, match_id: id,
  tournament_info: z.object({ tournament_id: id, display_name: text, name_main: text }),
  stage_info: z.object({ stage_name: text }).nullable().optional(), schedule_name: text,
  match_start_time: timestamp, match_status: code, match_num_type: code,
  versus_info: z.object({ main_camp: list(camp), guest_camp: list(camp), main_score: score, guest_score: score }),
  map_bp: z.object({ available: z.boolean(), actions: list(z.object({ sequence: z.number().int().positive(), action: z.enum(['BAN', 'PICK', 'REMAIN']),
    map_id: id, map_name_zh: text, map_name_en: text, linked_game_id: text, operator_team_id: text,
  }).refine(m => !!(m.map_name_zh || m.map_name_en))) }).nullable().optional(),
}) });
const envelope = <T extends z.ZodType>(schema: T, payload: unknown): z.output<T> => {
  const result = z.object({ code: z.literal(200), data: z.unknown() }).parse(payload);
  return schema.parse(result.data);
};
export const endpoints: Record<RecordedKind, string> = { team: '/api/v1/team/base', player: '/api/v1/player/base', tournament: '/api/v1/tournament/base', match: '/api/v1/match/battle_detail' };
export const recordedSource = (kind?: RecordedKind) => ({ mode: 'recorded' as const, label: '已录制真实响应 · 非实时', snapshotId: 'upstream-2026-12-10', capturedOn: '2026-12-10', endpoint: kind ? endpoints[kind] : 'local-recording-index' });

// Only consumed fields are validated; unrelated upstream properties are not sent to the client.
// References remain disabled until the BFF knows a matching recorded detail exists.
export function adaptRecorded(kind: RecordedKind, payload: unknown): RecordedDetail {
  const ref = (kind: RecordedKind, id: string, name: string): RecordedRef => ({ kind, id, name, available: false });
  const common = { source: recordedSource(kind), description: null, iconPath: null };
  let result: RecordedDetail;
  if (kind === 'team') {
    const d = envelope(teamInput, payload);
    result = { ...common, kind, id: d.unique_id, name: d.name_main, description: d.introduction ?? d.describe, iconPath: d.icon,
      shortName: d.name_short, regionLabel: d.zone_name, city: d.city, foundedOn: d.establish_date_str, dissolvedOn: d.dismiss_date_str, statusCode: d.operate_status,
      missing: ['当前阵容、历史归属、荣誉、统计和赛程未录制；不使用赛事报名名单推断当前阵容。', '战队状态枚举含义待核验。'],
    };
  } else if (kind === 'player') {
    const d = envelope(playerInput, payload);
    result = { ...common, kind, id: d.unique_id, name: d.career_id_name, description: d.introduction ?? d.describe, iconPath: d.icon,
      realName: d.real_name, country: d.nationality, position: d.position, retired: d.is_retire, inactive: d.is_inactive,
      currentTeam: d.team_info ? ref('team', d.team_info.team_id, d.team_info.team_name) : null,
      missing: ['历史归属、荣誉、统计、赛程及游戏设置参数未录制。', '所属队伍仅表示录制时关联，不提供历史生效时间。'],
    };
  } else if (kind === 'tournament') {
    const d = envelope(tournamentInput, payload);
    result = { ...common, kind, id: d.unique_id, name: d.display_name ?? ([d.name_main, d.series_info?.series_name ?? d.second_series_info?.series_name, d.tournament_group_info?.name_main].filter(Boolean).join(' ') || '赛事名称未提供'), description: d.introduction ?? d.describe, iconPath: d.icon,
      edition: d.name_main, organizer: d.operator, location: d.place, prize: d.total_bonus, rules: d.rules_introduction, levelLabel: d.level,
      regionLabel: d.zone?.name ?? null, startDate: d.start_date, endDate: d.end_date, statusCode: d.operation_status, timeAccuracyCode: d.time_accuracy,
      champion: d.champion_info?.participant_type === 1 && d.champion_info.id && (d.champion_info.name || d.champion_info.name_short) ? { ...ref('team', d.champion_info.id, (d.champion_info.name || d.champion_info.name_short)!), available: false } : null,
      statsAvailable: d.is_show_valorant_stat ?? null,
      maps: d.maps.map(m => ({ id: m.map_id, name: (m.name_zh ?? m.name_en)!, iconPath: m.icon })),
      participants: d.team_participant.map(t => ({ team: ref('team', t.team_id, t.team_name), players:
        ([['starter', t.initial_list], ['substitute', t.sub_list], ['coach', t.coach_list]] as const).flatMap(([rosterRole, entries]) => entries.map(p => ({
          person: ref('player', p.person_info.person_id, p.career_info.career_id_name), careerId: p.career_info.career_id, position: p.career_info.position, rosterRole,
        }))),
      })),
      missing: ['阶段拓扑、积分、名次、统计及关联比赛列表未录制。', '参赛名单是赛事快照，不等于现役阵容；状态与时间精度枚举含义待核验。'],
    };
  } else {
    const d = envelope(matchInput, payload).match;
    const home = d.versus_info.main_camp.map(t => ({...ref('team', t.participant_id, t.name_main), ...(t.icon?{iconUrl:imageUrl(t.icon)}:{})}));
    const away = d.versus_info.guest_camp.map(t => ({...ref('team', t.participant_id, t.name_main), ...(t.icon?{iconUrl:imageUrl(t.icon)}:{})}));
    result = { ...common, kind, id: d.match_id, name: `${home.map(t => t.name).join(' / ') || '待定'} vs ${away.map(t => t.name).join(' / ') || '待定'}`,
      tournament: ref('tournament', d.tournament_info.tournament_id, d.tournament_info.display_name ?? ([d.tournament_info.name_main, d.series_info?.series_name ?? d.second_series_info?.series_name, d.tournament_group_info?.name_main].filter(Boolean).join(' ') || '赛事名称未提供')),
      stageName: d.stage_info?.stage_name ?? null, roundName: d.schedule_name, startsAt: d.match_start_time, statusCode: d.match_status, formatCode: d.match_num_type,
      home, away, homeScore: d.versus_info.main_score, awayScore: d.versus_info.guest_score, bpAvailable: d.map_bp?.available ?? null,
      veto: d.map_bp?.available ? d.map_bp.actions.map(v => ({ sequence: v.sequence, action: v.action, mapId: v.map_id, mapName: (v.map_name_zh ?? v.map_name_en)!, gameId: v.linked_game_id, operatorTeamId: v.operator_team_id })).sort((a, b) => a.sequence - b.sequence) : [],
      missing: ['单图比分、回合、选手统计及前瞻未录制；不会混入合成数值。', '比赛状态和赛制枚举含义待核验；当前为录制比分，不代表最新进度。'],
    };
  }
  return recordedDetailSchema.parse(result);
}

export function connectRecordedReferences(details: RecordedDetail[]): RecordedDetail[] {
  const keys = new Set(details.map(d => `${d.kind}:${d.id}`));
  const connect = (r: RecordedRef) => ({ ...r, available: keys.has(`${r.kind}:${r.id}`) });
  return details.map(d => {
    if (d.kind === 'player') return { ...d, currentTeam: d.currentTeam ? connect(d.currentTeam) : null };
    if (d.kind === 'match') return { ...d, tournament: connect(d.tournament), home: d.home.map(connect), away: d.away.map(connect) };
    if (d.kind === 'tournament') return { ...d, participants: d.participants.map(p => ({ team: connect(p.team), players: p.players.map(player => ({ ...player, person: connect(player.person) })) })) };
    return d;
  });
}
