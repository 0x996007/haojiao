import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { recordedKindSchema } from '../../../src/data/recorded-contracts';
import { RecordedScreen } from '../../../src/features/recordings/RecordedScreen';
import { EmptyState, useScreenStyles } from '../../../src/components/common';
export default function RecordedRoute() {
  const themed = useScreenStyles();
  const { kind, id } = useLocalSearchParams<{ kind: string; id: string }>();
  const parsed = recordedKindSchema.safeParse(kind);
  if (!parsed.success || typeof id !== 'string') return <SafeAreaView style={themed.page}><EmptyState title="录制详情不存在" message="请选择已录制的资料类型。" action="返回录制列表" onAction={() => router.replace('/recordings')} /></SafeAreaView>;
  return <RecordedScreen key={`${kind}:${id}`} kind={parsed.data} id={id} />;
}
