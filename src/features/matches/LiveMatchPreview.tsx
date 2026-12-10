import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, Chip, Divider, Text } from 'react-native-paper';
import { router } from 'expo-router';
import { EmptyState, QueryState, styles, useScreenStyles } from '../../components/common';
import { dateInShanghai } from '../../data/domain';
import { previewMetrics, previewRange, recentResult, type PreviewMatch, type PreviewQuery } from '../../data/match-preview';
import { usePreview } from '../../data/match-preview-repository';
import { PreviewRangeButtons } from './PreviewRangeButtons';

const ranges = [{ id: 'season', label: '本赛季' }, { id: 'recent_5', label: '近5场' }, { id: 'recent_10', label: '近10场' }];
const show = (n: number | null, decimals = 2) => n == null ? '—' : String(Number(n.toFixed(decimals)));
function Section({ title, children }: { title: string; children: ReactNode }) {
  const themed = useScreenStyles();
  return <View style={themed.section}><Text variant="titleMedium">{title}</Text>{children}</View>;
}
function History({ rows, teamIds }: { rows: PreviewMatch[]; teamIds?: string[] }) {
  if (!rows.length) return <Text>上游未提供比赛记录。</Text>;
  return rows.map(row => <View key={row.id} style={{ gap: 4 }}>
    <View style={styles.between}>
      <View style={{ flex: 1 }}><Text>{row.home} vs {row.away}</Text><Text variant="bodySmall">{dateInShanghai(row.date)} · {row.event}</Text></View>
      <Text>{show(row.homeScore)} : {show(row.awayScore)}</Text>
      {teamIds && <Chip compact>{recentResult(row, teamIds) ?? '胜负未提供'}</Chip>}
    </View>
    {row.viewable && <Button compact onPress={() => router.push(`/matches/${row.id}`)}>查看比赛</Button>}
    <Divider />
  </View>);
}

export function LiveMatchPreview({ id, hidden, home, away, teamIds }: {
  id: string; hidden: boolean; home: string; away: string; teamIds: [string[], string[]];
}) {
  if (hidden) return <EmptyState title="前瞻数据已隐藏" message="交手、近期胜负及对比数据受全局防剧透保护。" />;
  return <PreviewBody id={id} home={home} away={away} teamIds={teamIds} />;
}

function PreviewBody({ id, home, away, teamIds }: { id: string; home: string; away: string; teamIds: [string[], string[]] }) {
  const [range, setRange] = useState<PreviewQuery['range']>('season');
  const [fightLimit, setFightLimit] = useState('5');
  const [recentLimit, setRecentLimit] = useState('5');
  const fight = usePreview(id, { section: 'fight', range: 'recent_10' });
  const recent = usePreview(id, { section: 'recent', range: 'recent_10' });
  const players = usePreview(id, { section: 'players', range });
  const maps = usePreview(id, { section: 'maps', range });
  const names = [home, away];
  const retry = (q: typeof fight, render: (data: NonNullable<typeof fight.data>) => ReactNode) =>
    q.isPending || q.isError || !q.data
      ? <QueryState loading={q.isPending} error={q.error} retry={() => void q.refetch()} />
      : render(q.data);
  const rate = ({wins,total}: {wins:number|null;total:number|null}) =>
    wins == null || total == null || total <= 0 || wins > total ? '—' : `${show(wins / total * 100, 1)}% (${wins}/${total})`;

  return <View style={{ gap: 16 }}>
    <Section title="历史交手">
      <PreviewRangeButtons value={fightLimit} onChange={setFightLimit} options={[{ id: '5', label: '近5次' }, { id: '10', label: '近10次' }]} />
      {retry(fight, d => d.section === 'fight' && <History rows={d.matches.slice(0, Number(fightLimit))} />)}
    </Section>
    <Section title="近期状态">
      <PreviewRangeButtons value={recentLimit} onChange={setRecentLimit} options={ranges.slice(1).map((o, i) => ({ ...o, id: i ? '10' : '5' }))} />
      {retry(recent, d => d.section === 'recent' && [d.home, d.away].map((rows, i) =>
        <View key={i} style={{ gap: 8 }}><Text variant="titleSmall">{names[i]}</Text><History rows={rows.slice(0, Number(recentLimit))} teamIds={teamIds[i]} /></View>))}
    </Section>
    <PreviewRangeButtons value={range} onChange={v => setRange(previewRange.parse(v))} options={ranges} />
    <Section title="选手八项与常用特工">
      {retry(players, d => d.section === 'players' && names.map((team, i) => {
        const rows = d.players.filter(p => p.main === (i === 0));
        return <View key={i} style={{ gap: 8 }}>
          <Text variant="titleSmall">{team}</Text>
          {!rows.length && <Text>上游未提供本队选手数据。</Text>}
          {!!rows.length && <ScrollView horizontal><View style={{ gap: 8 }}>
            <View style={styles.row}>{['选手', ...previewMetrics].map(label => <Text key={label} style={{ width: 75 }}>{label}</Text>)}</View>
            {rows.map(p => <View key={p.id} style={styles.row}>
              <Text accessibilityRole="link" onPress={() => router.push(`/entities/player/${p.id}`)} style={{ width: 75 }}>{p.name}</Text>
              {previewMetrics.map(key => <Text key={key} style={{ width: 75 }}>{show(p.metrics[key], key === 'ACS' || key === 'ADR' ? 1 : 2)}{key === 'HS%' && p.metrics[key] != null ? '%' : ''}</Text>)}
            </View>)}
          </View></ScrollView>}
          {rows.map(p => <Text key={p.id}>{p.name} · {p.heroes.length ? [...p.heroes].sort((a,b) => (b.picks ?? -1) - (a.picks ?? -1)).map(h => `${h.name} × ${show(h.picks)}`).join(' / ') : '上游未提供特工记录'}</Text>)}
        </View>;
      }))}
    </Section>
    <Section title="地图对比">
      {retry(maps, d => d.section === 'maps' && (d.maps.length ? d.maps.map(m => <View key={m.id} style={{ gap: 6 }}>
        <Text variant="titleSmall">{m.name}</Text>
        {[m.home, m.away].map((s, i) => <View key={i}>
          <Text>{names[i]} · 地图 {rate(s.map)} · 选 {show(s.pick)} / 禁 {show(s.ban)}</Text>
          <Text variant="bodySmall">攻 {rate(s.attack)} · 守 {rate(s.defense)} · 手枪局 {rate(s.pistol)}</Text>
        </View>)}
        <Divider />
      </View>) : <Text>上游未提供地图对比。</Text>))}
    </Section>
  </View>;
}
