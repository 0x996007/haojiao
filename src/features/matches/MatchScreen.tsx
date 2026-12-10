import { ThemeAction } from '../../components/ThemeAction';
import { PreviewRangeButtons } from './PreviewRangeButtons';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Appbar, Avatar, Button, Chip, Dialog, Divider, Portal, SegmentedButtons, Switch, Text, useTheme } from 'react-native-paper';
import { router } from 'expo-router';
import { useMatch } from '../../data/queries';
import { dateInShanghai, scoreText, statusLabels, timeInShanghai } from '../../data/domain';
import { usePreferences } from '../../state/preferences';
import { EmptyState, QueryState, SourceNotice, styles, useScreenStyles } from '../../components/common';
import { StatsTable } from './StatsTable';

export default function MatchScreen({ id }: { id: string }) {
  const theme = useTheme();
  const themed = useScreenStyles();
  const result = useMatch(id);
  const [tab, setTab] = useState('data');
  const [map, setMap] = useState('all');
  const [previewScope, setPreviewScope] = useState('last5');
  const [side, setSide] = useState('all');
  const [revealed, setRevealed] = useState(false);
  const [round, setRound] = useState<string | null>(null);
  const { hideScores, setHideScores } = usePreferences();
  const hidden = hideScores && !revealed;
  const detail = result.data;
  const match = detail?.match;
  const comparison = detail?.preview.scopes.find(s => s.id === previewScope);
  const currentMap = detail?.maps.find(m => m.id === map);
  const rows = detail?.stats.filter(p => p.mapId === (map === 'all' ? null : map) && p.side === side) ?? [];
  const back = () => router.canGoBack() ? router.back() : router.replace('/');
  return <SafeAreaView style={themed.page} edges={['top', 'bottom', 'left', 'right']}>
    <Appbar.Header statusBarHeight={0} style={{ backgroundColor: theme.colors.background }}><Appbar.BackAction onPress={back} /><Appbar.Content title="比赛详情" /><Appbar.Action icon="refresh" accessibilityLabel="刷新比赛" onPress={() => void result.refetch()} /><ThemeAction /></Appbar.Header>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={result.isRefetching} onRefresh={() => void result.refetch()} />}>
      {!detail || result.isError ? <QueryState loading={result.isPending} error={result.error} retry={() => void result.refetch()} /> : match && <>
        <SourceNotice source={detail.source} />
        <Pressable accessibilityRole="link" onPress={() => router.push(`/entities/tournament/${match.tournamentId}`)}><Text variant="labelLarge" style={{ color: theme.colors.primary }}>{match.tournament}  ↗</Text></Pressable>
        <View style={[themed.section, { gap: 18 }]}>
          <View style={styles.between}><Text variant="labelMedium" style={{ flex: 1 }}>{match.stage}</Text><Chip compact>{statusLabels[match.status]}</Chip></View>
          <View style={styles.between}>
            {[match.home, match.away].map((team, index) => <View key={index} style={{ flex: 1, alignItems: 'center', gap: 8 }}>
              <Avatar.Text size={56} label={team?.shortName.slice(0, 2) ?? '?'} style={{ backgroundColor: index ? theme.colors.tertiaryContainer : theme.colors.primaryContainer }} />
              <Pressable disabled={!team} accessibilityRole="link" onPress={() => team && router.push(`/entities/team/${team.id}`)}><Text variant="titleSmall" style={{ textAlign: 'center' }}>{team?.name ?? '待定队伍'}{team ? ' ↗' : ''}</Text></Pressable>
            </View>)}
          </View>
          <Text variant="displaySmall" style={{ textAlign: 'center', fontWeight: '800', color: theme.colors.primary }}>{scoreText(match, hidden)}</Text>
          <Text style={{ textAlign: 'center', color: theme.colors.onSurfaceVariant }}>{dateInShanghai(match.startsAt)}  {timeInShanghai(match.startsAt)} · BO{match.bestOf}{'\n'}北京时间 UTC+8</Text>
          <Divider /><View style={styles.between}><Text variant="labelMedium">防剧透</Text><Switch value={hideScores} accessibilityLabel="防剧透" onValueChange={v => { setHideScores(v); setRevealed(false); }} /></View>
          {hideScores && <Button mode="contained-tonal" onPress={() => setRevealed(!revealed)}>{revealed ? '重新隐藏本场' : '仅揭示本场结果'}</Button>}
        </View>
        <SegmentedButtons value={tab} onValueChange={setTab} buttons={[{ value: 'data', label: '比赛数据' }, { value: 'preview', label: '赛前前瞻' }]} />
        {hidden ? <EmptyState title="结果已隐藏" message="地图比分、回合、选手统计及近期胜负均受防剧透保护。" action="仅揭示本场" onAction={() => setRevealed(true)} /> : tab === 'data' ? <>
          <View style={themed.section}><Text variant="titleMedium">地图 BP</Text>{!detail.veto.length && <Text style={themed.muted}>暂无地图 BP 记录。</Text>}<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{detail.veto.map(v => <View key={v.sequence} style={{ width: 112, borderRadius: 12, backgroundColor: v.action === 'PICK' ? theme.colors.primaryContainer : theme.colors.elevation.level1, padding: 12, gap: 5 }}>
            <Text variant="labelSmall">0{v.sequence} · {v.action === 'DECIDER' ? '决胜图' : v.action}</Text><Text variant="titleSmall">{v.map}</Text><Text variant="labelSmall" style={themed.muted}>{v.teamId === match.home?.id ? match.home?.shortName : v.teamId === match.away?.id ? match.away?.shortName : '—'}</Text>
          </View>)}</ScrollView></View>
          <View style={themed.section}><Text variant="titleMedium">地图比分</Text>{!detail.maps.length && <Text style={themed.muted}>暂无地图记录。</Text>}{detail.maps.map(m => <Pressable key={m.id} onPress={() => setMap(m.id)} style={[styles.between, { paddingVertical: 8 }]}><Text style={{ flex: 1 }}>0{m.number}   {m.name}</Text><Text variant="titleMedium">{m.homeRounds ?? '—'} : {m.awayRounds ?? '—'}</Text><Text variant="labelSmall" style={themed.muted}>{statusLabels[m.status]}</Text></Pressable>)}</View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}><Chip selected={map === 'all'} onPress={() => setMap('all')}>全场</Chip>{detail.maps.map(m => <Chip key={m.id} selected={map === m.id} onPress={() => setMap(m.id)}>{m.name}</Chip>)}</ScrollView>
          {currentMap && <View style={themed.section}><Text variant="titleMedium">回合记录 · {currentMap.name}</Text><Text variant="bodySmall" style={themed.muted}>绿色：{match.home?.shortName}获胜 · 棕色：{match.away?.shortName}获胜</Text>
            {currentMap.rounds.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{currentMap.rounds.map(r => <Pressable key={r.number} accessibilityRole="button" accessibilityLabel={`第${r.number}回合`} onPress={() => setRound(`第 ${r.number} 回合\n胜方：${r.winner === 'home' ? match.home?.name : match.away?.name}\n${match.home?.shortName}：${r.homeSide === 'attack' ? '进攻' : '防守'}\n\n合成演示回合；装备、经济及击杀时间线尚未接入。`)} style={{ width: 40, height: 44, borderRadius: 10, backgroundColor: r.winner === 'home' ? theme.colors.primaryContainer : theme.colors.tertiaryContainer, alignItems: 'center', justifyContent: 'center' }}><Text variant="labelMedium">{r.number}</Text></Pressable>)}</View> : <Text style={themed.muted}>当前地图暂无回合记录，可能尚未开始或尚未采集。</Text>}
          </View>}
          <SegmentedButtons value={side} onValueChange={setSide} buttons={[{ value: 'all', label: '全部' }, { value: 'attack', label: '进攻' }, { value: 'defense', label: '防守' }]} />
          {rows.length ? [match.home, match.away].filter(Boolean).map(team => <View key={team!.id} style={themed.section}><Text variant="titleMedium">{team!.name}</Text><StatsTable players={rows.filter(p => p.teamId === team!.id)} /></View>) : <EmptyState title="暂无选手数据" message="当前比赛、地图或攻防范围暂无已采集的选手数据。" />}
          <Text variant="bodySmall" style={themed.muted}>样例统计仅用于演示表格和筛选，不代表真实选手表现；Rating / ACS 等指标不在客户端推算。</Text>
        </> : <>
          <View style={themed.section}><Text variant="titleMedium">历史交手</Text><Text variant="bodySmall" style={themed.muted}>最近 5 次 · 当前演示包含 {detail.preview.meetings.length} 次</Text>
            {detail.preview.meetings.length ? detail.preview.meetings.map(m => <View key={m.date} style={styles.between}><View style={{ flex: 1 }}><Text>{m.event}</Text><Text variant="labelSmall" style={themed.muted}>{m.date}</Text></View><Text variant="titleLarge">{m.homeScore} : {m.awayScore}</Text></View>) : <Text>暂无交手记录</Text>}</View>
          <View style={themed.section}><Text variant="titleMedium">近期状态 · 最近 5 场</Text>{[detail.preview.recentHome, detail.preview.recentAway].map((form, i) => <View key={i} style={{ gap: 8 }}><Text>{(i ? match.away : match.home)?.name ?? '待定队伍'}</Text><View style={styles.row}>{form.length ? form.map((r, j) => <Chip compact key={j} style={{ backgroundColor: r === 'W' ? theme.colors.primaryContainer : theme.colors.tertiaryContainer }}>{r === 'W' ? '胜' : '负'}</Chip>) : <Text>暂无样本</Text>}</View></View>)}</View>
          <View style={themed.section}><Text variant="titleMedium">选手与地图对比 · 样例</Text>
            {!comparison && <Text style={themed.muted}>当前范围暂无选手与地图对比数据。</Text>}
            {detail.preview.scopes.length > 0 && <PreviewRangeButtons value={previewScope} onChange={setPreviewScope} options={detail.preview.scopes} />}
            <Text variant="bodySmall" style={themed.muted}>演示口径 · {comparison?.sampleSize ?? '—'} 场样本 · 展示双方样例首发的对比值；上游字段与选人规则待核验。</Text>
            <View style={styles.between}><Text>{detail.stats.find(p => p.teamId === match.home?.id)?.name ?? '样例选手 A'}</Text><Text>{match.away ? detail.stats.find(p => p.teamId === match.away?.id)?.name ?? '样例选手 B' : '对手待定'}</Text></View>
            {comparison?.comparisons.map(c => <View key={c.label} style={{ gap: 6 }}><View style={styles.between}><Text variant="titleSmall">{c.home === null ? '—' : `${Number(c.home.toFixed(2))}${c.unit}`}</Text><Text variant="labelMedium" style={themed.muted}>{c.label}</Text><Text variant="titleSmall">{c.away === null ? '—' : `${Number(c.away.toFixed(2))}${c.unit}`}</Text></View><Divider /></View>)}
            <Text variant="bodySmall" style={themed.muted}>全部数值为合成演示，不由客户端推算统计公式；— 为未采集。</Text>
          </View>
          <View style={themed.section}><Text variant="titleMedium">常用特工 · {comparison?.label}</Text><Text variant="bodySmall" style={themed.muted}>{match.home?.shortName} / {match.away?.shortName ?? '待定'} · 选用次数样例</Text>{comparison?.agents.map(a => <View key={a.name} style={styles.between}><Text>{a.name}</Text><Text>{a.homePicks} / {match.away ? a.awayPicks : '—'}</Text></View>)}</View>
          <View style={themed.section}><Text variant="titleMedium">地图攻守 · {comparison?.label}</Text><Text variant="bodySmall" style={themed.muted}>胜率样例 · 攻 / 守 · 原始分母与正式口径待接入</Text>{comparison?.maps.map(m => <View key={m.name} style={{ gap: 8 }}><Text variant="titleSmall">{m.name}</Text><View style={styles.between}><Text>{match.home?.shortName}</Text><Text>{m.homeAttack === null ? '—' : m.homeAttack + '%'} / {m.homeDefense === null ? '—' : m.homeDefense + '%'}</Text></View><View style={styles.between}><Text>{match.away?.shortName ?? '待定'}</Text><Text>{m.awayAttack === null ? '—' : m.awayAttack + '%'} / {m.awayDefense === null ? '—' : m.awayDefense + '%'}</Text></View><Divider /></View>)}<Text variant="bodySmall" style={themed.muted}>{detail.preview.note}</Text></View>
        </>}
        <Text variant="labelSmall" style={themed.muted}>快照：{detail.source.snapshotId} · {dateInShanghai(detail.source.updatedAt)} {timeInShanghai(detail.source.updatedAt)} UTC+8{detail.source.mode === 'sample' ? '\n固定样例不轮询，不代表实时数据。' : ''}</Text>
      </>}
    </ScrollView>
    <Portal><Dialog visible={round !== null && !hidden} onDismiss={() => setRound(null)}><Dialog.Title>回合概览</Dialog.Title><Dialog.Content><Text style={{ lineHeight: 24 }}>{round}</Text></Dialog.Content><Dialog.Actions><Button onPress={() => setRound(null)}>关闭</Button></Dialog.Actions></Dialog></Portal>
  </SafeAreaView>;
}
