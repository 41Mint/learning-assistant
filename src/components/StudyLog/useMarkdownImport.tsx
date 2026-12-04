import { useRef, useState } from 'react';
import MarkdownImport from './MarkdownImport';

export default function useMarkdownImport({ initialDate, onOpen, onImported }: {
  initialDate?: string;
  onOpen?: () => void;
  onImported: (date: string, imageCount: number) => void;
}) {
  const [importing, setImporting] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const close = () => {
    setImporting(false);
    window.requestAnimationFrame(() => {
      const area = document.getElementById(initialDate === undefined ? 'today' : 'history');
      const target = triggerRef.current ?? area?.querySelector<HTMLButtonElement>('button[aria-label="当天日志操作"]');
      target?.focus({ preventScroll: true });
    });
  };

  return {
    trigger: <button ref={triggerRef} type="button" className="workspace-button log-import-trigger" aria-haspopup="dialog" onClick={() => {
      onOpen?.();
      setImporting(true);
    }}>导入 Markdown</button>,
    dialog: importing && <MarkdownImport initialDate={initialDate} onClose={close} onImported={(date, imageCount) => {
      onImported(date, imageCount);
      close();
    }} />,
  };
}
