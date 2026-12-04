import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { SearchLocation } from '../../store/workspaceStore';
import { textMatches } from '../../utils/searchMatches';
import MarkdownContent from './MarkdownContent';

const PREVIEW_HEIGHT = 320;

export default function CollapsibleNote({ content, actions, afterActions, search }: {
  content: string;
  actions?: ReactNode;
  afterActions?: ReactNode;
  search?: SearchLocation | null;
}) {
  const contentId = useId();
  const bodyRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<{ search: typeof search; expanded: boolean }>();
  const [isLong, setIsLong] = useState(false);
  const manualView = view?.search === search ? view : undefined;
  const searchExpanded = !manualView && Boolean(search && textMatches(content, search.words, true).length);
  const expanded = manualView?.expanded ?? searchExpanded;
  const expand = useCallback(() => setView({ search, expanded: true }), [search]);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    // 图片加载、字体或窗口尺寸变化后重新判断，短笔记不显示多余按钮。
    const observer = new ResizeObserver(() => {
      const height = body.getBoundingClientRect().height;
      if (!body.getClientRects().length) return;
      previewRef.current?.style.setProperty('--note-content-height', `${height}px`);
      setIsLong(height > PREVIEW_HEIGHT + 1);
    });
    observer.observe(body);
    return () => observer.disconnect();
  }, []);

  const collapse = () => {
    setView({ search, expanded: false });
    requestAnimationFrame(() => containerRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' }));
  };

  return (
    <div className="collapsible-note" ref={containerRef}>
      <div className="history-note-actions">
        {actions}
        {isLong && (
          <button type="button" className="note-button secondary" aria-expanded={expanded} aria-controls={contentId} onClick={expanded ? collapse : expand}>
            {expanded ? '收起正文' : '展开全文'}
          </button>
        )}
      </div>
      {afterActions}
      <div id={contentId} ref={previewRef} className="collapsible-note-window"
        data-expanded={expanded} data-can-collapse={isLong || undefined} data-search-expanded={searchExpanded || undefined}>
        <div className="markdown-preview history-content" ref={bodyRef} data-search-body>
          <MarkdownContent content={content} searchWords={search?.words} onExpandImage={expand} />
        </div>
        {isLong && <div className="collapsible-note-fade" aria-hidden="true" />}
      </div>
      {isLong && !expanded && <p className="note-preview-hint">当前显示正文预览，展开可查看完整图文。</p>}
      {isLong && expanded && (
        <button type="button" className="note-button secondary" onClick={collapse} aria-controls={contentId} aria-expanded={true}>收起并返回正文开头</button>
      )}
    </div>
  );
}
