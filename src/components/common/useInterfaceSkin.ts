import { useEffect, useLayoutEffect, useState } from 'react';

export type InterfaceSkin = 'classic' | 'terminal';

// Keep the key in sync with the first-paint script in index.html.
const SKIN_KEY = 'learning-assistant:skin';

function readSkin(): InterfaceSkin {
  try {
    return localStorage.getItem(SKIN_KEY) === 'terminal' ? 'terminal' : 'classic';
  } catch {
    return 'classic';
  }
}

/** 外观风格独立于明暗主题：经典风格不设置 data-skin，终端风格叠加在当前明暗主题上。 */
export function useInterfaceSkin() {
  const [skin, setSkin] = useState(readSkin);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (skin === 'terminal') root.dataset.skin = skin;
    else delete root.dataset.skin;
  }, [skin]);

  useEffect(() => {
    const syncSkin = (event: StorageEvent) => {
      if (event.key === SKIN_KEY || event.key === null) setSkin(readSkin());
    };
    window.addEventListener('storage', syncSkin);
    return () => window.removeEventListener('storage', syncSkin);
  }, []);

  const toggleSkin = () => {
    const next: InterfaceSkin = skin === 'terminal' ? 'classic' : 'terminal';
    setSkin(next);
    try { localStorage.setItem(SKIN_KEY, next); }
    catch { /* The current page can still switch skins. */ }
  };

  return { skin, toggleSkin };
}
