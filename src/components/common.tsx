import { ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Chip, Icon, Surface, Text, useTheme } from 'react-native-paper';
import { router } from 'expo-router';
import { dataErrorMessage } from '../data/errors';
import { dateInShanghai, timeInShanghai } from '../data/domain';
import type { Source } from '../data/contracts';

export const menus = [
  ['schedule', '赛程'], ['tournaments', '赛事'], ['teams', '战队'], ['players', '选手'],
] as const;
export function MainMenu({ active }: { active: string }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.menu}>
    {menus.map(([key, label]) => <Chip key={key} selected={active === key} showSelectedCheck={false}
      onPress={() => key === active ? undefined : key === 'schedule' ? router.replace('/') : router.replace(`/sections/${key}`)}>{label}</Chip>)}
  </ScrollView>;
}
export function SourceNotice({ source }: { source?: Source }) {
  const t = useTheme();
  return <View style={[styles.notice, { backgroundColor: t.colors.secondaryContainer }]}>
    <Icon source={source?.mode === 'live' ? 'cloud-check-outline' : 'flask-outline'} size={18} color={t.colors.onSecondaryContainer} />
    <Text variant="labelMedium" style={{ flex: 1 }}>{source ? `${source.mode === 'sample' ? '合成演示 · 非实时数据' : '真实数据'} · ${source.label}` : '数据来源待加载'}{source ? source.mode === 'live' ? ` · ${dateInShanghai(source.updatedAt)} ${timeInShanghai(source.updatedAt)} UTC+8` : ' · ' + source.snapshotId : ''}</Text>
  </View>;
}
export function EmptyState({ title, message, action, onAction }: { title: string; message: string; action?: string; onAction?: () => void }) {
  return <Surface elevation={0} style={styles.empty}>
    <Icon source="calendar-search" size={36} color="#526458" />
    <Text variant="titleMedium">{title}</Text><Text style={styles.muted}>{message}</Text>
    {action && <Button mode="outlined" onPress={onAction}>{action}</Button>}
  </Surface>;
}
export function QueryState({ loading, error, retry }: { loading: boolean; error: Error | null; retry: () => void }) {
  return loading ? <View style={styles.empty}><ActivityIndicator /><Text>正在读取数据…</Text></View> :
    <EmptyState title="暂时无法读取" message={dataErrorMessage(error)} action="重试" onAction={retry} />;
}
export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7F8F4' },
  content: { padding: 20, gap: 16, paddingBottom: 36, width: '100%', maxWidth: 900, alignSelf: 'center' },
  menu: { paddingHorizontal: 20, paddingVertical: 8, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  notice: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, gap: 8 },
  empty: { padding: 28, borderRadius: 20, gap: 12, alignItems: 'center' },
  muted: { color: '#536057', lineHeight: 22 },
  section: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, gap: 12 },
});
