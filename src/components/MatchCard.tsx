import { useLiveSurface } from './use-live-surface';
import { useRecordedDetail } from '../data/recorded-repository';
import { MeasuredMatchRow } from './MatchViewport';
import { RemoteAvatar } from './RemoteAvatar';
import { View } from 'react-native';
import { Card, Chip, Text, useTheme } from 'react-native-paper';
import { router } from 'expo-router';
import type { Match } from '../data/contracts';
import { scoreText, statusLabels, timeInShanghai } from '../data/domain';
import { usePreferences } from '../state/preferences';
import { styles, useScreenStyles } from './common';

const detailStatuses = {1:'scheduled',2:'live',3:'completed',4:'postponed',5:'cancelled'} as const;

export function MatchCard({match, visible, live = false}: {match: Match;visible?: boolean;live?: boolean}) {
  if(!live || match.status!=='live') return <MatchCardBody match={match}/>;
  if(visible!==undefined) return <LiveCard match={match} visible={visible}/>;
  return <MeasuredMatchRow>{inViewport=><LiveCard match={match} visible={inViewport}/>}</MeasuredMatchRow>;
}
function LiveCard({match,visible}:{match:Match;visible:boolean}) {
  const active=useLiveSurface();
  const read=useRecordedDetail('match',match.id,true,visible,active);
  const detail=read.data;
  if(detail?.kind!=='match') return <MatchCardBody match={match} refreshFailed={read.isError}/>;
  const status=detailStatuses[detail.statusCode as keyof typeof detailStatuses]??'unknown';
  return <MatchCardBody match={{...match,status,homeScore:detail.homeScore,awayScore:detail.awayScore}} refreshFailed={read.isError}/>;
}
function MatchCardBody({ match, refreshFailed }: { match: Match; refreshFailed?: boolean }) {
  const theme = useTheme();
  const themed = useScreenStyles();
  const { hideScores } = usePreferences();
  return <Card mode="contained" style={{ backgroundColor: theme.colors.surface, marginBottom: 12 }} onPress={() => router.push(`/matches/${match.id}`)} accessibilityLabel={`${match.home?.name ?? '待定'} 对 ${match.away?.name ?? '待定'}，查看比赛`}>
    <Card.Content style={{ gap: 14 }}>
      <View style={styles.between}><Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant, flex: 1 }}>{match.tournament}</Text>
        <Chip compact textStyle={{ fontSize: 11 }} style={{ backgroundColor: match.status === 'live' ? theme.colors.primaryContainer : theme.colors.surfaceVariant }}>{statusLabels[match.status]}</Chip></View>
      <View style={styles.between}>
        <View style={{ flex: 1, alignItems: 'center', gap: 6 }}><RemoteAvatar size={38} url={match.home?.iconUrl} label={match.home?.shortName ?? '?'} /><Text numberOfLines={2} variant="titleSmall" style={{ textAlign: 'center' }}>{match.home?.name ?? '待定队伍'}</Text></View>
        <View style={{ alignItems: 'center', gap: 4 }}><Text variant="headlineSmall" style={{ fontWeight: '800' }}>{scoreText(match, hideScores)}</Text><Text variant="labelSmall" style={themed.muted}>{timeInShanghai(match.startsAt)} · {match.bestOf ? `BO${match.bestOf}` : '赛制待确认'}</Text></View>
        <View style={{ flex: 1, alignItems: 'center', gap: 6 }}><RemoteAvatar size={38} url={match.away?.iconUrl} label={match.away?.shortName ?? '?'} /><Text numberOfLines={2} variant="titleSmall" style={{ textAlign: 'center' }}>{match.away?.name ?? '待定队伍'}</Text></View>
      </View>
      <Text variant="labelSmall" style={themed.muted}>{refreshFailed ? '实时更新失败 · 显示上次数据\n' : ''}{match.stage}   ·   {match.level ? `${match.level}级` : '等级未提供'}</Text>
    </Card.Content>
  </Card>;
}
