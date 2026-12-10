import { ThemeAction } from '../../components/ThemeAction';
import { useLiveSurface } from '../../components/use-live-surface';
import { MatchScrollView } from '../../components/MatchViewport';
import { RemoteAvatar } from '../../components/RemoteAvatar';
import { LiveProfileExtras } from '../entities/LiveProfileExtras';
import { LiveTournamentResults } from '../entities/LiveTournamentResults';
import { LiveTournamentStages } from '../entities/LiveTournamentStages';
import { LiveMatchPreview } from '../matches/LiveMatchPreview';
import { LiveMatchData } from '../matches/LiveMatchData';
import { createContext, useContext, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { Appbar, Button, Chip, List, SegmentedButtons, Switch, Text, useTheme } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { EmptyState, QueryState, styles, useScreenStyles } from '../../components/common';
import { useRecordedDetail, useRecordingIndex } from '../../data/recorded-repository';
import type { RecordedDetail, RecordedKind, RecordedRef } from '../../data/recorded-contracts';
import { dateInShanghai, timeInShanghai } from '../../data/domain';
import { usePreferences } from '../../state/preferences';

const LiveContext = createContext(false);
const labels: Record<RecordedKind, string> = { team: '战队', player: '选手', tournament: '赛事', match: '比赛' };
const back = () => router.canGoBack() ? router.back() : router.replace('/');
function RefRow({ reference }: { reference: RecordedRef }) {
  const live = useContext(LiveContext);
  return <List.Item title={reference.name} titleNumberOfLines={3} description={`${labels[reference.kind]} · ${reference.available ? live ? '请求上游详情' : '查看已录制详情' : '详情未录制'}`}
    onPress={reference.available ? () => router.push(live ? reference.kind === 'match' ? `/matches/${reference.id}` : `/entities/${reference.kind}/${reference.id}` : `/recordings/${reference.kind}/${reference.id}`) : undefined}
    left={reference.iconUrl ? () => <RemoteAvatar size={32} url={reference.iconUrl} label={reference.name} /> : undefined}
    right={reference.available ? p => <List.Icon {...p} icon="chevron-right" /> : undefined} />;
}
function Field({ label, value }: { label: string; value: string | number | null }) {
  const themed = useScreenStyles();
  return <View style={{ gap: 4 }}><Text variant="labelMedium" style={themed.muted}>{label}</Text><Text selectable>{value ?? '未提供'}</Text></View>;
}
function Body({ detail: d, hidden }: { detail: RecordedDetail; hidden: boolean }) {
  const themed = useScreenStyles();
  if (d.kind === 'team') return <View style={themed.section}>
    <Field label="简介" value={d.description} /><Field label="简称" value={d.shortName} /><Field label="赛区" value={d.regionLabel} />
    <Field label="城市" value={d.city} /><Field label="成立日期" value={d.foundedOn} /><Field label="解散日期" value={d.dissolvedOn} />
  </View>;
  if (d.kind === 'player') return <View style={themed.section}>
    <Field label="姓名" value={d.realName} /><Field label="国籍" value={d.country} /><Field label="位置" value={d.position} /><Field label="简介" value={d.description} />
    <Text variant="titleMedium">本次资料所属队伍</Text>{d.currentTeam ? <RefRow reference={d.currentTeam} /> : <Text>未提供所属队伍</Text>}
    <Text style={themed.muted}>当前关联不能用于推断历史比赛归属。</Text>
  </View>;
  if (d.kind === 'tournament') return <>
    <View style={themed.section}><Field label="届次" value={d.edition} /><Field label="日期（原始日期精度）" value={`${d.startDate ?? '未提供'} — ${d.endDate ?? '未提供'}`} />
      <Field label="赛区" value={d.regionLabel} /><Field label="等级" value={d.levelLabel} /><Field label="主办方" value={d.organizer} /><Field label="地点" value={d.location} />
      {!hidden && <><Field label="赛事总奖金" value={d.prize} /><Text variant="titleMedium">冠军</Text>{d.champion ? <RefRow reference={d.champion} /> : <Text>上游未提供冠军。</Text>}</>}{hidden ? <Text>防剧透：赛事介绍已隐藏。</Text> : <Field label="介绍" value={d.description} />}<Field label="规则原文" value={d.rules} />
    </View>
    <View style={themed.section}><Text variant="titleMedium">地图池</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{d.maps.map(m => <Chip key={m.id} avatar={<RemoteAvatar size={24} url={m.iconUrl} label={m.name} />}>{m.name}</Chip>)}</View>{!d.maps.length && <Text>未录制地图池</Text>}</View>
    <View style={themed.section}><Text variant="titleMedium">参赛队伍与赛事报名名单</Text><Text style={themed.muted}>名单仅属于本赛事快照，不表示当前阵容；合作小组保留原名。</Text>
      {d.participants.map(p => <View key={p.team.id}><RefRow reference={p.team} />{p.players.map((player, i) => <View key={`${player.person.id}-${player.rosterRole}-${i}`} style={{ paddingLeft: 12 }}><RefRow reference={player.person} /><Text variant="bodySmall" style={themed.muted}>{({ starter: '首发名单', substitute: '替补名单', coach: '教练名单' })[player.rosterRole]} · {player.position ?? '位置未提供'}</Text></View>)}</View>)}
      {!d.participants.length && <Text>未录制参赛队伍</Text>}
    </View>
  </>;
  const teams = [...d.home, ...d.away];
  return <>
    <View style={themed.section}><RefRow reference={d.tournament} /><Field label="阶段" value={d.stageName} /><Field label="轮次" value={d.roundName} />
      <Field label="开始时间 · 北京时间 UTC+8" value={d.startsAt ? `${dateInShanghai(d.startsAt)} ${timeInShanghai(d.startsAt)}` : null} />
      <Field label="比赛状态" value={({1:'未开始',2:'进行中',3:'已结束',4:'已延期',5:'已取消'} as Record<number,string>)[d.statusCode ?? 0] ?? '状态待确认'} /><Field label="赛制" value={d.formatCode && [1,3,5].includes(d.formatCode) ? `BO${d.formatCode}` : '赛制待确认'} /><Text variant="titleMedium">对阵</Text>{teams.map((t, i) => <RefRow key={`${t.id}-${i}`} reference={t} />)}
      <Text variant="headlineLarge" style={{ textAlign: 'center' }}>{hidden ? '比分已隐藏' : [1,4,5].includes(d.statusCode ?? 0) ? 'VS' : `${d.homeScore ?? '—'} : ${d.awayScore ?? '—'}`}</Text>
      <Text style={themed.muted}>系列比分，不是单图回合比分。</Text>
    </View>
    <View style={themed.section}><Text variant="titleMedium">地图 BP · 响应快照</Text>
      {hidden ? <Text>防剧透：BP与结果已隐藏。</Text> : d.bpAvailable && d.veto.length ? d.veto.map(v => <View key={v.sequence} style={{ gap: 4 }}>
        <Text>{v.sequence}. {v.action === 'REMAIN' ? '剩余地图' : v.action} · {v.mapName}</Text>
        <Text style={themed.muted}>{v.operatorTeamId ? teams.find(t => t.id === v.operatorTeamId)?.name ?? '操作队伍未录制' : '未指定操作队伍'}</Text>
      </View>) : <Text>暂无可用 BP 记录</Text>}
    </View>
  </>;
}
export function RecordingIndexScreen({ live = false }: { live?: boolean }) {
  const themed = useScreenStyles();
  const query = useRecordingIndex();
  return <LiveContext.Provider value={live}><SafeAreaView style={themed.page}><Appbar.Header statusBarHeight={0}><Appbar.BackAction onPress={back} /><Appbar.Content title={live ? "实时详情接口" : "已录制真实详情"} /><ThemeAction /></Appbar.Header>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}>
      <Text style={themed.muted}>{live ? '以下是已验证的四个接口入口，名称来自既有录制。打开详情才请求上游；不保证所有关联对象都有完整字段。赛程和目录仍为合成样例。' : '此处读取本地保存的真实接口响应，不请求实时上游。赛程和目录仍为合成演示，二者不混合补值。'}</Text>
      {query.isPending || query.isError || !query.data ? <QueryState loading={query.isPending} error={query.error} retry={() => void query.refetch()} /> : <>
        <Text>{query.data.source.label} · {query.data.source.capturedOn}</Text>
        {query.data.items.map(item => <View key={`${item.kind}:${item.id}`} style={themed.section}><RefRow reference={item} /></View>)}
        {!query.data.items.length && <EmptyState title="暂无录制详情" message="本地数据服务未提供可用记录。" />}
      </>}
    </ScrollView></SafeAreaView></LiveContext.Provider>;
}
export function RecordedScreen({ kind, id, live = false }: { kind: RecordedKind; id: string; live?: boolean }) {
  const theme = useTheme();
  const themed = useScreenStyles();
  const active = useLiveSurface();
  const query = useRecordedDetail(kind, id, live, undefined, active);
  const { hideScores, setHideScores } = usePreferences();
  const d = query.data;
  const [matchTab, setMatchTab] = useState('data');
  return <LiveContext.Provider value={live}><SafeAreaView style={themed.page}><Appbar.Header statusBarHeight={0}><Appbar.BackAction onPress={back} /><Appbar.Content title={`${labels[kind]} · ${live ? '实时详情' : '录制详情'}`} /><Appbar.Action icon="refresh" accessibilityLabel={live ? "刷新实时详情" : "刷新录制详情"} onPress={() => void query.refetch()} /><ThemeAction /></Appbar.Header>
    <MatchScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}>
      {query.isPending || query.isError || !d ? <QueryState loading={query.isPending} error={query.error} retry={() => void query.refetch()} /> : <>
        <View style={[themed.section, { backgroundColor: theme.colors.primaryContainer }]}><Text variant="labelLarge">{d.source.label}</Text><Text>{d.source.mode === 'live' ? `请求时间 ${dateInShanghai(d.source.receivedAt)} ${timeInShanghai(d.source.receivedAt)} UTC+8` : `录制日期 ${d.source.capturedOn} · 非实时，不轮询`}</Text>
          <View style={styles.row}><RemoteAvatar size={48} label={d.name} url={d.iconUrl} /><Text variant="headlineSmall" style={{ flex: 1 }}>{d.name}</Text></View>
        </View>
        <View style={styles.between}><Text>防剧透</Text><Switch value={hideScores} onValueChange={setHideScores} accessibilityLabel="防剧透" /></View>
        <Body detail={d} hidden={hideScores} />
        {live && (d.kind === 'team' || d.kind === 'player') && <LiveProfileExtras key={d.id} kind={d.kind} id={d.id} hidden={hideScores} />}
        {live && d.kind === 'tournament' && <>
          <LiveTournamentStages id={d.id} hidden={hideScores} />
          {hideScores ? <Text style={themed.muted}>防剧透已隐藏冠军、奖金、名次与统计。</Text> : <LiveTournamentResults id={d.id} statsAvailable={d.statsAvailable} />}
        </>}
        {live && d.kind === 'match' && <>
          <SegmentedButtons value={matchTab} onValueChange={setMatchTab} buttons={[{ value: 'data', label: '比赛数据' }, { value: 'preview', label: '赛前前瞻' }]} />
          {matchTab === 'data' ? <LiveMatchData id={d.id} status={d.statusCode} hidden={hideScores} homeName={d.home.map(t => t.name).join(' / ') || '主队未提供'} awayName={d.away.map(t => t.name).join(' / ') || '客队未提供'} />
            : <LiveMatchPreview teamIds={[d.home.map(t => t.id), d.away.map(t => t.id)]} id={d.id} hidden={hideScores} home={d.home.map(t => t.name).join(' / ') || '主队未提供'} away={d.away.map(t => t.name).join(' / ') || '客队未提供'} />}
        </>}
        <View style={themed.section}><Text variant="titleMedium">当前数据缺口</Text>{d.missing.map(message => <Text key={message} style={themed.muted}>{message}</Text>)}</View>
        <Button onPress={live ? back : () => router.push('/recordings')}>{live ? '返回上一页' : '查看其他已录制详情'}</Button>
      </>}
    </MatchScrollView></SafeAreaView></LiveContext.Provider>;
}
