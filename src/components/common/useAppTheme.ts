import { useEffect, useLayoutEffect, useState } from 'react';

export type AppThemeId = 'classic-light' | 'classic-dark' | 'terminal-light' | 'terminal-dark';
export type AppThemePreference = 'system' | AppThemeId;

export interface AppThemeOption {
  id: AppThemeId;
  label: string;
  colorScheme: 'light' | 'dark';
  skin?: string;
  swatches: readonly [bg: string, surface: string, accent: string];
}

// Keep theme IDs, storage keys and legacy migration in sync with index.html.
export const APP_THEMES: readonly AppThemeOption[] = [
  { id: 'classic-light', label: '经典日间', colorScheme: 'light', swatches: ['#f3f6fa', '#ffffff', '#2563eb'] },
  { id: 'classic-dark', label: '经典夜间', colorScheme: 'dark', swatches: ['#111827', '#1e293b', '#3b82f6'] },
  { id: 'terminal-light', label: '终端日间', colorScheme: 'light', skin: 'terminal', swatches: ['#e3e4e0', '#f7f7f4', '#0a74ad'] },
  { id: 'terminal-dark', label: '终端夜间', colorScheme: 'dark', skin: 'terminal', swatches: ['#0e0f11', '#17181b', '#33b6ee'] },
];

const THEME_BY_ID = new Map<string, AppThemeOption>(APP_THEMES.map((item) => [item.id, item]));
const APPEARANCE_KEY = 'learning-assistant:appearance';
const LEGACY_THEME_KEY = 'learning-assistant:theme';
const LEGACY_SKIN_KEY = 'learning-assistant:skin';
const systemScheme = window.matchMedia('(prefers-color-scheme: dark)');

function readSystemScheme(): 'light' | 'dark' {
  return systemScheme.matches ? 'dark' : 'light';
}

function readPreference(): AppThemePreference {
  try {
    const saved = localStorage.getItem(APPEARANCE_KEY);
    if (saved === 'system' || (saved && THEME_BY_ID.has(saved))) return saved as AppThemePreference;
    const legacyTheme = localStorage.getItem(LEGACY_THEME_KEY);
    const legacySkin = localStorage.getItem(LEGACY_SKIN_KEY);
    if (legacySkin === 'terminal') {
      const scheme = legacyTheme === 'light' || legacyTheme === 'dark' ? legacyTheme : readSystemScheme();
      return scheme === 'dark' ? 'terminal-dark' : 'terminal-light';
    }
    if (legacyTheme === 'light' || legacyTheme === 'dark') {
      return legacyTheme === 'dark' ? 'classic-dark' : 'classic-light';
    }
  } catch {
    return 'system';
  }
  return 'system';
}

function resolveTheme(preference: AppThemePreference, system: 'light' | 'dark'): AppThemeOption {
  const id: AppThemeId = preference === 'system'
    ? (system === 'dark' ? 'classic-dark' : 'classic-light')
    : preference;
  return THEME_BY_ID.get(id) ?? APP_THEMES[0];
}

/** 统一管理界面主题（含「跟随系统」），底层映射为 data-theme 与 data-skin。 */
export function useAppTheme() {
  const [preference, setPreference] = useState<AppThemePreference>(readPreference);
  const [system, setSystem] = useState<'light' | 'dark'>(readSystemScheme);
  const active = resolveTheme(preference, system);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = active.colorScheme;
    if (active.skin) root.dataset.skin = active.skin;
    else delete root.dataset.skin;
  }, [active]);

  useEffect(() => {
    const syncSystem = () => setSystem(readSystemScheme());
    const syncStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === APPEARANCE_KEY || event.key === LEGACY_THEME_KEY || event.key === LEGACY_SKIN_KEY) {
        setPreference(readPreference());
      }
    };
    systemScheme.addEventListener('change', syncSystem);
    window.addEventListener('storage', syncStorage);
    syncSystem();
    return () => {
      systemScheme.removeEventListener('change', syncSystem);
      window.removeEventListener('storage', syncStorage);
    };
  }, []);

  const selectTheme = (next: AppThemePreference) => {
    setPreference(next);
    try {
      localStorage.setItem(APPEARANCE_KEY, next);
      localStorage.removeItem(LEGACY_THEME_KEY);
      localStorage.removeItem(LEGACY_SKIN_KEY);
    } catch { /* The current page can still switch themes. */ }
  };

  return {
    preference,
    active,
    themes: APP_THEMES,
    selectTheme,
  };
}
