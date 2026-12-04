import { useEffect } from 'react';
import type { RefObject } from 'react';
import type { SearchLocation } from '../../store/workspaceStore';

export function useScrollToSearchMatch(container: RefObject<HTMLElement | null>, search: SearchLocation | null, content?: string) {
  useEffect(() => {
    if (!search) return;
    const frame = window.requestAnimationFrame(() => {
      const area = container.current;
      if (!area || area.closest('[hidden]')) return;
      const section = search.sectionId && area.querySelector(`[data-log-section="${CSS.escape(search.sectionId)}"]`);
      const target = section || area;
      const match = target.querySelector('[data-search-body] .search-match') ?? target.querySelector('.search-match');
      (match ?? target).scrollIntoView({ block: match ? 'center' : 'start', inline: 'nearest', behavior: 'instant' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [container, search, content]);
}
