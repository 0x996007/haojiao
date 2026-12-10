import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { recordedKindSchema } from '../../../src/data/recorded-contracts';
import { RecordedScreen } from '../../../src/features/recordings/RecordedScreen';
import { EmptyState, useScreenStyles } from '../../../src/components/common';
export default function LiveRoute() {
  const themed = useScreenStyles();
  const { kind, id } = useLocalSearchParams<{ kind: string; id: string }>();
  const parsed = recordedKindSchema.safeParse(kind);
  if (!parsed.success || typeof id !== 'string') return <SafeAreaView style={themed.page}><EmptyState title="详情不存在" message="请选择支持的资料类型。" action="返回接口入口" onAction={() => router.replace('/live')} /></SafeAreaView>;
  return <RecordedScreen key={`${kind}:${id}`} kind={parsed.data} id={id} live />;
}
