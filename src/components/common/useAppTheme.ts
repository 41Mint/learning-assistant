import { useEffect, useLayoutEffect, useState } from 'react';

export type AppSkinId = 'classic' | 'terminal' | 'gravity' | 'codex';
export type AppColorMode = 'system' | 'light' | 'dark';
export type AppThemeId =
  | 'classic-light'
  | 'classic-dark'
  | 'terminal-light'
  | 'terminal-dark'
  | 'gravity-light'
  | 'gravity-dark'
  | 'codex-light'
  | 'codex-dark';

export interface AppSkinOption {
  id: AppSkinId;
  label: string;
  skin?: string;
  swatches: {
    light: readonly [bg: string, surface: string, accent: string];
    dark: readonly [bg: string, surface: string, accent: string];
  };
}

export interface AppThemePreference {
  colorMode: AppColorMode;
  skin: AppSkinId;
}

// Keep skin IDs, storage keys and legacy migration in sync with index.html.
export const APP_SKINS: readonly AppSkinOption[] = [
  {
    id: 'classic',
    label: '经典',
    swatches: {
      light: ['#f3f6fa', '#ffffff', '#2563eb'],
      dark: ['#111827', '#1e293b', '#3b82f6'],
    },
  },
  {
    id: 'terminal',
    label: '终端',
    skin: 'terminal',
    swatches: {
      light: ['#e3e4e0', '#f7f7f4', '#0a74ad'],
      dark: ['#0e0f11', '#17181b', '#33b6ee'],
    },
  },
  {
    id: 'gravity',
    label: '引力',
    skin: 'gravity',
    swatches: {
      light: ['#f0f4f9', '#ffffff', '#0b57d0'],
      dark: ['#131314', '#1e1f20', '#a8c7fa'],
    },
  },
  {
    id: 'codex',
    label: '墨码',
    skin: 'codex',
    swatches: {
      light: ['#f7f7f8', '#ffffff', '#171717'],
      dark: ['#0d0d0d', '#161616', '#f2f2f2'],
    },
  },
];

const SKIN_BY_ID = new Map<string, AppSkinOption>(APP_SKINS.map((item) => [item.id, item]));
const APPEARANCE_KEY = 'learning-assistant:appearance';
const LEGACY_THEME_KEY = 'learning-assistant:theme';
const LEGACY_SKIN_KEY = 'learning-assistant:skin';
const systemScheme = window.matchMedia('(prefers-color-scheme: dark)');

function readSystemScheme(): 'light' | 'dark' {
  return systemScheme.matches ? 'dark' : 'light';
}

function parseAppearance(raw: string | null): AppThemePreference | undefined {
  if (!raw) return undefined;
  if (raw === 'system') return { colorMode: 'system', skin: 'classic' };
  if (raw.startsWith('system:')) {
    const skin = raw.slice('system:'.length);
    if (SKIN_BY_ID.has(skin)) return { colorMode: 'system', skin: skin as AppSkinId };
  }
  const match = /^([a-z-]+)-(light|dark)$/.exec(raw);
  if (match && SKIN_BY_ID.has(match[1])) {
    return { skin: match[1] as AppSkinId, colorMode: match[2] as 'light' | 'dark' };
  }
  return undefined;
}

function serializeAppearance({ colorMode, skin }: AppThemePreference): string {
  if (colorMode === 'system') return skin === 'classic' ? 'system' : `system:${skin}`;
  return `${skin}-${colorMode}`;
}

function readPreference(): AppThemePreference {
  try {
    const parsed = parseAppearance(localStorage.getItem(APPEARANCE_KEY));
    if (parsed) return parsed;
    const legacyTheme = localStorage.getItem(LEGACY_THEME_KEY);
    const legacySkin = localStorage.getItem(LEGACY_SKIN_KEY);
    const skin: AppSkinId = legacySkin && SKIN_BY_ID.has(legacySkin) ? (legacySkin as AppSkinId) : 'classic';
    if (legacyTheme === 'light' || legacyTheme === 'dark') {
      return { colorMode: legacyTheme, skin };
    }
    if (skin !== 'classic') return { colorMode: 'system', skin };
  } catch {
    return { colorMode: 'system', skin: 'classic' };
  }
  return { colorMode: 'system', skin: 'classic' };
}

/** 统一管理明暗模式与界面风格（支持跟随系统自动切换当前风格的日/夜版本）。 */
export function useAppTheme() {
  const [preference, setPreference] = useState<AppThemePreference>(readPreference);
  const [system, setSystem] = useState<'light' | 'dark'>(readSystemScheme);
  const colorScheme: 'light' | 'dark' = preference.colorMode === 'system' ? system : preference.colorMode;
  const activeSkin = SKIN_BY_ID.get(preference.skin) ?? APP_SKINS[0];

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = colorScheme;
    if (activeSkin.skin) root.dataset.skin = activeSkin.skin;
    else delete root.dataset.skin;
  }, [colorScheme, activeSkin]);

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

  const persist = (next: AppThemePreference) => {
    setPreference(next);
    try {
      localStorage.setItem(APPEARANCE_KEY, serializeAppearance(next));
      localStorage.removeItem(LEGACY_THEME_KEY);
      localStorage.removeItem(LEGACY_SKIN_KEY);
    } catch { /* The current page can still switch themes. */ }
  };

  const selectSkin = (skin: AppSkinId) => persist({ ...preference, skin });
  const selectColorMode = (colorMode: AppColorMode) => persist({ ...preference, colorMode });
  const toggleColorScheme = () => persist({ ...preference, colorMode: colorScheme === 'dark' ? 'light' : 'dark' });

  return {
    colorMode: preference.colorMode,
    colorScheme,
    activeSkin,
    skins: APP_SKINS,
    selectSkin,
    selectColorMode,
    toggleColorScheme,
  };
}
