import { createContext, useContext, useState, type PropsWithChildren } from 'react';
const Preferences = createContext({ hideScores: false, setHideScores: (_value: boolean) => {} });
export function PreferencesProvider({ children }: PropsWithChildren) {
  const [hideScores, setHideScores] = useState(false);
  return <Preferences.Provider value={{ hideScores, setHideScores }}>{children}</Preferences.Provider>;
}
export const usePreferences = () => useContext(Preferences);
