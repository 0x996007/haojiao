import { theme } from '../../theme';
import { dataMode } from '../../data/repository';
import LiveDirectoryScreen from './LiveDirectoryScreen';
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Appbar, Avatar, Button, Card, Chip, Dialog, IconButton, Portal, Searchbar, Text } from 'react-native-paper';
import { router } from 'expo-router';
import { directoryQuerySchema, type DirectoryQuery, type EntityKind, type EntitySummary } from '../../data/entity-contracts';
import { useDirectory } from '../../data/queries';
import { entityStatusLabels, roleLabels } from '../../data/entity-domain';
import { regionLabels } from '../../data/domain';
import { usePreferences } from '../../state/preferences';
import { EmptyState, MainMenu, QueryState, SourceNotice, styles } from '../../components/common';

const config = { tournament: { menu: 'tournaments', title: '赛事', caption: '从赛区到决赛，追踪每一段征程' }, team: { menu: 'teams', title: '战队', caption: '认识队伍，发现赛场上的新力量' }, player: { menu: 'players', title: '选手', caption: '数据背后的名字，与他们的职业旅程' } };
export default function DirectoryScreen({kind}:{kind:EntityKind}) {
 return dataMode === 'bff' ? <LiveDirectoryScreen key={kind} kind={kind}/> : <SampleDirectoryScreen key={kind} kind={kind}/>;
}
function SampleDirectoryScreen({ kind }: { kind: EntityKind }) {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(directoryQuerySchema.parse({}));
  const [draft, setDraft] = useState(filters);
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const q = useMemo(() => ({ ...filters, search, page }), [filters, search, page]);
  const result = useDirectory(kind, q);
  const { hideScores } = usePreferences();
  const title = config[kind];
  const choices = (field: keyof DirectoryQuery, options: [string, string][]) => <View style={{ gap: 8, flexDirection: 'row', flexWrap: 'wrap' }}>{options.map(([key, label]) => <Chip key={key} selected={draft[field] === key} onPress={() => setDraft({ ...draft, [field]: key })}>{label}</Chip>)}</View>;
  const renderItem = ({ item }: { item: EntitySummary }) => <Card mode="contained" style={{ backgroundColor: theme.colors.surface, marginBottom: 12 }} onPress={() => router.push(`/entities/${kind}/${item.id}`)}><Card.Content style={{ gap: 12 }}>
    <View style={styles.row}><Avatar.Text size={44} label={item.name.slice(0, 2)} /><View style={{ flex: 1 }}><Text variant="titleMedium">{item.name}</Text><Text variant="bodySmall" style={styles.muted}>{item.subtitle}</Text></View></View>
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}><Chip compact>{regionLabels[item.region]}</Chip><Chip compact>{entityStatusLabels[item.status]}</Chip>{item.level && <Chip compact>{item.level}级</Chip>}{item.role && <Chip compact>{roleLabels[item.role]}</Chip>}</View>
    {kind === 'tournament' && <Text variant="bodySmall" style={styles.muted}>{item.startDate} — {item.endDate}{item.champion ? `\n冠军：${hideScores ? '已隐藏' : item.champion.name}` : ''}</Text>}
    {item.country && <Text variant="bodySmall" style={styles.muted}>{item.country} · 点击查看档案</Text>}
  </Card.Content></Card>;
  return <SafeAreaView style={styles.page} edges={['top', 'bottom', 'left', 'right']}>
    <Appbar.Header statusBarHeight={0}><Appbar.Content title={title.title} /><Appbar.Action icon="refresh" onPress={() => void result.refetch()} accessibilityLabel="刷新目录" /></Appbar.Header>
    <View><MainMenu active={title.menu} /></View>
    <FlatList data={result.isError ? [] : result.data?.items ?? []} keyExtractor={item => item.id} renderItem={renderItem} contentContainerStyle={styles.content}
      refreshing={result.isRefetching} onRefresh={() => void result.refetch()}
      ListHeaderComponent={<View style={{ gap: 16, paddingBottom: 16 }}><SourceNotice source={result.data?.source} /><Text variant="headlineMedium" style={{ fontWeight: '800' }}>{title.title}资料库</Text><Text style={styles.muted}>{title.caption}</Text>
        <Searchbar maxLength={100} placeholder={kind === 'player' ? '搜索选手 ID / 姓名' : `搜索${title.title}名称 / 简称`} value={search} onChangeText={v => { setSearch(v); setPage(1); }} />
        <View style={styles.between}><Button mode="outlined" icon="filter-variant" onPress={() => { setDraft(filters); setOpen(true); }}>筛选</Button><Text variant="labelMedium">{result.isError ? '—' : result.data?.total ?? '—'} 项</Text><Button onPress={() => { setFilters(directoryQuerySchema.parse({})); setSearch(''); setPage(1); }}>清除</Button></View>
        <Text variant="bodySmall" style={styles.muted}>{regionLabels[filters.region]} · {entityStatusLabels[filters.status]}{kind === 'tournament' ? ` · ${filters.level === 'all' ? '全部等级' : filters.level + '级'} · ${filters.year === 'all' ? '全部年份' : filters.year}` : kind === 'player' ? ` · ${filters.country === 'all' ? '全部地区' : filters.country} · ${filters.role === 'all' ? '全部身份' : roleLabels[filters.role]}` : ''}</Text>
      </View>}
      ListEmptyComponent={result.isPending || result.isError ? <QueryState loading={result.isPending} error={result.error} retry={() => void result.refetch()} /> : <EmptyState title="没有匹配的资料" message="调整搜索或筛选条件后再试。" />}
      ListFooterComponent={result.data && !result.isError && result.data.total > 0 ? <View style={styles.between}><IconButton icon="chevron-left" disabled={page === 1} accessibilityLabel="上一页" onPress={() => setPage(p => p - 1)} /><Text>{page} / {Math.max(1, Math.ceil(result.data.total / q.pageSize))}</Text><IconButton icon="chevron-right" disabled={!result.data.hasMore} accessibilityLabel="下一页" onPress={() => setPage(p => p + 1)} /></View> : undefined} />
    <Portal><Dialog visible={open} onDismiss={() => setOpen(false)}><Dialog.Title>{title.title}筛选</Dialog.Title><Dialog.ScrollArea><ScrollView contentContainerStyle={{ gap: 14, paddingVertical: 12 }}>
      <Text variant="titleSmall">赛区</Text>{choices('region', Object.entries(regionLabels))}
      <Text variant="titleSmall">状态</Text>{choices('status', (kind === 'tournament' ? ['all', 'upcoming', 'live', 'completed'] : kind === 'team' ? ['all', 'active', 'dissolved'] : ['all', 'active', 'retired']).map(k => [k, entityStatusLabels[k]]))}
      {kind === 'tournament' && <><Text variant="titleSmall">等级</Text>{choices('level', ['all', 'S', 'A', 'B', 'C'].map(k => [k, k === 'all' ? '全部' : k]))}<Text variant="titleSmall">年份</Text>{choices('year', ['all', '2026', '2027'].map(k => [k, k === 'all' ? '全部' : k]))}</>}
      {kind === 'player' && <><Text variant="titleSmall">身份</Text>{choices('role', [['all', '全部'], ...Object.entries(roleLabels)])}<Text variant="titleSmall">地区</Text>{choices('country', ['all', '中国', '韩国', '日本'].map(k => [k, k === 'all' ? '全部' : k]))}</>}
    </ScrollView></Dialog.ScrollArea><Dialog.Actions><Button onPress={() => setDraft(directoryQuerySchema.parse({}))}>重置</Button><Button onPress={() => setOpen(false)}>取消</Button><Button onPress={() => { setFilters(draft); setPage(1); setOpen(false); }}>应用</Button></Dialog.Actions></Dialog></Portal>
  </SafeAreaView>;
}
