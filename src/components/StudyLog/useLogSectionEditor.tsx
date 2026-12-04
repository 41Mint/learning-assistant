import { useRef } from 'react';
import type { StudyLog, StudyLogSection } from '../../types';
import LogContentEditor, { type LogEditingProps, type LogSectionDraft } from './LogContentEditor';
import { generateId } from '../../utils/storage';

export function startSectionDraft(log: StudyLog, section?: StudyLogSection | null): LogSectionDraft {
  return { log, sectionId: section?.id ?? generateId(), original: section ?? undefined };
}

export default function useLogSectionEditor({ draft, setDraft }: LogEditingProps, kind: 'today' | 'history',
  onFinish: (log: StudyLog, result: 'saved' | 'deleted') => void) {
  const trigger = useRef<HTMLElement | null>(null);
  const edit = (log: StudyLog, section: StudyLogSection | null) => {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDraft(startSectionDraft(log, section));
  };
  const editor = draft && <LogContentEditor key={draft.sectionId} draft={draft} kind={kind} onClose={(result) => {
    if (result !== 'cancelled') onFinish(draft.log, result);
    setDraft(null);
    requestAnimationFrame(() => {
      const page = document.getElementById(kind);
      if (!page || page.hidden) return;
      const section = page.querySelector(`[data-log-section="${CSS.escape(draft.sectionId)}"]`);
      const target = result === 'cancelled' && trigger.current?.isConnected ? trigger.current
        : section?.querySelector<HTMLElement>('[data-edit-log-section]') ?? page.querySelector<HTMLElement>('[data-new-log-section]');
      target?.focus({ preventScroll: true });
    });
  }} />;
  return { edit, editor };
}
