import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { StudyLog, StudyLogSection } from '../../types';
import type { SearchLocation } from '../../store/workspaceStore';
import { getLogSections, latestLogSection, startsWithSectionTitle } from '../../utils/studyLogs';
import CollapsibleNote from '../common/CollapsibleNote';
import HighlightedText from '../common/HighlightedText';
import InlineReveal from '../common/InlineReveal';
import MarkdownContent from '../common/MarkdownContent';
import RelationLink from '../Relations/RelationLink';
import TrashLogDialog from './TrashLogDialog';
import '../../styles/log-sections.css';

interface MenuAnchor {
  trigger: HTMLElement;
  section?: StudyLogSection;
  x: number;
  y: number;
  alignEnd?: boolean;
}

function LogActionsPopover({ anchor, children, close }: { anchor: MenuAnchor; children: ReactNode; close: () => void }) {
  const menu = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = menu.current;
    if (!element) return;
    element.showPopover({ source: anchor.trigger });
    const rawLeft = anchor.alignEnd ? anchor.x - element.offsetWidth : anchor.x;
    element.style.left = Math.max(8, Math.min(rawLeft, window.innerWidth - element.offsetWidth - 8)) + 'px';
    element.style.top = Math.max(8, Math.min(anchor.y, window.innerHeight - element.offsetHeight - 8)) + 'px';
    element.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true });
    const dismiss = () => element.hidePopover();
    window.addEventListener('resize', dismiss);
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('hashchange', dismiss);
    return () => {
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('hashchange', dismiss);
    };
  }, [anchor]);

  const returnToTrigger = () => {
    menu.current?.hidePopover();
    anchor.trigger.focus({ preventScroll: true });
    close();
  };
  return <div ref={menu} popover="auto" role="group" aria-label={anchor.section ? '小节操作' : '当天日志操作'}
    className="workspace-context-menu log-actions-popover"
    onToggle={({ currentTarget }) => { if (!currentTarget.matches(':popover-open')) close(); }}
    onClick={(event) => { if (event.target instanceof Element && event.target.closest('button, a')) returnToTrigger(); }}
    onKeyDown={(event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        returnToTrigger();
      } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button, a'));
        const index = items.indexOf(document.activeElement as HTMLElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
          : (index + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
        items[next]?.focus({ preventScroll: true });
      }
    }}>{children}</div>;
}

interface LogSectionsProps {
  log: StudyLog;
  persisted?: boolean;
  importButton: ReactNode;
  meta?: ReactNode;
  onEdit: (section: StudyLogSection | null) => void;
  onMoved: () => void;
  search?: SearchLocation | null;
}

