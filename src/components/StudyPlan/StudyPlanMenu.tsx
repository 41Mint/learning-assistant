import { useEffect, useId, useRef, useState } from 'react';

export interface StudyPlanQuickToggle {
  label: string;
  checked: boolean;
  disabled?: boolean;
  hint?: string;
  onToggle: () => void;
}

function positionMenu(panel: HTMLDivElement, button: HTMLButtonElement) {
  if (!panel.matches(':popover-open')) return;
  const anchor = button.getBoundingClientRect();
  if (!anchor.width || anchor.bottom <= 0 || anchor.top >= window.innerHeight) {
    panel.hidePopover();
    return;
  }
  const edge = 8;
  const left = Math.max(edge, Math.min(anchor.right - panel.offsetWidth, window.innerWidth - panel.offsetWidth - edge));
  const top = anchor.bottom + panel.offsetHeight + edge <= window.innerHeight
    ? anchor.bottom + 4 : Math.max(edge, anchor.top - panel.offsetHeight - 4);
  panel.style.left = `${left}px`;
  panel.style.top = `${top}px`;
}

export default function StudyPlanMenu({ label, sourceHref, disabled, toggles = [], onEdit, onRemove }: {
  label: string;
  sourceHref?: string;
  disabled: boolean;
  toggles?: StudyPlanQuickToggle[];
  onEdit: (trigger: HTMLButtonElement) => void;
  onRemove: (trigger: HTMLButtonElement) => void;
}) {
  const menuId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const panel = menu.current;
    const button = trigger.current;
    if (!panel || !button) return;
    const follow = () => positionMenu(panel, button);
    window.addEventListener('resize', follow);
    window.addEventListener('scroll', follow, true);
    return () => {
      window.removeEventListener('resize', follow);
      window.removeEventListener('scroll', follow, true);
    };
  }, [open]);

  const close = () => {
    menu.current?.hidePopover();
    trigger.current?.focus({ preventScroll: true });
  };
  const toggle = (button: HTMLButtonElement) => {
    const panel = menu.current;
    if (!panel) return;
    if (panel.matches(':popover-open')) {
      close();
      return;
    }
    panel.showPopover({ source: button });
    positionMenu(panel, button);
    panel.querySelector<HTMLElement>('button:enabled, a')?.focus({ preventScroll: true });
  };
  return <>
    <button ref={trigger} type="button" className="workspace-icon-button study-plan-menu-trigger" aria-haspopup="menu"
      aria-label={`安排操作 · ${label}`} title="安排操作" aria-expanded={open} aria-controls={menuId}
      onClick={(event) => toggle(event.currentTarget)}>⋯</button>
    <div id={menuId} ref={menu} popover="auto" role="menu" aria-label="安排操作" className="workspace-context-menu study-plan-menu"
      onToggle={(event) => setOpen(event.currentTarget.matches(':popover-open'))}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          event.preventDefault();
          close();
        } else if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
          event.preventDefault();
          const choices = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:enabled, a'));
          const index = choices.findIndex((choice) => choice === document.activeElement);
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? choices.length - 1
            : (index + (event.key === 'ArrowUp' ? -1 : 1) + choices.length) % choices.length;
          choices[next]?.focus({ preventScroll: true });
        }
      }}>
      <button type="button" role="menuitem" disabled={disabled} onClick={() => { close(); if (trigger.current) onEdit(trigger.current); }}>编辑安排</button>
      {sourceHref && <a role="menuitem" href={sourceHref} onClick={close}>查看原条目</a>}
      {toggles.length > 0 && <>
        <hr className="study-plan-menu-divider" aria-hidden="true" />
        {toggles.map((action) => (
          <button key={action.label} type="button" role="menuitemcheckbox" className="study-plan-menu-check-item"
            aria-checked={action.checked} disabled={disabled || action.disabled} title={action.hint}
            onClick={() => { close(); action.onToggle(); }}>
            <span>{action.label}</span>
            {action.hint
              ? <small className="study-plan-menu-hint">{action.hint}</small>
              : action.checked && <span className="study-plan-menu-check" aria-hidden="true">✓</span>}
          </button>
        ))}
      </>}
      <hr className="study-plan-menu-divider" aria-hidden="true" />
      <button type="button" role="menuitem" data-danger disabled={disabled}
        onClick={() => { close(); if (trigger.current) onRemove(trigger.current); }}>移除安排</button>
    </div>
  </>;
}
