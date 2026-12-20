'use client';
import * as React from 'react';
import { saveThemeAction } from '@/features/settings/actions';

export type ThemeChoice = 'dark' | 'light' | 'system';
export const THEME_STORAGE_KEY = 'dw-theme';

/** Runs before first paint (inlined in <head>) so there is never a flash of the wrong theme. */
export const themeInitScript = `(function(){try{var k='${THEME_STORAGE_KEY}';var t=localStorage.getItem(k);if(t!=='dark'&&t!=='light'&&t!=='system')t='system';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';r.dataset.theme=t;}catch(e){}})();`;

interface ThemeContextValue {
  theme: ThemeChoice;
  resolved: 'dark' | 'light';
  setTheme: (t: ThemeChoice) => void;
}
const ThemeContext = React.createContext<ThemeContextValue | null>(null);

function apply(theme: ThemeChoice): 'dark' | 'light' {
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';
  root.dataset.theme = theme;
  return dark ? 'dark' : 'light';
}

function readStored(): ThemeChoice | null {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    return v === 'dark' || v === 'light' || v === 'system' ? v : null;
  } catch {
    return null;
  }
}

/**
 * Theme preference: kept in localStorage for instant, flash-free loads and saved to the user's
 * profile (database) so it follows them to another device. `serverTheme` seeds a fresh device.
 */
export function ThemeProvider({ children, serverTheme }: { children: React.ReactNode; serverTheme?: ThemeChoice }) {
  const [theme, setThemeState] = React.useState<ThemeChoice>('system');
  const [resolved, setResolved] = React.useState<'dark' | 'light'>('light');

  React.useEffect(() => {
    const stored = readStored();
    const initial = stored ?? (serverTheme && serverTheme !== 'system' ? serverTheme : 'system');
    if (!stored && initial !== 'system') {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, initial);
      } catch {}
    }
    // Reading localStorage must happen after hydration (the server cannot know it), so a one-time
    // state sync inside the effect is intentional here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setThemeState(initial);
    setResolved(apply(initial));
  }, [serverTheme]);

  React.useEffect(() => {
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setResolved(apply('system'));
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);

  const setTheme = React.useCallback((t: ThemeChoice) => {
    setThemeState(t);
    setResolved(apply(t));
    try {
      localStorage.setItem(THEME_STORAGE_KEY, t);
    } catch {}
    void saveThemeAction({ theme: t });
  }, []);

  const value = React.useMemo(() => ({ theme, resolved, setTheme }), [theme, resolved, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
