import { dataMode } from '../../../src/data/repository';
import { RecordedScreen } from '../../../src/features/recordings/RecordedScreen';
import { useLocalSearchParams, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { entityKindSchema } from '../../../src/data/entity-contracts';
import EntityScreen from '../../../src/features/entities/EntityScreen';
import { EmptyState, useScreenStyles } from '../../../src/components/common';
export default function EntityRoute() {
  const themed = useScreenStyles();
  const { kind, id } = useLocalSearchParams<{ kind: string; id: string }>();
  const parsed = entityKindSchema.safeParse(kind);
  if (!parsed.success) return <SafeAreaView style={themed.page}><EmptyState title="未找到页面" message="该资料类型不存在。" action="返回赛程" onAction={() => router.replace('/')} /></SafeAreaView>;
  if (dataMode === 'bff') return <RecordedScreen key={`${kind}:${id}`} kind={parsed.data} id={id} live />;
  return <EntityScreen key={`${kind}:${id}`} kind={parsed.data} id={id} />;
}
