import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { formatDate, getTodayDate, isCalendarDate, shiftCalendarDate } from '../../utils/storage';
import '../../styles/date-picker.css';

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'] as const;

function parseDateParts(dateStr: string): [number, number, number] {
  const [year, month, day] = dateStr.split('-').map(Number);
  return [year, month - 1, day];
}

function buildCalendarDays(year: number, monthIndex: number) {
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const start = new Date(year, monthIndex, 1 - firstWeekday);
  return Array.from({ length: 42 }, (_, index) => {
    const current = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    return {
      date: formatDate(current),
      day: current.getDate(),
      inMonth: current.getMonth() === monthIndex,
    };
  });
}

export interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (date: string) => void;
  ariaLabel?: string;
  max?: string;
  required?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
  markedDates?: ReadonlySet<string>;
  onInputRef?: (node: HTMLInputElement | null) => void;
}

export default function DatePicker({
  id,
  value,
  onChange,
  ariaLabel,
  max,
  required,
  disabled,
  autoFocus,
  className,
  markedDates,
  onInputRef,
}: DatePickerProps) {
  const popoverId = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const localInput = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<{ base: string; text: string }>();
  const [open, setOpen] = useState(false);
  const today = getTodayDate();
  const initialDate = isCalendarDate(value) ? value : today;
  const [view, setView] = useState(() => {
    const [year, month] = parseDateParts(initialDate);
    return { year, month };
  });

  useEffect(() => {
    if (!open) return;
    const panel = popover.current;
    const dismiss = (event?: Event) => {
      if (event?.target instanceof Node && panel?.contains(event.target)) return;
      panel?.hidePopover();
    };
    window.addEventListener('resize', dismiss);
    window.addEventListener('scroll', dismiss, true);
    return () => {
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('scroll', dismiss, true);
    };
  }, [open]);

  const days = useMemo(() => buildCalendarDays(view.year, view.month), [view.year, view.month]);

  const setInputNode = (node: HTMLInputElement | null) => {
    localInput.current = node;
    onInputRef?.(node);
  };

  const focusDay = (dateStr: string) => {
    requestAnimationFrame(() => {
      const target = popover.current?.querySelector<HTMLButtonElement>(`button[data-date="${dateStr}"]:enabled`)
        ?? popover.current?.querySelector<HTMLButtonElement>('button[data-date]:enabled');
      target?.focus({ preventScroll: true });
    });
  };

  const positionPopover = () => {
    const panel = popover.current;
    const anchor = wrapper.current?.getBoundingClientRect();
    if (!panel || !anchor) return;
    const edge = 8;
    const preferredLeft = anchor.width > panel.offsetWidth + 24
      ? anchor.right - panel.offsetWidth
      : anchor.left;
    const left = Math.max(edge, Math.min(preferredLeft, window.innerWidth - panel.offsetWidth - edge));
    const top = anchor.bottom + panel.offsetHeight + edge <= window.innerHeight
      ? anchor.bottom + 4
      : Math.max(edge, anchor.top - panel.offsetHeight - 4);
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
  };

  const closePopover = (returnTo: 'trigger' | 'input' = 'trigger') => {
    popover.current?.hidePopover();
    const target = returnTo === 'input' ? localInput.current : trigger.current;
    target?.focus({ preventScroll: true });
  };

  const openPopover = () => {
    if (disabled) return;
    const panel = popover.current;
    if (!panel) return;
    if (panel.matches(':popover-open')) {
      closePopover('trigger');
      return;
    }
    const anchorDate = isCalendarDate(value) ? value : today;
    const [year, month] = parseDateParts(anchorDate);
    setView({ year, month });
    try {
      panel.showPopover({ source: trigger.current ?? undefined });
    } catch {
      panel.showPopover();
    }
    positionPopover();
    focusDay(anchorDate);
  };

  const shiftMonth = (deltaMonths: number) => {
    setView((current) => {
      const next = new Date(current.year, current.month + deltaMonths, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const chooseDate = (nextDate: string) => {
    if (max && nextDate > max) return;
    setDraft(undefined);
    onChange(nextDate);
    closePopover('input');
  };

  const handleGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closePopover('trigger');
      return;
    }
    const active = document.activeElement as HTMLElement | null;
    const currentDate = active?.dataset.date;
    if (!currentDate) return;
    let deltaDays = 0;
    if (event.key === 'ArrowLeft') deltaDays = -1;
    else if (event.key === 'ArrowRight') deltaDays = 1;
    else if (event.key === 'ArrowUp') deltaDays = -7;
    else if (event.key === 'ArrowDown') deltaDays = 7;
    else if (event.key === 'PageUp') {
      event.preventDefault();
      shiftMonth(event.shiftKey ? -12 : -1);
      return;
    } else if (event.key === 'PageDown') {
      event.preventDefault();
      shiftMonth(event.shiftKey ? 12 : 1);
      return;
    } else return;

    event.preventDefault();
    const nextDate = shiftCalendarDate(currentDate, deltaDays);
    if (max && nextDate > max) return;
    const [nextYear, nextMonth] = parseDateParts(nextDate);
    if (nextYear !== view.year || nextMonth !== view.month) setView({ year: nextYear, month: nextMonth });
    focusDay(nextDate);
  };

  const displayValue = draft && draft.base === value ? draft.text : value;
  const todayDisabled = Boolean(max && today > max);

  return <div ref={wrapper} className={className ? `date-picker ${className}` : 'date-picker'}>
    <input
      ref={setInputNode}
      id={id}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      autoFocus={autoFocus}
      required={required}
      disabled={disabled}
      placeholder="YYYY-MM-DD"
      aria-label={ariaLabel}
      className="workspace-input date-picker-input"
      value={displayValue}
      onChange={(event) => {
        const raw = event.target.value;
        setDraft({ base: value, text: raw });
        const normalized = raw.trim().replace(/\//g, '-');
        if (!normalized) {
          onChange('');
          return;
        }
        if (isCalendarDate(normalized) && (!max || normalized <= max)) {
          onChange(normalized);
        }
      }}
      onBlur={() => setDraft(undefined)}
      onKeyDown={(event) => {
        if (event.key === 'ArrowDown' && !open) {
          event.preventDefault();
          openPopover();
        }
      }}
    />
    <button
      ref={trigger}
      type="button"
      className="date-picker-trigger"
      aria-label="打开日历"
      title="打开日历"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={popoverId}
      disabled={disabled}
      onClick={(event) => {
        event.preventDefault();
        openPopover();
      }}
    >
      <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4.5" width="14" height="12.5" rx="1.8" />
        <path d="M3 8.5h14M6.5 2.5v3.5M13.5 2.5v3.5" />
      </svg>
    </button>
    <div
      id={popoverId}
      ref={popover}
      popover="auto"
      role="dialog"
      aria-label="选择日期"
      className="date-picker-popover"
      onToggle={(event) => setOpen(event.currentTarget.matches(':popover-open'))}
      onKeyDown={handleGridKeyDown}
    >
      <div className="date-picker-header">
        <div className="date-picker-nav-group">
          <button type="button" className="date-picker-nav-button" aria-label="上一年" title="上一年" onClick={() => shiftMonth(-12)}>«</button>
          <button type="button" className="date-picker-nav-button" aria-label="上个月" title="上个月" onClick={() => shiftMonth(-1)}>‹</button>
        </div>
        <span className="date-picker-month-label">{view.year} 年 {view.month + 1} 月</span>
        <div className="date-picker-nav-group">
          <button type="button" className="date-picker-nav-button" aria-label="下个月" title="下个月" onClick={() => shiftMonth(1)}>›</button>
          <button type="button" className="date-picker-nav-button" aria-label="下一年" title="下一年" onClick={() => shiftMonth(12)}>»</button>
        </div>
      </div>
      <div className="date-picker-weekdays" aria-hidden="true">
        {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
      </div>
      <div className="date-picker-grid" role="grid" aria-label={`${view.year} 年 ${view.month + 1} 月`}>
        {days.map((cell) => {
          const isSelected = cell.date === value;
          const isDisabled = Boolean(max && cell.date > max);
          const isMarked = markedDates?.has(cell.date);
          return <button
            key={cell.date}
            type="button"
            className="date-picker-day"
            data-date={cell.date}
            data-today={cell.date === today || undefined}
            data-outside-month={!cell.inMonth || undefined}
            aria-label={cell.date}
            aria-pressed={isSelected}
            disabled={isDisabled}
            onClick={() => chooseDate(cell.date)}
          >
            <span>{cell.day}</span>
            {isMarked && <span className="date-picker-dot" aria-hidden="true" />}
          </button>;
        })}
      </div>
      <div className="date-picker-footer">
        <span className="date-picker-footer-value">{isCalendarDate(value) ? value : '未选择'}</span>
        <button type="button" className="workspace-button date-picker-today" disabled={todayDisabled}
          onClick={() => chooseDate(today)}>今天</button>
      </div>
    </div>
  </div>;
}
