import { theme } from '../../theme';
import { RemoteAvatar } from '../../components/RemoteAvatar';
import { CalendarMonth } from './CalendarMonth';
import { useHotTournaments } from '../../data/live-repository';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Appbar, Button, Card, Chip, Dialog, IconButton, Portal, SegmentedButtons, Switch, Text, TextInput } from 'react-native-paper';
import { router } from 'expo-router';
import { dateSchema, type Match, type ScheduleQuery } from '../../data/contracts';
import { dateInShanghai, regionLabels, shiftDate, statusLabels } from '../../data/domain';
import { SAMPLE_DAY } from '../../data/fixtures';
import { useSchedule } from '../../data/queries';
import { dataMode } from '../../data/repository';
import { usePreferences } from '../../state/preferences';
import { EmptyState, MainMenu, QueryState, SourceNotice, styles } from '../../components/common';
import { MatchCard } from '../../components/MatchCard';

const viewabilityConfig={itemVisiblePercentThreshold:1};

export default function ScheduleScreen() {
  const [day, setDay] = useState(dataMode === 'sample' ? SAMPLE_DAY : dateInShanghai(new Date().toISOString()));
  const [scope, setScope] = useState('day');
  const [filters, setFilters] = useState<Pick<ScheduleQuery, 'region' | 'level' | 'status'>>({ region: 'all', level: 'all', status: 'all' });
  const [draft, setDraft] = useState(filters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [dateDraft, setDateDraft] = useState(day);
  const [calendarMonth,setCalendarMonth]=useState(day.slice(0,7));
  const [sort,setSort]=useState<'earliest'|'latest'>('latest');
  const hot=useHotTournaments(dataMode==='bff');
  const [dateError, setDateError] = useState(false);
  const [page, setPage] = useState(1);
  const { hideScores, setHideScores } = usePreferences();
  const query = useMemo(() => ({ ...filters, date: scope === 'day' ? day : undefined, ...(scope === 'all' ? {sort} : {}), page, pageSize: 12 }), [filters, scope, day, page,sort]);
  const result = useSchedule(query);
  const [visible,setVisible]=useState<Set<string>>(new Set());
  const onViewableItemsChanged=useCallback(({viewableItems}:{viewableItems:{item:Match;isViewable:boolean}[]})=>{
    setVisible(new Set(viewableItems.filter(token=>token.isViewable).map(token=>token.item.id)));
  },[]);
  const days = Array.from({ length: 7 }, (_, i) => shiftDate(day, i - 3));
  const activeFilters = Object.values(filters).filter(v => v !== 'all').length;
  const changeDay = (value: string) => { setDay(value); setPage(1); };
  const header = <View style={{ gap: 18, paddingBottom: 16 }}>
    <SourceNotice source={result.data?.source} />
    <View><Text variant="labelLarge" style={{ color: theme.colors.primary, letterSpacing: 2 }}>VALORANT / 赛事中心</Text>
      <Text variant="headlineLarge" style={{ fontWeight: '800', marginTop: 6 }}>每一场，都值得关注</Text>
      <Text style={[styles.muted, { marginTop: 6 }]}>赛程、对阵与数据，一站追踪。</Text></View>
    {!result.isError && result.data?.source.mode === 'sample' && <Card mode="contained" style={{ backgroundColor: theme.colors.primaryContainer }} onPress={() => router.push('/entities/tournament/demo-invitational')}>
      <Card.Content style={{ gap: 8 }}><Text variant="labelMedium">精选赛事 · 演示专题</Text><Text variant="titleLarge" style={{ fontWeight: '700' }}>冬季邀请赛</Text><Text>12.09 — 12.11   /   A 级   /   中国赛区</Text><Text variant="labelMedium">查看赛事概览  ↗</Text></Card.Content>
    </Card>}
    {dataMode==='bff' && <View style={{gap:8}}><Text variant="titleMedium">热门赛事</Text>
      {(hot.isPending||hot.isError)&&<QueryState loading={hot.isPending} error={hot.error} retry={()=>void hot.refetch()}/>}
      {!hot.isError&&hot.data?.items.length===0&&<Text>上游暂未提供热门赛事。</Text>}
      {!hot.isError&&<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>{hot.data?.items.map(item=><Card key={item.id} mode="contained" style={{width:240}} onPress={()=>router.push(`/entities/tournament/${item.id}`)}><Card.Content style={{gap:8}}><View style={styles.row}><RemoteAvatar size={32} url={item.iconUrl} label={item.name}/><Text variant="titleSmall" style={{flex:1}}>{item.name}</Text></View><Text variant="bodySmall">{item.startDate??'日期未提供'} — {item.endDate??'日期未提供'}</Text><Text>查看赛事 ↗</Text></Card.Content></Card>)}</ScrollView>}
    </View>}
    <SegmentedButtons value={scope} onValueChange={v => { setScope(v); setPage(1); }} buttons={[{ value: 'day', label: '每日赛程' }, { value: 'all', label: '完整赛程' }]} />
    {scope==='all'&&dataMode==='bff'&&<SegmentedButtons value={sort} onValueChange={v=>{setSort(v as 'earliest'|'latest');setPage(1);}} buttons={[{value:'latest',label:'时间从新到旧'},{value:'earliest',label:'时间从旧到新'}]}/>}
    <View style={styles.between}><Text variant="titleMedium">{scope === 'day' ? day.replaceAll('-', '.') : '全部日期'}</Text>
      <Button compact icon="calendar-month-outline" onPress={() => { setDateDraft(day); setCalendarMonth(day.slice(0,7)); setDateError(false); setDateOpen(true); }}>选择日期</Button></View>
    {scope === 'day' && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {days.map(d => <Chip key={d} selected={d === day} showSelectedCheck={false} onPress={() => changeDay(d)}>{d.slice(5).replace('-', '/')}</Chip>)}
    </ScrollView>}
    <View style={styles.between}><Button mode="outlined" icon="filter-variant" onPress={() => { setDraft(filters); setFilterOpen(true); }}>筛选{activeFilters ? ` · ${activeFilters}` : ''}</Button>
      <View style={styles.row}><Text variant="labelMedium">防剧透</Text><Switch value={hideScores} onValueChange={setHideScores} accessibilityLabel="防剧透" /></View></View>
    {activeFilters > 0 && <Text variant="bodySmall" style={styles.muted}>{regionLabels[filters.region]} · {filters.level === 'all' ? '全部等级' : filters.level + '级'} · {statusLabels[filters.status]}</Text>}
    <View style={styles.between}><Text variant="labelMedium">{result.data && !result.isError ? `${result.data.total} 场比赛` : '比赛列表'}</Text><Text variant="labelSmall" style={styles.muted}>北京时间 UTC+8</Text></View>
    {result.data?.source.mode === 'sample' && <Text variant="bodySmall" style={styles.muted}>固定样例日期：12月9–11日。进行中状态为演示，不实时更新。</Text>}
    {result.isError && <QueryState loading={false} error={result.error} retry={() => void result.refetch()} />}
  </View>;
  return <SafeAreaView style={styles.page} edges={['top', 'bottom', 'left', 'right']}>
    <Appbar.Header statusBarHeight={0} style={{ backgroundColor: theme.colors.background }}><Appbar.Content title="号角赛事" titleStyle={{ fontWeight: '800' }} /><Text variant="labelSmall">{dataMode === 'sample' ? '样例版' : 'BFF'}</Text><Appbar.Action icon="refresh" accessibilityLabel="刷新赛程" onPress={() => void result.refetch()} /></Appbar.Header>
    <View><MainMenu active="schedule" /></View>
    <FlatList viewabilityConfig={viewabilityConfig} onViewableItemsChanged={onViewableItemsChanged} data={result.isError ? [] : result.data?.items ?? []} keyExtractor={item => item.id}
      contentContainerStyle={styles.content} ListHeaderComponent={header}
      refreshing={result.isRefetching} onRefresh={() => void result.refetch()}
      renderItem={({ item, index }) => <View>{(index === 0 || dateInShanghai(result.data!.items[index - 1].startsAt) !== dateInShanghai(item.startsAt)) && scope === 'all' && <Text variant="titleSmall" style={{ marginBottom: 10 }}>{dateInShanghai(item.startsAt)}</Text>}<MatchCard match={item} live={result.data?.source.mode==='live'} visible={visible.has(item.id)&&!filterOpen&&!dateOpen} /></View>}
      ListEmptyComponent={result.isPending ? <QueryState loading error={null} retry={() => {}} /> : !result.isError ? <EmptyState title="当前范围没有比赛" message="试试其他日期，或清除筛选查看全部比赛。" action="查看全部比赛" onAction={() => { setScope('all'); setFilters({ region: 'all', level: 'all', status: 'all' }); setPage(1); }} /> : undefined}
      ListFooterComponent={result.data && !result.isError && result.data.total > 0 ? <View style={styles.between}><IconButton icon="chevron-left" accessibilityLabel="上一页" disabled={page <= 1} onPress={() => setPage(p => p - 1)} /><Text>第 {page} / {Math.max(1, Math.ceil(result.data.total / query.pageSize))} 页</Text><IconButton icon="chevron-right" accessibilityLabel="下一页" disabled={!result.data.hasMore} onPress={() => setPage(p => p + 1)} /></View> : undefined} />
    <Portal>
      <Dialog visible={filterOpen} onDismiss={() => setFilterOpen(false)}><Dialog.Title>筛选比赛</Dialog.Title><Dialog.ScrollArea><ScrollView contentContainerStyle={{ paddingVertical: 12, gap: 12 }}>
        <Text variant="titleSmall">赛区</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{Object.entries(regionLabels).map(([key, label]) => <Chip key={key} selected={draft.region === key} onPress={() => setDraft({ ...draft, region: key as ScheduleQuery['region'] })}>{label}</Chip>)}</View>
        <Text variant="titleSmall">赛事等级</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(['all', 'S', 'A', 'B', 'C'] as const).map(key => <Chip key={key} selected={draft.level === key} onPress={() => setDraft({ ...draft, level: key })}>{key === 'all' ? '全部' : key}</Chip>)}</View>
        <Text variant="titleSmall">比赛状态</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{Object.entries(statusLabels).filter(([key]) => key !== 'unknown').map(([key, label]) => <Chip key={key} selected={draft.status === key} onPress={() => setDraft({ ...draft, status: key as ScheduleQuery['status'] })}>{label}</Chip>)}</View>
      </ScrollView></Dialog.ScrollArea><Dialog.Actions><Button onPress={() => setDraft({ region: 'all', level: 'all', status: 'all' })}>重置</Button><Button onPress={() => setFilterOpen(false)}>取消</Button><Button onPress={() => { setFilters(draft); setPage(1); setFilterOpen(false); }}>应用</Button></Dialog.Actions></Dialog>
      <Dialog visible={dateOpen} onDismiss={() => setDateOpen(false)}><Dialog.Title>选择比赛日期</Dialog.Title><Dialog.ScrollArea><ScrollView contentContainerStyle={{paddingVertical:12,gap:8}}>
        {dateOpen&&dataMode==='bff'&&<CalendarMonth month={calendarMonth} onMonth={setCalendarMonth} selected={dateDraft} onSelect={d=>{setDateDraft(d);setDateError(false);}} filters={filters}/>}
        <TextInput mode="outlined" label="日期 YYYY-MM-DD" value={dateDraft} onChangeText={v=>{setDateDraft(v);if(dateSchema.safeParse(v).success)setCalendarMonth(v.slice(0,7));}} error={dateError} autoCapitalize="none" />
        {dateError && <Text style={{ color: theme.colors.error }}>请输入有效日期，例如 2026-12-10</Text>}
        <Button onPress={() => {const today=dateInShanghai(new Date().toISOString());setDateDraft(today);setCalendarMonth(today.slice(0,7));}}>回到今天</Button>{dataMode === 'sample' && <Button onPress={() => setDateDraft(SAMPLE_DAY)}>样例日期 · 12月10日</Button>}
      </ScrollView></Dialog.ScrollArea><Dialog.Actions><Button onPress={() => setDateOpen(false)}>取消</Button><Button onPress={() => { if (!dateSchema.safeParse(dateDraft).success) { setDateError(true); return; } changeDay(dateDraft); setScope('day'); setDateOpen(false); }}>完成</Button></Dialog.Actions></Dialog>
    </Portal>
  </SafeAreaView>;
}
