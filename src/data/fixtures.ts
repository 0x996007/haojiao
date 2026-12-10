import { demoTeams, playerName } from './identities';
import { detailSchema, type Match, type MatchDetail, type PlayerStats, type Source, type Team } from './contracts';

// Entirely synthetic: never describe these fixtures as current upstream results.
export const SAMPLE_DAY = '2026-12-10';
export const sampleSource: Source = { mode: 'sample', label: '合成样例 · 非真实赛果', updatedAt: '2026-12-10T08:00:00Z', snapshotId: 'demo-v1' };
const teams = demoTeams;
const base = { tournamentId: 'demo-invitational', tournament: '冬季邀请赛 · 演示', stage: '小组赛 · 第一轮', region: 'CN' as const, level: 'A' as const, bestOf: 3 as const };
export const sampleMatches: Match[] = [
  { ...base, id: 'demo-live', startsAt: '2026-12-10T08:00:00Z', status: 'live', home: teams[0], away: teams[1], homeScore: 1, awayScore: 0 },
  { ...base, id: 'demo-next', startsAt: '2026-12-10T11:00:00Z', status: 'scheduled', home: teams[2], away: teams[3], homeScore: null, awayScore: null },
  { ...base, id: 'demo-finished', startsAt: '2026-12-10T05:00:00Z', status: 'completed', home: teams[1], away: teams[2], homeScore: 2, awayScore: 1 },
  { ...base, id: 'demo-pacific', tournament: '太平洋挑战赛 · 演示', tournamentId: 'demo-pacific-cup', region: 'Pacific', level: 'B', startsAt: '2026-12-10T12:00:00Z', status: 'scheduled', home: teams[3], away: null, homeScore: null, awayScore: null },
  { ...base, id: 'demo-delayed', startsAt: '2026-12-11T08:00:00Z', status: 'postponed', home: teams[0], away: teams[2], homeScore: null, awayScore: null },
  { ...base, id: 'demo-cancelled', startsAt: '2026-12-09T08:00:00Z', status: 'cancelled', home: teams[1], away: teams[3], homeScore: null, awayScore: null },
];
function mapsFor(match: Match): MatchDetail['maps'] {
  const active = match.status === 'live' || match.status === 'completed';
  return ['隐世修所', '日落之城', '莲华古城'].map((name, i) => {
    const played = active && (match.status === 'completed' || i === 0);
    const live = match.status === 'live' && i === 1;
    const homeRounds = played ? (i === 1 ? 8 : 13) : live ? 6 : null;
    const awayRounds = played ? (i === 1 ? 13 : 9) : live ? 4 : null;
    const wins = Array.from({ length: (homeRounds ?? 0) + (awayRounds ?? 0) }, (_, index) => ({
      number: index + 1, winner: (index < Math.min(homeRounds ?? 0, awayRounds ?? 0) * 2 ? (index % 2 ? 'away' : 'home') : (homeRounds ?? 0) > (awayRounds ?? 0) ? 'home' : 'away') as 'home' | 'away',
      homeSide: (index < 12 ? 'attack' : 'defense') as 'attack' | 'defense',
    }));
    return { id: `map-${i + 1}`, name, number: i + 1, status: played ? 'completed' : live ? 'live' : 'scheduled', homeRounds, awayRounds, rounds: wins };
  });
}
function statsFor(match: Match, maps: MatchDetail['maps']): PlayerStats[] {
  if (!['live', 'completed'].includes(match.status)) return [];
  return [null, ...maps.filter(m => m.status !== 'scheduled').map(m => m.id)].flatMap(mapId =>
    (['all', 'attack', 'defense'] as const).flatMap(side => [match.home, match.away].filter((t): t is Team => !!t).flatMap((team, ti) =>
      Array.from({ length: 5 }, (_, i) => ({
        playerId: `${team.id}-p${i + 1}`, name: playerName(team, i),
        teamId: team.id, agent: ['捷风', '猎枭', '幽影', '奇乐', '斯凯'][i], mapId, side,
        // Values are illustrative observations, not calculated definitions of ACS/Rating/KAST.
        metrics: { rating: i === 4 ? null : Number((1.3 - i * 0.08).toFixed(2)), acs: 250 - i * 19 - ti * 10,
          kills: (side === 'all' ? 20 : 10) - i, deaths: 12 + i, assists: 7 + i,
          diff: (side === 'all' ? 20 : 10) - i - (12 + i), kast: 75 - i, adr: 155 - i * 7, hs: 28 + i,
          fk: 3, fd: 2, clutch: null, multiKills: 2, ace: 0 },
      })))));
}
export const sampleDetails = Object.fromEntries(sampleMatches.map(match => {
  const maps = mapsFor(match);
  const detail = detailSchema.parse({ match, maps,
    veto: ['天枢云阙', '幽邃地窟', '隐世修所', '日落之城', '盐海矿镇', '源工重镇', '莲华古城'].map((map, i) => ({
      sequence: i + 1, action: i === 6 ? 'DECIDER' : i === 2 || i === 3 ? 'PICK' : 'BAN', map,
      teamId: i === 6 ? null : (i % 2 ? match.away?.id : match.home?.id) ?? null,
    })), stats: statsFor(match, maps),
    preview: { note: '以下记录为合成演示；深度前瞻接口与统计范围尚待核验。',
      meetings: match.away ? [{ date: '2026-11-25', event: '秋季杯 · 演示', homeScore: 2, awayScore: 1 }] : [],
      recentHome: ['W', 'W', 'L', 'W', 'L'], recentAway: match.away ? ['L', 'W', 'L', 'W', 'W'] : [],
      scopes: (['season', 'last5', 'last10'] as const).map((id, i) => ({
        id, label: ['本赛季', '近5场', '近10场'][i], sampleSize: [18, 5, 10][i],
        comparisons: [
          { label: 'ACS', unit: '', home: 230 + i * 4, away: 221 + i * 3 },
          { label: '每回合击杀', unit: '', home: 0.76 + i * 0.01, away: 0.71 },
          { label: '每回合助攻', unit: '', home: 0.24, away: 0.27 },
          { label: '每回合死亡', unit: '', home: 0.65, away: 0.68 },
          { label: 'ADR', unit: '', home: 147 + i, away: 139 + i * 2 },
          { label: 'HS%', unit: '%', home: 28 + i, away: 26 + i },
          { label: '每回合首杀', unit: '', home: 0.16, away: 0.14 },
          { label: '每回合首死', unit: '', home: 0.12, away: null },
        ].map(row => ({ ...row, away: match.away ? row.away : null })),
        agents: ['捷风', '猎枭', '幽影'].map((name, n) => ({ name, homePicks: [12, 4, 7][i] - n, awayPicks: match.away ? [11, 3, 6][i] - n : 0 })),
        maps: ['隐世修所', '日落之城', '莲华古城'].map((name, n) => ({ name, homeAttack: 51 + n + i, homeDefense: 54 - n, awayAttack: match.away ? 49 + n : null, awayDefense: match.away ? 52 - n : null })),
      })),
    }, source: sampleSource,
  });
  return [match.id, detail];
}));
