import { ThemeAction } from '../../components/ThemeAction';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Appbar, Avatar, Button, Chip, Divider, List, Switch, Text, useTheme } from 'react-native-paper';
import { router } from 'expo-router';
import type { EntityDetail, EntityKind } from '../../data/entity-contracts';
import type { Match } from '../../data/contracts';
import { useEntity } from '../../data/queries';
import { entityStatusLabels, membershipAt, roleLabels } from '../../data/entity-domain';
import { regionLabels, statusLabels } from '../../data/domain';
import { usePreferences } from '../../state/preferences';
import { EmptyState, QueryState, SourceNotice, styles, useScreenStyles } from '../../components/common';
import { MatchCard } from '../../components/MatchCard';

type Tournament = Extract<EntityDetail, { kind: 'tournament' }>;
type Team = Extract<EntityDetail, { kind: 'team' }>;
type Player = Extract<EntityDetail, { kind: 'player' }>;
const tabs = {
  tournament: ['简介', '阶段', '比赛', '排名', '数据'],
  team: ['总览', '数据', '选手', '荣誉', '赛程'],
  player: ['统计', '数据', '生涯', '荣誉', '赛程', '游戏设置'],
};
function LinkRow({ kind, id, title, description }: { kind: EntityKind; id: string; title: string; description?: string }) {
  return <List.Item title={title} description={description} titleNumberOfLines={2} onPress={() => router.push(`/entities/${kind}/${id}`)} right={p => <List.Icon {...p} icon="chevron-right" />} style={{ paddingVertical: 0 }} />;
}
function Results({ children }: { children: React.ReactNode }) {
  const { hideScores } = usePreferences();
  return hideScores ? <EmptyState title="防剧透已开启" message="此处成绩、排名和统计已隐藏，可在顶部关闭防剧透后查看。" /> : <>{children}</>;
}
function Metrics({ detail }: { detail: EntityDetail }) {
  const theme = useTheme();
  const themed = useScreenStyles();
  return <View style={themed.section}><Text variant="titleMedium">统计摘要</Text><Text variant="bodySmall" style={themed.muted}>{detail.statsScope}</Text><Results>
    {detail.metrics.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{detail.metrics.map(m => <View key={m.label} style={{ minWidth: 100, flexGrow: 1, padding: 14, backgroundColor: theme.colors.elevation.level1, borderRadius: 12 }}><Text variant="labelMedium" style={themed.muted}>{m.label}</Text><Text variant="headlineSmall">{m.value === null ? '—' : `${m.value}${m.unit}`}</Text></View>)}</View> : <Text style={themed.muted}>暂无该范围统计，缺失值不作为零处理。</Text>}
  </Results></View>;
}
function Honors({ honors }: { honors: (Team | Player)['honors'] }) {
  const themed = useScreenStyles();
  return <View style={themed.section}><Text variant="titleMedium">荣誉</Text><Results>{honors.length ? honors.map(h => <LinkRow key={h.tournamentId} kind="tournament" id={h.tournamentId} title={`${h.placement} · ${h.title}`} description={h.date} />) : <Text style={themed.muted}>当前样例未记录荣誉。</Text>}</Results></View>;
}
function MatchList({ matches }: { matches: Match[] }) {
  const themed = useScreenStyles();
  const [status, setStatus] = useState('all');
  const [limit, setLimit] = useState(5);
  const filtered = matches.filter(m => status === 'all' || status === m.status).sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  return <View style={{ gap: 12 }}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{Object.entries(statusLabels).map(([key, label]) => <Chip key={key} selected={status === key} onPress={() => { setStatus(key); setLimit(5); }}>{label}</Chip>)}</ScrollView><Text variant="labelSmall" style={themed.muted}>{filtered.length} 场 · 北京时间 UTC+8 · 固定样例</Text>
    {filtered.length ? filtered.slice(0, limit).map(m => <View key={m.id}><Text variant="labelMedium" style={{ marginBottom: 8 }}>{new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(m.startsAt))}</Text><MatchCard match={m} /></View>) : <EmptyState title="暂无关联比赛" message="当前样例或筛选范围没有比赛，不代表该实体没有其他历史记录。" />}
    {filtered.length > limit && <Button onPress={() => setLimit(n => n + 5)}>加载更多</Button>}
  </View>;
}
function TeamMaps({ detail }: { detail: Team }) {
  const themed = useScreenStyles();
  return <View style={themed.section}><Text variant="titleMedium">近三个月 · 地图数据</Text><Results>{detail.mapStats.length ? detail.mapStats.map(m => <View key={m.name} style={{ gap: 6 }}><Text variant="titleSmall">{m.name}</Text><Text style={themed.muted}>出场 {m.played} · 胜场 {m.wins}</Text><Text>攻方 {m.attack === null ? '—' : `${m.attack}%`} / 守方 {m.defense === null ? '—' : `${m.defense}%`}</Text><Divider /></View>) : <Text>暂无地图数据</Text>}</Results></View>;
}
function Roster({ detail, history = false }: { detail: Team; history?: boolean }) {
  const themed = useScreenStyles();
  const [scope, setScope] = useState('current');
  const current = !history || scope === 'current';
  return <View style={themed.section}><Text variant="titleMedium">{current ? '现役阵容' : '历史归属'}</Text>
    {history && <View style={styles.row}><Chip selected={scope === 'current'} onPress={() => setScope('current')}>现役</Chip><Chip selected={scope === 'history'} onPress={() => setScope('history')}>历史</Chip></View>}
    {current ? detail.roster.length ? detail.roster.map(p => <LinkRow key={p.id} kind="player" id={p.id} title={p.name} description={`${roleLabels[p.role]} · ${p.position}`} />) : <Text style={themed.muted}>当前无在役人员</Text> : detail.memberships.length ? detail.memberships.map(m => <LinkRow key={`${m.playerId}-${m.from}`} kind="player" id={m.playerId} title={detail.people.find(p => p.id === m.playerId)?.name ?? m.playerId} description={`${m.from.slice(0, 10)} — ${m.until?.slice(0, 10) ?? '至今'} · ${roleLabels[m.role]}`} />) : <Text>没有归属记录</Text>}
    <Text variant="bodySmall" style={themed.muted}>阵容以 {detail.source.updatedAt.slice(0, 10)} 快照为准，归属日期为UTC；比赛人员按比赛发生时的归属关联。</Text>
  </View>;
}
function TeamBody({ detail, tab }: { detail: Team; tab: string }) {
  const themed = useScreenStyles();
  if (tab === '数据') return <><Metrics detail={detail} /><TeamMaps detail={detail} /></>;
  if (tab === '选手') return <Roster detail={detail} history />;
  if (tab === '荣誉') return <Honors honors={detail.honors} />;
  if (tab === '赛程') return <MatchList matches={detail.matches} />;
  return <><View style={themed.section}><Text variant="titleMedium">战队资料</Text><Text>{detail.description}</Text><Text style={themed.muted}>成立：{detail.foundedOn}{detail.dissolvedOn ? `\n解散：${detail.dissolvedOn}` : ''}</Text></View><Roster detail={detail} /><Honors honors={detail.honors} /><TeamMaps detail={detail} /><Text variant="titleMedium">近期比赛</Text><MatchList matches={detail.matches} /></>;
}
function PlayerBody({ detail, tab }: { detail: Player; tab: string }) {
  const themed = useScreenStyles();
  if (tab === '生涯') return <View style={themed.section}><Text variant="titleMedium">队伍与身份经历</Text>{!detail.memberships.length && <Text style={themed.muted}>暂无队伍与身份经历记录。</Text>}{[...detail.memberships].sort((a, b) => b.from.localeCompare(a.from)).map(m => <LinkRow key={`${m.teamId}-${m.from}`} kind="team" id={m.teamId} title={detail.teams.find(t => t.id === m.teamId)?.name ?? m.teamId} description={`${m.from.slice(0, 10)} — ${m.until?.slice(0, 10) ?? '至今'} · ${roleLabels[m.role]}${membershipAt(m, detail.source.updatedAt) ? ' · 当前归属' : ''}`} />)}<Text variant="bodySmall" style={themed.muted}>UTC生效区间：开始日包含、结束时刻不包含。固定合成履历。</Text></View>;
  if (tab === '荣誉') return <Honors honors={detail.honors} />;
  if (tab === '赛程') return <MatchList matches={detail.matches} />;
  if (tab === '游戏设置') return <EmptyState title="暂无游戏设置" message="当前样例没有设备或游戏参数；未编造灵敏度、准星等值。真实字段仍待有内容的响应核验。" />;
  return <>{tab === '统计' && <View style={themed.section}><Text>{detail.description}</Text><Text>姓名：{detail.realName}</Text><Text>地区：{detail.summary.country ?? '—'} · {detail.position}</Text>{detail.currentTeam ? <LinkRow kind="team" id={detail.currentTeam.id} title={detail.currentTeam.name} description="当前所属队伍" /> : <Text>当前无所属队伍</Text>}</View>}
    <Metrics detail={detail} /><View style={themed.section}><Text variant="titleMedium">常用特工</Text><Results>{detail.agents.length ? detail.agents.map(a => <View key={a.name} style={styles.between}><Text>{a.name}</Text><Text>{a.rounds} 回合 · ACS {a.acs ?? '—'}</Text></View>) : <Text>当前身份暂无选手统计。</Text>}</Results></View>
    {tab === '统计' && <><Honors honors={detail.honors} /><Text variant="titleMedium">近期比赛</Text><MatchList matches={detail.matches} /></>}
  </>;
}
function TournamentBody({ detail, tab }: { detail: Tournament; tab: string }) {
  const theme = useTheme();
  const themed = useScreenStyles();
  const [stageId, setStageId] = useState('all');
  const stage = detail.stages.find(s => s.id === stageId);
  const teamName = (id: string | null) => detail.participants.find(t => t.id === id)?.name ?? '待定队伍';
  const stagePicker = <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}><Chip selected={stageId === 'all'} onPress={() => setStageId('all')}>全部阶段</Chip>{detail.stages.map(s => <Chip key={s.id} selected={stageId === s.id} onPress={() => setStageId(s.id)}>{s.name}</Chip>)}</ScrollView>;
  if (tab === '比赛') return <>{stagePicker}<MatchList matches={detail.matches.filter(m => !stage || stage.matchIds.includes(m.id))} /></>;
  if (tab === '数据') return <Metrics detail={detail} />;
  if (tab === '排名') return <View style={themed.section}><Text variant="titleMedium">最终排名</Text><Results>{detail.placements.length ? detail.placements.map(p => <LinkRow key={p.teamId} kind="team" id={p.teamId} title={`#${p.rank}  ${teamName(p.teamId)}`} description={`奖金：${p.prize ?? '未公布'}`} />) : <Text style={themed.muted}>赛事尚未结束或未采集最终名次。</Text>}</Results></View>;
  if (tab === '阶段') return <>{stagePicker}{(stage ? [stage] : detail.stages).map(s => <View key={s.id} style={themed.section}><Text variant="titleMedium">{s.name} · {s.format}</Text><Text style={themed.muted}>{s.startsOn} — {s.endsOn}</Text><Results>
    {s.standings.length > 0 && <><Text variant="bodySmall" style={themed.muted}>样例积分：胜1负0，取消/未结束不计分；晋级规则待核验。</Text>{s.standings.map((row, index) => <View key={row.teamId} style={{ gap: 4 }}><LinkRow kind="team" id={row.teamId} title={`${index + 1}. ${teamName(row.teamId)}`} description={`场 ${row.played} · 胜 ${row.won} / 负 ${row.lost} · 积分 ${row.points} · ${row.outcome ?? '晋级未定'}`} /><Divider /></View>)}</>}
    {s.rounds.map(r => <View key={r.name} style={{ gap: 10 }}><Text variant="titleSmall">{r.name}</Text>{r.pairs.map((pair, i) => <View key={i} style={{ padding: 12, backgroundColor: theme.colors.elevation.level1, borderRadius: 12, gap: 8 }}><Text>{teamName(pair.homeId)}  {pair.homeScore ?? '—'}</Text><Text>{teamName(pair.awayId)}  {pair.awayScore ?? '—'}</Text>{pair.matchId && <Button onPress={() => router.push(`/matches/${pair.matchId}`)}>查看比赛</Button>}</View>)}</View>)}
  </Results></View>)}{!detail.stages.length && <EmptyState title="暂无阶段快照" message="此归档样例只包含名次与荣誉，复杂赛制与完整轮次不在当前演示范围。" />}</>;
  return <><View style={themed.section}><Text variant="titleMedium">赛事介绍</Text><Text>{detail.description}</Text><Text style={themed.muted}>{detail.summary.startDate} — {detail.summary.endDate}</Text><Text>主办方：{detail.organizer}</Text><Text>地点：{detail.location}</Text><Text>奖金：{detail.prize ?? '未公布'}</Text>{detail.summary.champion && <Results><LinkRow kind="team" id={detail.summary.champion.id} title={detail.summary.champion.name} description="冠军" /></Results>}</View>
    <View style={themed.section}><Text variant="titleMedium">规则与地图池</Text><Text style={{ lineHeight: 24 }}>{detail.rules}</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{!detail.maps.length && <Text style={themed.muted}>暂无地图池资料。</Text>}{detail.maps.map(m => <Chip key={m}>{m}</Chip>)}</View></View>
    <View style={themed.section}><Text variant="titleMedium">参赛队伍 · {detail.participants.length}</Text>{!detail.participants.length && <Text style={themed.muted}>暂无参赛队伍资料。</Text>}{detail.participants.map(t => <LinkRow key={t.id} kind="team" id={t.id} title={t.name} description={t.shortName} />)}</View>
  </>;
}
export default function EntityScreen({ kind, id }: { kind: EntityKind; id: string }) {
  const theme = useTheme();
  const themed = useScreenStyles();
  const query = useEntity(kind, id);
  const [tab, setTab] = useState(tabs[kind][0]);
  const { hideScores, setHideScores } = usePreferences();
  const detail = query.data;
  return <SafeAreaView style={themed.page} edges={['top', 'bottom', 'left', 'right']}><Appbar.Header statusBarHeight={0}><Appbar.BackAction onPress={() => router.canGoBack() ? router.back() : router.replace('/')} /><Appbar.Content title={kind === 'tournament' ? '赛事详情' : kind === 'team' ? '战队档案' : '选手档案'} /><Appbar.Action icon="refresh" onPress={() => void query.refetch()} accessibilityLabel="刷新资料" /><ThemeAction /></Appbar.Header>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}>
      {!detail || query.isError ? <QueryState loading={query.isPending} error={query.error} retry={() => void query.refetch()} /> : <>
        <SourceNotice source={detail.source} /><View style={[themed.section, { backgroundColor: theme.colors.primaryContainer }]}><View style={styles.row}><Avatar.Text size={56} label={detail.summary.name.slice(0, 2)} /><View style={{ flex: 1 }}><Text variant="headlineSmall" style={{ fontWeight: '800' }}>{detail.summary.name}</Text><Text style={themed.muted}>{detail.summary.subtitle}</Text></View></View><Text>{regionLabels[detail.summary.region]} · {entityStatusLabels[detail.summary.status]}{detail.summary.level ? ` · ${detail.summary.level}级` : ''}</Text></View>
        <View style={styles.between}><Text variant="labelMedium">防剧透 · 成绩与统计</Text><Switch value={hideScores} onValueChange={setHideScores} accessibilityLabel="防剧透" /></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{tabs[kind].map(t => <Chip key={t} selected={tab === t} showSelectedCheck={false} onPress={() => setTab(t)}>{t}</Chip>)}</ScrollView>
        {detail.kind === 'tournament' ? <TournamentBody detail={detail} tab={tab} /> : detail.kind === 'team' ? <TeamBody detail={detail} tab={tab} /> : <PlayerBody detail={detail} tab={tab} />}
        <Text variant="bodySmall" style={themed.muted}>本页为固定合成样例，不是实时或正式接口结果。未核验的深度数据字段、完整赛制和游戏设置仍保留待补验状态。</Text>
      </>}
    </ScrollView></SafeAreaView>;
}
