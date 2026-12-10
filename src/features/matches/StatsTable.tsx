import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { router } from 'expo-router';
import type { Metric, PlayerStats } from '../../data/contracts';
import { sortStats } from '../../data/domain';
import { useScreenStyles } from '../../components/common';
const columns: { key: Metric; label: string; suffix?: string }[] = [
  { key: 'rating', label: 'Rating' }, { key: 'acs', label: 'ACS' }, { key: 'kills', label: 'K' },
  { key: 'deaths', label: 'D' }, { key: 'assists', label: 'A' }, { key: 'diff', label: '+/−' },
  { key: 'kast', label: 'KAST', suffix: '%' }, { key: 'adr', label: 'ADR' }, { key: 'hs', label: 'HS%', suffix: '%' },
  { key: 'fk', label: 'FK' }, { key: 'fd', label: 'FD' }, { key: 'clutch', label: 'Clutch' },
  { key: 'multiKills', label: '多杀' }, { key: 'ace', label: 'Ace' },
];
export function StatsTable({ players, live = false }: { players: Omit<PlayerStats, 'teamId' | 'mapId' | 'side'>[]; live?: boolean }) {
  const theme = useTheme();
  const themed = useScreenStyles();
  const [sort, setSort] = useState<Metric>('acs');
  const [descending, setDescending] = useState(true);
  const rows = sortStats(players, sort, descending);
  const cell = { width: 72, height: 52, justifyContent: 'center' as const, alignItems: 'center' as const, borderBottomWidth: 1, borderBottomColor: theme.colors.elevation.level1 };
  return <View style={{ gap: 8 }}><Text variant="bodySmall" style={themed.muted}>点击列名排序 · 指标区可横滑 · — 表示未采集</Text>
    <View style={{ flexDirection: 'row', overflow: 'hidden', borderRadius: 12, borderWidth: 1, borderColor: theme.colors.outlineVariant }}>
      <View style={{ width: 104, backgroundColor: theme.colors.elevation.level1 }}><View style={[cell, { width: 104 }]}><Text variant="labelMedium">选手 / 特工</Text></View>
        {rows.map(p => <Pressable key={p.playerId} accessibilityRole="link" onPress={() => router.push(`/entities/player/${p.playerId}`)} style={[cell, { width: 104, alignItems: 'flex-start', paddingLeft: 8 }]}><Text variant="labelMedium" numberOfLines={1}>{p.name}</Text><Text variant="labelSmall" style={themed.muted}>{p.agent}</Text></Pressable>)}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator style={{ flex: 1 }}><View>
        <View style={{ flexDirection: 'row', backgroundColor: theme.colors.surfaceVariant }}>{columns.map(c => <Pressable key={c.key} accessibilityRole="button" accessibilityLabel={`按${c.label}排序`} style={cell} onPress={() => { setSort(c.key); setDescending(c.key === sort ? !descending : true); }}><Text variant="labelMedium">{c.label}{sort === c.key ? descending ? ' ↓' : ' ↑' : ''}</Text></Pressable>)}</View>
        {rows.map(p => <View key={p.playerId} style={{ flexDirection: 'row' }}>{columns.map(c => <View key={c.key} style={cell}><Text variant="bodySmall">{p.metrics[c.key] === null ? '—' : `${live ? Number(p.metrics[c.key]!.toFixed(c.key === 'rating' ? 2 : 1)) : p.metrics[c.key]}${c.suffix ?? ''}`}</Text></View>)}</View>)}
      </View></ScrollView>
    </View></View>;
}
