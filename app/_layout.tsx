import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider } from 'react-native-paper';
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { theme } from '../src/theme';
import { PreferencesProvider } from '../src/state/preferences';

export default function RootLayout() {
  const [client] = useState(() => new QueryClient());
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (AppState.currentState != null) focusManager.setFocused(AppState.currentState === 'active');
    const sub = AppState.addEventListener('change', state => focusManager.setFocused(state === 'active'));
    return () => sub.remove();
  }, []);
  return <SafeAreaProvider><QueryClientProvider client={client}><PaperProvider theme={theme}><PreferencesProvider>
    <StatusBar style="dark" />
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }} />
  </PreferencesProvider></PaperProvider></QueryClientProvider></SafeAreaProvider>;
}
