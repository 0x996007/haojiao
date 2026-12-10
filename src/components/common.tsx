import { Pressable, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Icon, Surface, Text, useTheme } from 'react-native-paper';
import { router } from 'expo-router';
import { dataErrorMessage } from '../data/errors';
import { dateInShanghai, timeInShanghai } from '../data/domain';
import type { Source } from '../data/contracts';

const menus = [
  ['schedule', '赛程', '/'],
  ['tournaments', '赛事', '/sections/tournaments'],
  ['teams', '战队', '/sections/teams'],
  ['players', '选手', '/sections/players'],
] as const;

export function MainMenu({ active }: { active: string }) {
  const { colors } = useTheme();
  return <View accessibilityRole="tablist" accessibilityLabel="主菜单" style={styles.menu}>
    {menus.map(([key, label, href]) => {
      const selected = active === key;
      return <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected }} aria-selected={selected}
        onPress={() => { if (!selected) router.navigate(href); }}
        android_ripple={{ color: colors.surfaceVariant }}
        style={({ pressed }) => [styles.menuItem, {
          backgroundColor: selected ? colors.secondaryContainer : pressed ? colors.elevation.level2 : colors.surface,
        }]}>
        <Text variant="labelLarge" numberOfLines={1} style={{
          color: selected ? colors.onSecondaryContainer : colors.onSurfaceVariant,
        }}>{label}</Text>
        <View style={[styles.menuIndicator, { backgroundColor: selected ? colors.primary : 'transparent' }]} />
      </Pressable>;
    })}
  </View>;
}
export function SourceNotice({ source }: { source?: Source }) {
  const t = useTheme();
  return <View style={[styles.notice, { backgroundColor: t.colors.secondaryContainer }]}>
    <Icon source={source?.mode === 'live' ? 'cloud-check-outline' : 'flask-outline'} size={18} color={t.colors.onSecondaryContainer} />
    <Text variant="labelMedium" style={{ flex: 1 }}>{source ? `${source.mode === 'sample' ? '合成演示 · 非实时数据' : '真实数据'} · ${source.label}` : '数据来源待加载'}{source ? source.mode === 'live' ? ` · ${dateInShanghai(source.updatedAt)} ${timeInShanghai(source.updatedAt)} UTC+8` : ' · ' + source.snapshotId : ''}</Text>
  </View>;
}
export function EmptyState({ title, message, action, onAction }: { title: string; message: string; action?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return <Surface elevation={0} style={styles.empty}>
    <Icon source="calendar-search" size={36} color={colors.secondary} />
    <Text variant="titleMedium">{title}</Text><Text style={{ color: colors.onSurfaceVariant, lineHeight: 22 }}>{message}</Text>
    {action && <Button mode="outlined" onPress={onAction}>{action}</Button>}
  </Surface>;
}
export function QueryState({ loading, error, retry }: { loading: boolean; error: Error | null; retry: () => void }) {
  return loading ? <View style={styles.empty}><ActivityIndicator /><Text>正在读取数据…</Text></View> :
    <EmptyState title="暂时无法读取" message={dataErrorMessage(error)} action="重试" onAction={retry} />;
}
export const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 36, width: '100%', maxWidth: 900, alignSelf: 'center' },
  menu: { flexDirection: 'row', width: '100%', maxWidth: 900, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  menuItem: { flex: 1, minWidth: 0, minHeight: 48, paddingHorizontal: 4, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 14, overflow: 'hidden', gap: 4 },
  menuIndicator: { width: 16, height: 2, borderRadius: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  notice: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, gap: 8 },
  empty: { padding: 28, borderRadius: 20, gap: 12, alignItems: 'center' },
});

export function useScreenStyles() {
  const { colors } = useTheme();
  return {
    page: { flex: 1, backgroundColor: colors.background },
    muted: { color: colors.onSurfaceVariant, lineHeight: 22 },
    section: { backgroundColor: colors.surface, borderRadius: 20, padding: 16, gap: 12 },
  };
}
