import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CHROME, SERIES } from './colors.js';

const ThemeContext = createContext(null);
const KEY = 'aq-theme';

function readPref() {
  try {
    return localStorage.getItem(KEY) || 'system';
  } catch {
    return 'system';
  }
}

function systemDark() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(readPref);
  const [prefersDark, setPrefersDark] = useState(systemDark);

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event) => setPrefersDark(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const theme = preference === 'system' ? (prefersDark ? 'dark' : 'light') : preference;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const choose = useCallback((next) => {
    setPreference(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* storage can be blocked; the theme still applies for this session */
    }
  }, []);

  const value = useMemo(
    () => ({ theme, preference, setPreference: choose, chrome: CHROME[theme], series: SERIES[theme] }),
    [theme, preference, choose],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
