import DirectoryScreen from '../../src/features/entities/DirectoryScreen';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Appbar } from 'react-native-paper';
import { router, useLocalSearchParams } from 'expo-router';
import { EmptyState, MainMenu, menus, styles } from '../../src/components/common';
export default function SectionScreen() {
  const { section } = useLocalSearchParams<{ section: string }>();
  if (section === 'tournaments') return <DirectoryScreen key={section} kind="tournament" />;
  if (section === 'teams') return <DirectoryScreen key={section} kind="team" />;
  if (section === 'players') return <DirectoryScreen key={section} kind="player" />;
  const title = menus.find(([key]) => key === section)?.[1] ?? '未找到页面';
  return <SafeAreaView style={styles.page} edges={['top', 'bottom', 'left', 'right']}><Appbar.Header statusBarHeight={0}><Appbar.Content title={title} /></Appbar.Header>
    <View><MainMenu active={section} /></View><ScrollView contentContainerStyle={styles.content}><EmptyState title="页面不存在" message="当前仅保留赛程、赛事、战队和选手四个模块。" action="返回赛程" onAction={() => router.replace('/')} /></ScrollView></SafeAreaView>;
}
