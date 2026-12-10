import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider } from 'react-native-paper';
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { darkTheme, lightTheme } from '../src/theme';
import { PreferencesProvider, usePreferences } from '../src/state/preferences';

export const unstable_settings = { initialRouteName: '(main)' };

export default function RootLayout() {
  const [client] = useState(() => new QueryClient());
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (AppState.currentState != null) focusManager.setFocused(AppState.currentState === 'active');
    const sub = AppState.addEventListener('change', state => focusManager.setFocused(state === 'active'));
    return () => sub.remove();
  }, []);
  return <SafeAreaProvider><QueryClientProvider client={client}><PreferencesProvider>
    <ThemedNavigation />
  </PreferencesProvider></QueryClientProvider></SafeAreaProvider>;
}

function ThemedNavigation() {
  const { themeMode } = usePreferences();
  const dark = themeMode === 'dark';
  const theme = dark ? darkTheme : lightTheme;
  const base = dark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.onSurface,
      border: theme.colors.outlineVariant,
      notification: theme.colors.error,
    },
  };

  return <PaperProvider theme={theme}><ThemeProvider value={navigationTheme}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <Stack screenOptions={{ headerShown: false, gestureEnabled: true, contentStyle: { backgroundColor: theme.colors.background } }} />
  </ThemeProvider></PaperProvider>;
}
