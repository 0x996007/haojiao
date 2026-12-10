import { useTheme } from 'react-native-paper';
import { Tabs } from 'expo-router';

export const unstable_settings = { initialRouteName: 'index' };

export default function MainLayout() {
  const theme = useTheme();
  return (
    <Tabs
      backBehavior="fullHistory"
      tabBar={() => null}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: theme.colors.background } }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="sections/tournaments" />
      <Tabs.Screen name="sections/teams" />
      <Tabs.Screen name="sections/players" />
      <Tabs.Screen name="sections/[section]" options={{ href: null }} />
    </Tabs>
  );
}
