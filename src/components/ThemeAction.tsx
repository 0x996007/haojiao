import { Appbar } from 'react-native-paper';
import { usePreferences } from '../state/preferences';

export function ThemeAction() {
  const { themeMode, toggleTheme } = usePreferences();
  const dark = themeMode === 'dark';

  return <Appbar.Action
    icon={dark ? 'white-balance-sunny' : 'weather-night'}
    accessibilityLabel={dark ? '切换浅色主题' : '切换深色主题'}
    onPress={toggleTheme}
  />;
}
