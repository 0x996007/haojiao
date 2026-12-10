import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider } from 'react-native-paper';
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { theme } from '../src/theme';
import { PreferencesProvider } from '../src/state/preferences';

export const unstable_settings = { initialRouteName: '(main)' };

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: theme.colors.primary,
    background: theme.colors.background,
    card: theme.colors.surface,
    text: theme.colors.onSurface,
    border: theme.colors.outlineVariant,
    notification: theme.colors.error,
  },
};

export default function RootLayout() {
  const [client] = useState(() => new QueryClient());
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (AppState.currentState != null) focusManager.setFocused(AppState.currentState === 'active');
    const sub = AppState.addEventListener('change', state => focusManager.setFocused(state === 'active'));
    return () => sub.remove();
  }, []);
  return <SafeAreaProvider><QueryClientProvider client={client}><PaperProvider theme={theme}><PreferencesProvider><ThemeProvider value={navigationTheme}>
    <StatusBar style="light" />
    <Stack screenOptions={{ headerShown: false, gestureEnabled: true, contentStyle: { backgroundColor: theme.colors.background } }} />
  </ThemeProvider></PreferencesProvider></PaperProvider></QueryClientProvider></SafeAreaProvider>;
}