export default function LogSections({ log, persisted = true, importButton, meta, onEdit, onMoved, search }: LogSectionsProps) {
  const sections = useMemo(() => getLogSections(log), [log]);
  const first = sections[0];
  const showSingleTitle = useMemo(() => log.sections?.length === 1
    && first.title !== log.date + ' · 第 1 节' && !startsWithSectionTitle(first), [first, log.date, log.sections]);
  const preferred = sections.find(({ id }) => id === search?.sectionId) ?? latestLogSection(sections);
  const [view, setView] = useState<{ defaultSection?: StudyLogSection; search?: SearchLocation | null; ids: string[] }>();
  const sameView = view && view.defaultSection?.id === preferred?.id && view.defaultSection?.updatedAt === preferred?.updatedAt && view.search === search;
  const openIds = sameView ? view.ids : preferred ? [preferred.id] : [];
  const updateOpen = (ids: string[]) => setView({ defaultSection: preferred, search, ids });
  const toggle = (id: string) => updateOpen(openIds.includes(id) ? openIds.filter((value) => value !== id) : [...openIds, id]);
  const allOpen = sections.every(({ id }) => openIds.includes(id));
  const [menu, setMenu] = useState<MenuAnchor | null>(null);
  const [deleting, setDeleting] = useState(false);
  const more = useRef<HTMLButtonElement>(null);
  const prefix = useId();

  const actions = <>
    {sections.length === 1 && <button type="button" className="note-button secondary" data-edit-log-section={first.id}
      onClick={() => onEdit(first)}>编辑</button>}
    <button type="button" className="note-button" data-new-log-section onClick={() => onEdit(null)}>
      {first && <span aria-hidden="true">＋ </span>}{first ? '添加小节' : '写日志'}
    </button>
    {!first && importButton}
    {persisted && <button ref={more} type="button" className="workspace-icon-button" title="当天日志操作" aria-label="当天日志操作"
      aria-expanded={Boolean(menu && !menu.section)} onClick={({ currentTarget }) => {
        const box = currentTarget.getBoundingClientRect();
        setMenu(menu && !menu.section ? null : { trigger: currentTarget, x: box.right, y: box.bottom + 6, alignEnd: true });
      }}>⋯</button>}
  </>;

  return <div className="log-sections">
    {sections.length === 1 ? <div data-log-section={first.id}>
      <CollapsibleNote content={first.content} actions={<>{meta}{actions}</>} search={search}
        afterActions={showSingleTitle
          ? <h4 className="log-single-title"><HighlightedText text={first.title} words={search?.words} /></h4> : undefined} />
    </div> : <>
      <div className="history-note-actions log-section-actions">
        {meta}
        {sections.length > 1 && <button type="button" className="log-toggle-all"
          onClick={() => updateOpen(allOpen ? [] : sections.map(({ id }) => id))}>{allOpen ? '全部收起' : '全部展开'}</button>}
        {actions}
      </div>
      {sections.map((section) => {
        const expanded = openIds.includes(section.id);
        const bodyId = prefix + section.id;
        const searchOpen = expanded && search?.sectionId === section.id;
        return <section key={section.id} data-log-section={section.id} data-expanded={expanded || undefined}
          data-search-expanded={searchOpen || undefined} className="log-section">
          <div className="log-section-heading" onContextMenu={(event) => {
            if (event.shiftKey && event.button === 2) return;
            event.preventDefault();
            const trigger = event.currentTarget.querySelector('button')!;
            const box = trigger.getBoundingClientRect();
            setMenu({ section, trigger, x: event.clientX || box.left, y: event.clientY || box.bottom });
          }}>
            <h4><button type="button" className="log-section-toggle" aria-expanded={expanded} aria-controls={bodyId} onClick={() => toggle(section.id)}>
              <svg className="log-section-chevron" aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 3.5 10.5 8 6 12.5" />
              </svg>
              <span className="log-section-title"><HighlightedText text={section.title} words={search?.words} /></span>
            </button></h4>
            <button type="button" className="workspace-icon-button log-section-edit" data-edit-log-section={section.id}
              title="编辑本节" aria-label={'编辑本节 · ' + section.title} onClick={() => onEdit(section)}>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round">
                <path d="M4 20l4.5-1 12-12a2 2 0 0 0-3.5-3.5l-12 12L4 20Zm11-14 3.5 3.5" />
              </svg>
            </button>
          </div>
          <InlineReveal id={bodyId} open={expanded}>
            <div className="log-section-body-wrap">
              <div data-search-body className="markdown-preview history-content log-section-body">
                <MarkdownContent content={section.content} searchWords={search?.words} onExpandImage={() => {}} />
              </div>
            </div>
          </InlineReveal>
        </section>;
      })}
    </>}
    {menu && <LogActionsPopover anchor={menu} close={() => setMenu(null)}>
      {menu.section ? <>
        <button type="button" onClick={() => toggle(menu.section!.id)}>{openIds.includes(menu.section.id) ? '收起本节' : '展开本节'}</button>
        <button type="button" onClick={() => onEdit(menu.section!)}>编辑本节</button>
      </> : <>
        {first && importButton}
        <RelationLink kind="log" id={log.id} />
        <hr className="log-actions-divider" aria-hidden="true" />
        <button type="button" data-danger onClick={() => setDeleting(true)}>删除当天日志</button>
      </>}
    </LogActionsPopover>}
    {deleting && <TrashLogDialog log={log} onMoved={onMoved} onClose={() => { setDeleting(false); more.current?.focus(); }} />}
  </div>;
}
