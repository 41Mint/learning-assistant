import { useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import type { GrowthView } from '../../store/workspaceStore';
import { studyPlanHref } from '../../store/workspaceStore';
import ResourceSearch from '../Search/ResourceSearch';
import { useAppTheme } from './useAppTheme';
import type { AppColorMode } from './useAppTheme';

const items = [
  { id: 'today', label: '今日学习', icon: 'M3 10 12 3l9 7v10h-6v-6H9v6H3Z' },
  { id: 'path', label: '成长记录', icon: 'm2 9 10-5 10 5-10 5-10-5Zm4 2v5c3 3 9 3 12 0v-5m4-2v6' },
  { id: 'history', label: '历史回顾', icon: 'M4 11a8 8 0 1 1 2 6m-3-9v4h4m5-5v5l3 2' },
  { id: 'knowledge', label: '知识词条', icon: 'M5 4h14v16H5a2 2 0 0 1 0-4h14M5 4a2 2 0 0 0-2 2v12m5-10h7m-7 4h5' },
  { id: 'network', label: '知识网络', icon: 'M8 7h8M7 9l4 7m6-7-4 7M8 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm12 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm-6 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z' },
  { id: 'data', label: '数据管理', icon: 'M4 6c0-4 16-4 16 0v12c0 4-16 4-16 0Zm0 0c0 4 16 4 16 0M4 12c0 4 16 4 16 0' },
] as const;

const THEME_ICON = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 3a6 6 0 0 1 0 12V6Z';
const SUN_ICON = 'M12 4.5V2.5m0 19v-2M4.5 12h-2m19 0h-2M6.7 6.7 5.3 5.3m13.4 13.4-1.4-1.4m0-10.6 1.4-1.4M5.3 18.7l1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z';
const MOON_ICON = 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z';
const COLOR_MODES: readonly { id: AppColorMode; label: string }[] = [
  { id: 'system', label: '跟随系统' },
  { id: 'light', label: '日间' },
  { id: 'dark', label: '夜间' },
];

function NavIcon({ path }: { path: string }) {
  return <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.7"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>;
}

export default function WorkspaceNavigation({ activePage, activeLabel, growthView }: {
  activePage: string;
  activeLabel: string;
  growthView: GrowthView;
}) {
  const [drawer, setDrawer] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [themePanelOpen, setThemePanelOpen] = useState(false);
  const { colorMode, colorScheme, activeSkin, skins, selectSkin, selectColorMode, toggleColorScheme } = useAppTheme();
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  const drawerClose = useRef<HTMLButtonElement>(null);
  const themeTrigger = useRef<HTMLButtonElement>(null);
  const themePanel = useRef<HTMLElement>(null);
  const inGrowth = activePage === 'path' || activePage === 'code';
  const inStudyPlan = activePage === 'study-plan';
  const schemeLabel = colorScheme === 'dark' ? '夜间' : '日间';
  const currentThemeSummary = colorMode === 'system'
    ? `跟随系统 · ${activeSkin.label}${schemeLabel}`
    : `${activeSkin.label}${schemeLabel}`;

  useEffect(() => {
    if (!drawer) return;
    drawerClose.current?.focus({ preventScroll: true });
    const media = window.matchMedia('(min-width: 721px) and (any-hover: hover)');
    const resize = () => { if (media.matches) setDrawer(false); };
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, [drawer]);

  useEffect(() => {
    if (!themePanelOpen) return;
    const current = themePanel.current?.querySelector<HTMLElement>('[aria-checked="true"]')
      ?? themePanel.current?.querySelector<HTMLElement>('[role="radio"]');
    current?.focus({ preventScroll: true });
  }, [themePanelOpen]);

  const closeThemePanel = (returnFocus = false) => {
    setThemePanelOpen(false);
    if (returnFocus) themeTrigger.current?.focus({ preventScroll: true });
  };

  const toggleThemePanel = () => {
    if (themePanelOpen) {
      closeThemePanel(false);
    } else {
      setDismissed(true);
      setThemePanelOpen(true);
    }
  };

  const closeDrawer = () => {
    setThemePanelOpen(false);
    setDrawer(false);
    if (drawer) mobileTrigger.current?.focus({ preventScroll: true });
  };
  const follow = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (event.detail > 0) setDismissed(true);
    if (drawer) closeDrawer();
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  return <>
    <nav className="app-navigation" aria-label="主要功能" data-open={drawer || undefined}
      data-dismissed={dismissed || undefined}
      onMouseLeave={() => setDismissed(false)}
      onKeyDown={(event) => {
        if (!drawer || event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        closeDrawer();
      }}>
      <button ref={mobileTrigger} type="button" className="app-navigation-toggle" aria-label="页面菜单"
        aria-expanded={drawer} aria-controls="app-navigation-links app-navigation-theme" onClick={() => setDrawer(!drawer)}>
        <NavIcon path="M4 6h16M4 12h16M4 18h16" /><span>{activeLabel}</span>
      </button>
      <button className="app-navigation-backdrop" type="button" tabIndex={-1} aria-hidden={!drawer} aria-label="关闭页面菜单" onClick={closeDrawer} />
      <div className="app-navigation-links" id="app-navigation-links">
        <div className="app-navigation-heading">
          <button ref={drawerClose} type="button" className="app-drawer-close" aria-label="收起导航" onClick={closeDrawer}><NavIcon path="m6 6 12 12M18 6 6 18" /></button>
        </div>
        {items.map(({ id, label, icon }) => <div key={id} className="app-nav-group">
          <a href={`#${id}`} className="app-nav-item" aria-label={label}
            aria-current={activePage === id && (id !== 'path' || growthView !== 'topics') ? 'page' : undefined}
            data-active={(id === 'path' && inGrowth || id === 'today' && inStudyPlan) || undefined} onClick={follow}>
            <NavIcon path={icon} /><span className="app-nav-label">{label}</span>
          </a>
          {id === 'today' && <div className="app-growth-links" role="group" aria-label="今日学习子页">
            <a href={studyPlanHref()} aria-label="学习安排" aria-current={inStudyPlan ? 'page' : undefined} onClick={follow}>
              <NavIcon path="M4.5 6.5A1.5 1.5 0 0 1 6 5h12a1.5 1.5 0 0 1 1.5 1.5v12A1.5 1.5 0 0 1 18 20H6a1.5 1.5 0 0 1-1.5-1.5ZM4.5 9.5h15M8.5 3v3.5m7-3.5v3.5M9 14.8l2 2 4-4" /><span className="app-nav-label">学习安排</span>
            </a>
          </div>}
          {id === 'path' && <div className="app-growth-links" role="group" aria-label="成长记录子页">
            <a href="#path/topics" aria-label="参考路径与任务" aria-current={activePage === 'path' && growthView === 'topics' ? 'page' : undefined} onClick={follow}>
              <NavIcon path="M6 6h12M6 12h12M6 18h12M3 6h.01M3 12h.01M3 18h.01" /><span className="app-nav-label">参考路径与任务</span>
            </a>
            <a href="#code" aria-label="项目代码" aria-current={activePage === 'code' ? 'page' : undefined} onClick={follow}>
              <NavIcon path="m8 7-5 5 5 5m8-10 5 5-5 5m-3-13-2 16" /><span className="app-nav-label">项目代码</span>
            </a>
          </div>}
        </div>)}
      </div>
      <div className="app-navigation-search" onClick={closeDrawer}>
        <ResourceSearch triggerContent={<><NavIcon path="M16 16l4 4M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z" /><span className="app-nav-label">检索</span></>} />
      </div>
      <div className="app-navigation-theme" id="app-navigation-theme">
        <button ref={themeTrigger} className="app-nav-item" type="button" aria-label="切换主题"
          title={`界面主题（当前：${currentThemeSummary}）`} aria-expanded={themePanelOpen}
          aria-controls="app-theme-panel" onClick={toggleThemePanel}>
          <NavIcon path={THEME_ICON} /><span className="app-nav-label">主题</span>
        </button>
      </div>
    </nav>
    <aside ref={themePanel} id="app-theme-panel" className="app-theme-panel" aria-label="界面主题"
      data-open={themePanelOpen || undefined} hidden={!themePanelOpen}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          closeThemePanel(true);
        } else if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
          const modeGroup = event.currentTarget.querySelector<HTMLElement>('.app-theme-mode-bar');
          const options = Array.from(modeGroup?.querySelectorAll<HTMLElement>('[role="radio"]') ?? []);
          const index = options.indexOf(document.activeElement as HTMLElement);
          if (index < 0) return;
          event.preventDefault();
          const next = (index + (event.key === 'ArrowLeft' ? -1 : 1) + options.length) % options.length;
          options[next]?.focus({ preventScroll: true });
        } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
          const skinGroup = event.currentTarget.querySelector<HTMLElement>('.app-theme-panel-list');
          const options = Array.from(skinGroup?.querySelectorAll<HTMLElement>('[role="radio"]') ?? []);
          const index = options.indexOf(document.activeElement as HTMLElement);
          if (index < 0) return;
          event.preventDefault();
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
            : (index + (event.key === 'ArrowUp' ? -1 : 1) + options.length) % options.length;
          options[next]?.focus({ preventScroll: true });
        }
      }}>
      <div className="app-theme-panel-header">
        <div>
          <h2>界面主题</h2>
          <p className="app-theme-panel-hint">可保持打开，边切页面边对比</p>
        </div>
        <div className="app-theme-panel-actions">
          <button type="button" className="workspace-icon-button"
            aria-label={colorScheme === 'dark' ? '切换到日间模式' : '切换到夜间模式'}
            title={colorScheme === 'dark' ? '切换到日间模式' : '切换到夜间模式'}
            onClick={toggleColorScheme}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={colorScheme === 'dark' ? SUN_ICON : MOON_ICON} />
            </svg>
          </button>
          <button type="button" className="workspace-icon-button" aria-label="关闭主题面板" title="关闭主题面板"
            onClick={() => closeThemePanel(true)}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </div>
      </div>
      <div className="app-theme-mode-bar" role="radiogroup" aria-label="明暗模式">
        {COLOR_MODES.map((mode) => (
          <button key={mode.id} type="button" role="radio" className="app-theme-mode-button"
            aria-checked={colorMode === mode.id} onClick={() => selectColorMode(mode.id)}>
            {mode.label}
          </button>
        ))}
      </div>
      <div className="app-theme-panel-list" role="radiogroup" aria-label="选择界面风格">
        {skins.map((option) => {
          const swatches = option.swatches[colorScheme];
          return (
            <button key={option.id} type="button" role="radio" className="app-theme-card"
              aria-checked={activeSkin.id === option.id} onClick={() => selectSkin(option.id)}>
              <span className="app-theme-preview" aria-hidden="true" data-skin-preview={option.skin || undefined}
                style={{ background: swatches[0] }}>
                <span className="app-theme-preview-card" style={{ background: swatches[1] }}>
                  <span className="app-theme-preview-accent" style={{ background: swatches[2], ['--preview-accent' as string]: swatches[2] }} />
                  {option.skin === 'terminal' && <span className="app-theme-preview-signal" />}
                  {option.skin === 'gravity' && <span className="app-theme-preview-dots"><i /><i /><i /><i /></span>}
                  {option.skin === 'codex' && <span className="app-theme-preview-codex">&gt;_</span>}
                </span>
              </span>
              <span className="app-theme-card-row">
                <strong>{option.label}{schemeLabel}</strong>
                <span className="app-theme-check" aria-hidden="true">{activeSkin.id === option.id ? '✓' : ''}</span>
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  </>;
}
