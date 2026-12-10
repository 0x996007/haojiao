import { createContext, useContext, useState, type PropsWithChildren } from 'react';

type ThemeMode = 'dark' | 'light';
const Preferences = createContext({
  hideScores: false,
  setHideScores: (_value: boolean) => {},
  themeMode: 'dark' as ThemeMode,
  toggleTheme: () => {},
});

export function PreferencesProvider({ children }: PropsWithChildren) {
  const [hideScores, setHideScores] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>('dark');

  return <Preferences.Provider value={{
    hideScores,
    setHideScores,
    themeMode,
    toggleTheme: () => setThemeMode(mode => mode === 'dark' ? 'light' : 'dark'),
  }}>{children}</Preferences.Provider>;
}

export const usePreferences = () => useContext(Preferences);
