import { useLocalSearchParams, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { entityKindSchema } from '../../../src/data/entity-contracts';
import EntityScreen from '../../../src/features/entities/EntityScreen';
import { EmptyState, styles } from '../../../src/components/common';
export default function EntityRoute() {
  const { kind, id } = useLocalSearchParams<{ kind: string; id: string }>();
  const parsed = entityKindSchema.safeParse(kind);
  if (!parsed.success) return <SafeAreaView style={styles.page}><EmptyState title="未找到页面" message="该资料类型不存在。" action="返回赛程" onAction={() => router.replace('/')} /></SafeAreaView>;
  return <EntityScreen key={`${kind}:${id}`} kind={parsed.data} id={id} />;
}
