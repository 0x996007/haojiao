import { entityDetailSchema, type EntityDetail, type EntitySummary, type Membership } from './entity-contracts';
import { demoTeams, playerName } from './identities';
import { sampleMatches, sampleSource } from './fixtures';
import { matchesForPlayer, membershipAt } from './entity-domain';

const legacy = { id: 'demo-legacy', name: '旧港竞技', shortName: 'OLD' };
const teams = [...demoTeams, legacy];
const people = demoTeams.flatMap(team => Array.from({ length: 5 }, (_, i) => ({ id: `${team.id}-p${i + 1}`, name: playerName(team, i), role: 'player' as const, position: ['决斗', '先锋', '控场', '守卫', '自由人'][i], teamId: team.id, realName: `样例选手${team.shortName}-${i + 1}` })));
const coach = { id: 'demo-coach', name: 'Coach·AUR', role: 'coach' as const, position: '主教练', teamId: demoTeams[0].id, realName: '样例教练' };
const allPeople = [...people, coach];
const memberships: Membership[] = allPeople.flatMap(p => p.id === 'demo-aurora-p1' ? [
  { teamId: legacy.id, playerId: p.id, role: p.role, from: '2025-01-01T00:00:00Z', until: '2026-11-01T00:00:00Z' },
  { teamId: p.teamId, playerId: p.id, role: p.role, from: '2026-11-01T00:00:00Z', until: null },
] : [{ teamId: p.teamId, playerId: p.id, role: p.role, from: '2026-01-01T00:00:00Z', until: null }]);
const summary = (value: Partial<EntitySummary> & Pick<EntitySummary, 'id' | 'kind' | 'name'>): EntitySummary => ({
  subtitle: '', region: 'CN', status: 'active', level: null, year: null, role: null, country: null, startDate: null, endDate: null, champion: null, ...value,
});
const stats = [{ label: 'ACS', value: 231, unit: '' }, { label: 'ADR', value: 148, unit: '' }, { label: 'KAST', value: 73, unit: '%' }, { label: 'Rating', value: null, unit: '' }];
const honor = { tournamentId: 'demo-autumn', title: '秋季杯 · 演示', date: '2026-10-25', placement: '冠军' };
const teamDetails: EntityDetail[] = teams.map((team, i) => {
  const current = memberships.filter(m => m.teamId === team.id && membershipAt(m, sampleSource.updatedAt));
  return entityDetailSchema.parse({ kind: 'team', summary: summary({ ...team, kind: 'team', subtitle: `${team.shortName} · ${i === 4 ? '已解散' : '职业战队'}`, region: i === 3 ? 'Pacific' : 'CN', status: i === 4 ? 'dissolved' : 'active' }),
    description: '合成战队档案，用于演示资料、阵容与比赛之间的导航。并非真实俱乐部。', shortName: team.shortName, foundedOn: '2025-01-01', dissolvedOn: i === 4 ? '2026-11-01' : null,
    roster: allPeople.filter(p => current.some(m => m.playerId === p.id)),
    people: allPeople.filter(p => memberships.some(m => m.teamId === team.id && m.playerId === p.id)),
    memberships: memberships.filter(m => m.teamId === team.id), honors: i === 0 ? [honor] : [],
    mapStats: i === 4 ? [] : [{ name: '隐世修所', played: 10, wins: 6, attack: 54, defense: 51 }, { name: '日落之城', played: 8, wins: 4, attack: null, defense: 49 }],
    metrics: i === 4 ? [] : stats, statsScope: '近三个月 · 固定合成样例，非当前比赛汇总；比例不由客户端平均',
    matches: sampleMatches.filter(m => m.home?.id === team.id || m.away?.id === team.id), source: sampleSource,
  });
});
const playerDetails: EntityDetail[] = allPeople.map((person, i) => {
  const history = memberships.filter(m => m.playerId === person.id);
  const current = history.find(m => membershipAt(m, sampleSource.updatedAt));
  return entityDetailSchema.parse({ kind: 'player', summary: summary({ id: person.id, kind: 'player', name: person.name, subtitle: `${person.realName} · ${person.position}`, region: person.teamId === 'demo-nova' ? 'Pacific' : 'CN', role: person.role, country: person.teamId === 'demo-nova' ? '韩国' : '中国' }),
    description: '合成人员档案；生涯区间、统计与荣誉仅用于功能演示。', realName: person.realName, position: person.position,
    currentTeam: teams.find(t => t.id === current?.teamId) ?? null, memberships: history, teams: teams.filter(t => history.some(m => m.teamId === t.id)),
    metrics: person.role === 'player' ? [...stats, { label: 'K', value: 320 + i, unit: '' }, { label: 'D', value: 270, unit: '' }, { label: 'A', value: 110, unit: '' }, { label: 'KD', value: null, unit: '' }, { label: 'KDA', value: null, unit: '' }] : [],
    statsScope: '生涯摘要 · S级赛事范围样例；独立合成记录，非当前比赛汇总，缺失指标不推算',
    honors: person.id === 'demo-aurora-p2' ? [honor] : [],
    agents: person.role === 'player' ? [{ name: '捷风', rounds: 120, acs: 242 }, { name: '斯凯', rounds: 64, acs: null }] : [],
    settings: [], matches: matchesForPlayer(sampleMatches, history), source: sampleSource,
  });
});
const tournamentDetails: EntityDetail[] = [
  { id: 'demo-invitational', name: '冬季邀请赛 · 演示', status: 'live', region: 'CN', level: 'A', start: '2026-12-09', end: '2026-12-11', year: '2026' },
  { id: 'demo-pacific-cup', name: '太平洋挑战赛 · 演示', status: 'upcoming', region: 'Pacific', level: 'B', start: '2026-12-10', end: '2026-12-15', year: '2026' },
  { id: 'demo-autumn', name: '秋季杯 · 演示', status: 'completed', region: 'CN', level: 'S', start: '2026-10-20', end: '2026-10-25', year: '2026' },
  { id: 'demo-next-year', name: '新年公开赛 · 演示', status: 'upcoming', region: 'EMEA', level: 'C', start: '2027-01-10', end: '2027-01-15', year: '2027' },
].map((event, i) => {
  const matches = sampleMatches.filter(m => m.tournamentId === event.id);
  const participants = i === 1 ? [demoTeams[3]] : demoTeams;
  return entityDetailSchema.parse({ kind: 'tournament', summary: summary({ id: event.id, name: event.name, kind: 'tournament', subtitle: i === 2 ? '已结束 · 单败淘汰' : '小组赛 / 淘汰赛', region: event.region as EntitySummary['region'], level: event.level as EntitySummary['level'], status: event.status as EntitySummary['status'], year: event.year, startDate: event.start, endDate: event.end, champion: i === 2 ? demoTeams[0] : null }),
    description: '合成赛事，用于演示目录筛选、参赛队伍、阶段与关联比赛。所有对阵与结果均非真实赛果。',
    organizer: '赛事演示工作室', location: i === 1 ? '线上' : '演示场馆', prize: null,
    rules: i === 2 ? '单败淘汰赛示例；详细轮次和奖金未采集。' : '小组赛 BO3；仅示意已完成比赛的胜负积分。淘汰赛对阵待确定。此处是合成赛制，不代表上游正式规则。',
    maps: ['隐世修所', '日落之城', '莲华古城'], participants,
    stages: i === 2 ? [] : [
      { id: `${event.id}-group`, name: '小组赛', format: '单循环 · BO3', startsOn: event.start, endsOn: event.end, matchIds: matches.map(m => m.id),
        standings: participants.map(t => {
          const finished = matches.filter(m => m.status === 'completed' && [m.home?.id, m.away?.id].includes(t.id));
          const won = finished.filter(m => m.home?.id === t.id ? m.homeScore! > m.awayScore! : m.awayScore! > m.homeScore!).length;
          return { teamId: t.id, played: finished.length, won, lost: finished.length - won, points: won, outcome: null };
        }).sort((a, b) => b.points - a.points), rounds: [] },
      { id: `${event.id}-final`, name: '淘汰赛', format: '单败 · 对阵待定', startsOn: event.end, endsOn: event.end, matchIds: [], standings: [],
        rounds: [{ name: '决赛', pairs: [{ homeId: null, awayId: null, homeScore: null, awayScore: null, matchId: null }] }] },
    ],
    placements: i === 2 ? [{ rank: 1, teamId: demoTeams[0].id, prize: null }, { rank: 2, teamId: demoTeams[1].id, prize: null }] : [],
    metrics: i === 2 ? stats : [], statsScope: '赛事统计样例 · 仅已结束赛事提供合成摘要，详细上游字段待核验', matches, source: sampleSource,
  });
});
export const sampleEntities: EntityDetail[] = [...tournamentDetails, ...teamDetails, ...playerDetails];
export const sampleSummaries = sampleEntities.map(e => e.summary);
