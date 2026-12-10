import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState, useScreenStyles } from '../src/components/common';

export default function NotFound() {
  const themed = useScreenStyles();
  return <SafeAreaView style={themed.page}><EmptyState title="页面不存在" message="链接可能已失效，请返回赛程重新选择。" action="返回赛程" onAction={() => router.replace('/')} /></SafeAreaView>;
}
