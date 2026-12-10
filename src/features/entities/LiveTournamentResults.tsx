import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Button, Divider, Text } from 'react-native-paper';
import { router } from 'expo-router';
import { QueryState, styles, useScreenStyles } from '../../components/common';
import { statsColumns } from '../../data/tournament-stage';
import { useTournamentStage } from '../../data/tournament-stage-repository';

type Metric = keyof typeof statsColumns;
const columns = Object.entries(statsColumns) as [Metric, string][];
const cell = { width: 72, paddingVertical: 6 };
const format = (value: number | null, key: Metric) =>
  value == null ? '—' : `${Number(value.toFixed(2))}${key === 'hs' || key === 'kast' ? '%' : ''}`;

export function LiveTournamentResults({ id, statsAvailable }: { id: string; statsAvailable?: boolean | null }) {
  const themed = useScreenStyles();
  const awards = useTournamentStage(id, 'awards');
  const [showStats, setShowStats] = useState(false);
  return <>
    <View style={themed.section}>
      <Text variant="titleMedium">赛事名次与奖金</Text>
      {awards.isPending || awards.isError ?
        <QueryState loading={awards.isPending} error={awards.error} retry={()=>void awards.refetch()} /> :
        !awards.data.rows.length ? <Text>上游未提供名次和奖金记录。</Text> :
        awards.data.rows.map(row => <View key={row.id} style={{gap: 5}}>
          <Text variant="titleSmall">{row.rank ?? '名次未提供'}</Text>
          {!row.participants.length && <Text>参赛方未提供</Text>}
          {row.participants.map(p => <Text key={p.id} accessibilityRole={p.kind ? 'link' : undefined}
            onPress={p.kind ? ()=>router.push(`/entities/team/${p.id}`) : undefined}>{p.name}</Text>)}
          <Text>奖金 {row.prize ?? '未提供'} · 赛事积分 {row.score ?? '未提供'}</Text>
          <Divider />
        </View>)}
    </View>
    <View style={themed.section}>
      <Text variant="titleMedium">赛事选手统计</Text>
      {statsAvailable === false ? <Text>原站未开放本赛事选手统计。</Text> :
        <Button onPress={()=>setShowStats(v=>!v)}>{showStats ? '收起统计' : '查看统计'}</Button>}
      {showStats && statsAvailable !== false && <TournamentStats id={id} />}
    </View>
  </>;
}
function TournamentStats({ id }: { id: string }) {
  const stats = useTournamentStage(id, 'stats');
  const [sort, setSort] = useState<{ metric: Metric; descending: boolean }>({ metric: 'acs', descending: true });
  if (stats.isPending || stats.isError) return <QueryState loading={stats.isPending} error={stats.error} retry={()=>void stats.refetch()} />;
  if (!stats.data.rows.length) return <Text>上游未提供赛事选手统计。</Text>;
  const rows = [...stats.data.rows].sort((a,b)=>{
    const left = a.metrics[sort.metric], right = b.metrics[sort.metric];
    if (left == null) return right == null ? 0 : 1;
    if (right == null) return -1;
    return sort.descending ? right-left : left-right;
  });
  return <ScrollView horizontal>
    <View>
      <View style={styles.row}>
        <Text style={{width: 155}}>选手 / 战队 / 特工</Text>
        {columns.map(([key,label])=><Pressable key={key} style={cell} accessibilityRole="button"
          onPress={()=>setSort(s=>({metric:key,descending:s.metric !== key || !s.descending}))}>
          <Text>{label}{sort.metric === key ? sort.descending ? ' ↓' : ' ↑' : ''}</Text>
        </Pressable>)}
      </View>
      {rows.map((r,i)=><View key={`${r.id}:${r.teamId}:${i}`} style={styles.row}>
        <View style={{width:155,paddingVertical:6}}>
          <Text accessibilityRole="link" onPress={()=>router.push(`/entities/player/${r.id}`)}>{r.name}</Text>
          <Text variant="labelSmall" numberOfLines={2}>{r.team ?? '队伍未提供'} · {r.heroes.join(' / ') || '特工未提供'}</Text>
        </View>
        {columns.map(([key])=><Text key={key} style={cell}>{format(r.metrics[key],key)}</Text>)}
      </View>)}
    </View>
  </ScrollView>;
}

export function TournamentBracket({ id, stage, group }: { id: string; stage: string; group: string }) {
  const q = useTournamentStage(id, 'bracket', {stage,group});
  if (q.isPending || q.isError) return <QueryState loading={q.isPending} error={q.error} retry={()=>void q.refetch()} />;
  if (!q.data.nodes.length) return <Text>上游未提供此分组的对阵图。</Text>;
  const nodes = new Map(q.data.nodes.map(n=>[n.id,n]));
  return <View style={{gap: 8}}>
    {q.data.nodes.map(n=><View key={n.id} style={{gap: 4}}>
      <Text accessibilityRole={n.matchId ? 'link' : undefined}
        onPress={n.matchId ? ()=>router.push(`/matches/${n.matchId}`) : undefined}>{n.label} · {n.id}</Text>
      {q.data.edges.filter(e=>e.from===n.id).map((e,i)=><Text key={i} variant="bodySmall">→ {nodes.get(e.to)?.label} · {e.to}</Text>)}
    </View>)}
  </View>;
}
