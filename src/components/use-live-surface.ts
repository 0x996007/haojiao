import { useSyncExternalStore } from 'react';
import { focusManager } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { AppState, Platform } from 'react-native';

const subscribe = (notify: () => void) => focusManager.subscribe(notify);
const foreground = () => focusManager.isFocused() &&
  (Platform.OS === 'web' || AppState.currentState == null || AppState.currentState === 'active');

export function useLiveSurface() {
  const focused = useIsFocused();
  const active = useSyncExternalStore(subscribe, foreground, () => true);
  return focused && active;
}

