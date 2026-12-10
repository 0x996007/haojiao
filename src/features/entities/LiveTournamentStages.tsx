import { TournamentBracket } from './LiveTournamentResults';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, Chip, Divider, Text } from 'react-native-paper';
import { MatchCard } from '../../components/MatchCard';
import { QueryState, styles, useScreenStyles } from '../../components/common';
import { dateInShanghai } from '../../data/domain';
import { useTournamentStage } from '../../data/tournament-stage-repository';

const date = (v: string | null) => v ? dateInShanghai(v) : '未提供';
const number = (v: number | null) => v ?? '—';

export function LiveTournamentStages({ id, hidden }: { id: string; hidden: boolean }) {
  const themed = useScreenStyles();
  const stages = useTournamentStage(id, 'stages');
  const [selected, setSelected] = useState<string>();
  const stage = stages.data?.stages.find(s => s.id === selected) ?? stages.data?.stages[0];

  return <View style={themed.section}>
    <Text variant="titleMedium">赛事阶段</Text>
    {stages.isPending || stages.isError ?
      <QueryState loading={stages.isPending} error={stages.error} retry={()=>void stages.refetch()} /> :
      !stage ? <Text>上游未提供阶段。</Text> : <>
        <ScrollView horizontal contentContainerStyle={{gap: 8}}>
          {stages.data.stages.map(s => <Chip key={s.id} selected={stage.id === s.id} onPress={()=>setSelected(s.id)}>{s.name}</Chip>)}
        </ScrollView>
        <Text>{date(stage.start)} — {date(stage.end)}</Text>
        <StageContent key={stage.id} id={id} stage={stage.id} groups={stage.groups} hidden={hidden} />
      </>}
  </View>;
}

function StageContent({ id, stage, groups, hidden }: {
  id: string; stage: string; groups: { id: string; name: string }[]; hidden: boolean;
}) {
  const [group, setGroup] = useState<string>();
  const [page, setPage] = useState(1);
  const standings = useTournamentStage(id, 'standings', {stage}, !hidden);
  const matches = useTournamentStage(id, 'matches', {stage, page: String(page), ...(group ? {group} : {})});
  const tables = standings.data?.tables.filter(t => !group || t.groupId === group);
  const selectGroup = (id?: string) => { setGroup(id); setPage(1); };

  return <>
    {!!groups.length && <ScrollView horizontal contentContainerStyle={{gap: 8}}>
      <Chip selected={!group} onPress={()=>selectGroup()}>全部分组</Chip>
      {groups.map(g => <Chip key={g.id} selected={g.id === group} onPress={()=>selectGroup(g.id)}>{g.name}</Chip>)}
    </ScrollView>}
    <Text variant="titleMedium">积分与晋级</Text>
    {hidden ? <Text>防剧透已隐藏积分与晋级。</Text> :
      standings.isPending || standings.isError ? <QueryState loading={standings.isPending} error={standings.error} retry={()=>void standings.refetch()} /> :
      !tables?.length ? <Text>上游未提供当前范围的积分表。</Text> :
      tables.map(t => <View key={t.id} style={{gap: 8}}>
        <Text variant="titleSmall">{groups.find(g => g.id === t.groupId)?.name ?? (t.groupId ? '分组名称未提供' : '阶段积分表')}</Text>
        {!t.rows.length && <Text>上游未提供排名记录。</Text>}
        {t.rows.map((r, i) => <View key={r.id} style={{gap: 4}}>
          <Text>{i + 1}. {r.name}{r.promotion ? ` · ${r.promotion}` : ''}</Text>
          <Text variant="bodySmall">胜 {number(r.win)} / 负 {number(r.loss)}{t.showDraw ? ` / 平 ${number(r.draw)}` : ''}{t.showPoints ? ` · 积分 ${number(r.points)}` : ''}</Text>
          <Text variant="bodySmall">地图胜负 {number(r.mapWins)} : {number(r.mapLosses)}{t.showMapDiff ? ` · 差值 ${r.mapWins == null || r.mapLosses == null ? '—' : r.mapWins - r.mapLosses}` : ''}</Text>
          {t.showRounds && <Text variant="bodySmall">回合胜负 {number(r.roundWins)} : {number(r.roundLosses)}</Text>}
          <Divider />
        </View>)}
      </View>)}
    <Text variant="titleMedium">对阵图</Text>
    {hidden ? <Text>防剧透已隐藏对阵图。</Text> :
      group || groups.length === 1 ? <TournamentBracket id={id} stage={stage} group={group ?? groups[0].id} /> :
      <Text>{groups.length ? '选择分组查看对阵图。' : '上游未提供可查看对阵图的分组。'}</Text>}
    <Text variant="titleMedium">轮次与对阵</Text>
    {matches.isPending || matches.isError ? <QueryState loading={matches.isPending} error={matches.error} retry={()=>void matches.refetch()} /> : <>
      {!matches.data.items.length && <Text>上游未提供当前范围的对阵。</Text>}
      {matches.data.items.map(match => <View key={match.id}>
        <Text variant="labelMedium">{dateInShanghai(match.startsAt)} · 北京时间</Text>
        <MatchCard match={match} live />
      </View>)}
      {(page > 1 || matches.data.hasMore) && <View style={styles.between}>
        <Button disabled={page === 1} onPress={()=>setPage(p=>p-1)}>上一页</Button>
        <Text>第 {page} 页</Text>
        <Button disabled={!matches.data.hasMore} onPress={()=>setPage(p=>p+1)}>下一页</Button>
      </View>}
    </>}
  </>;
}
