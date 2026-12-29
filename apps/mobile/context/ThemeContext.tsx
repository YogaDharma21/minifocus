import React, { createContext, useContext } from 'react';
import { Colors } from '../constants/theme';

type ThemeMode = 'dark';

interface ThemeContextType {
  themeMode: ThemeMode;
  colors: typeof Colors.dark;
}

const ThemeContext = createContext<ThemeContextType>({
  themeMode: 'dark',
  colors: Colors.dark,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <ThemeContext.Provider value={{ themeMode: 'dark', colors: Colors.dark }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
