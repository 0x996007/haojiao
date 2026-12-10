import { View } from 'react-native';
import { Avatar, Card, Chip, Text } from 'react-native-paper';
import { router } from 'expo-router';
import type { Match } from '../data/contracts';
import { scoreText, statusLabels, timeInShanghai } from '../data/domain';
import { usePreferences } from '../state/preferences';
import { styles } from './common';

export function MatchCard({ match }: { match: Match }) {
  const { hideScores } = usePreferences();
  return <Card mode="contained" style={{ backgroundColor: '#FFFFFF', marginBottom: 12 }} onPress={() => router.push(`/matches/${match.id}`)} accessibilityLabel={`${match.home?.name ?? '待定'} 对 ${match.away?.name ?? '待定'}，查看比赛`}>
    <Card.Content style={{ gap: 14 }}>
      <View style={styles.between}><Text variant="labelMedium" style={{ color: '#536057', flex: 1 }}>{match.tournament}</Text>
        <Chip compact textStyle={{ fontSize: 11 }} style={{ backgroundColor: match.status === 'live' ? '#D0EBD9' : '#F0F2ED' }}>{statusLabels[match.status]}</Chip></View>
      <View style={styles.between}>
        <View style={{ flex: 1, alignItems: 'center', gap: 6 }}><Avatar.Text size={38} label={match.home?.shortName.slice(0, 2) ?? '?'} style={{ backgroundColor: '#E6EDE5' }} /><Text numberOfLines={2} variant="titleSmall" style={{ textAlign: 'center' }}>{match.home?.name ?? '待定队伍'}</Text></View>
        <View style={{ alignItems: 'center', gap: 4 }}><Text variant="headlineSmall" style={{ fontWeight: '800' }}>{scoreText(match, hideScores)}</Text><Text variant="labelSmall" style={styles.muted}>{timeInShanghai(match.startsAt)} · {match.bestOf ? `BO${match.bestOf}` : '赛制待确认'}</Text></View>
        <View style={{ flex: 1, alignItems: 'center', gap: 6 }}><Avatar.Text size={38} label={match.away?.shortName.slice(0, 2) ?? '?'} style={{ backgroundColor: '#EEE7DA' }} /><Text numberOfLines={2} variant="titleSmall" style={{ textAlign: 'center' }}>{match.away?.name ?? '待定队伍'}</Text></View>
      </View>
      <Text variant="labelSmall" style={styles.muted}>{match.stage}   ·   {match.level ? `${match.level}级` : '等级未提供'}</Text>
    </Card.Content>
  </Card>;
}
