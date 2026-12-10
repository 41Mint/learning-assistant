import { Fragment, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { matchesWords, searchWords } from '../../utils/resourceSearch';

interface SearchOption {
  id: string;
  label: string;
  menuLabel?: string;
  fields?: string[];
  group?: string;
  subgroup?: string;
}

export default function SearchableSelect({ label, placeholder, options, value, onChange, allowCustomValue = false,
  customValueHint = '可直接填写新分类。', disabled = false, maxLength, inline }: {
  label: string;
  placeholder: string;
  options: SearchOption[];
  value: string;
  onChange: (id: string) => void;
  allowCustomValue?: boolean;
  customValueHint?: string;
  disabled?: boolean;
  maxLength?: number;
  inline?: { initialQuery: string };
}) {
  const [query, setQuery] = useState<string | null>(inline?.initialQuery ?? null);
  const [open, setOpen] = useState(Boolean(inline));
  const [highlight, setHighlight] = useState<string>();
  if (disabled && open) setOpen(false);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const words = searchWords(query ?? '');
  const matches = options.filter(({ label, fields = [], group = '', subgroup = '' }) =>
    matchesWords([label, ...fields, group, subgroup], words));
  const selected = options.find((option) => option.id === value);
  const displayedValue = selected?.label ?? (allowCustomValue ? value : '');
  const choices: SearchOption[] = displayedValue && !words.length && !options.some(({ id }) => id === '')
    ? [{ id: '', label: '清除选择' }, ...matches] : matches;
  const activeIndex = choices.findIndex((option) => option.id === highlight);
  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
  };
  const show = () => {
    setQuery(null);
    setHighlight(selected?.id);
    setOpen(true);
  };

  useLayoutEffect(() => {
    const menu = list.current;
    const field = input.current;
    if (inline || !menu || !field || !open) return;
    const position = () => {
      const rect = field.getBoundingClientRect();
      if (!rect.width || !rect.height) return setOpen(false);
      const below = window.innerHeight - rect.bottom - 8;
      const above = rect.top - 8;
      const flip = below < 160 && above > below;
      menu.style.width = `${rect.width}px`;
      menu.style.left = `${rect.left}px`;
      menu.style.maxHeight = `${Math.min(260, Math.max(60, (flip ? above : below) - 4))}px`;
      menu.style.top = flip ? 'auto' : `${rect.bottom + 4}px`;
      menu.style.bottom = flip ? `${window.innerHeight - rect.top + 4}px` : 'auto';
    };
    menu.showPopover();
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      menu.hidePopover();
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [open, inline]);

  useLayoutEffect(() => {
    if (open && activeIndex >= 0) {
      list.current?.querySelector('[data-highlighted]')?.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, open]);

  const groups: { key: string; group?: string; subgroup?: string; rows: ReactNode[] }[] = [];
  // Render consecutive options together so the visual and keyboard order agree.
  choices.forEach((option, index) => {
    const { group, subgroup } = option;
    const row = <div role="option" key={option.id} id={`${id}-option-${index}`}
      aria-selected={option.id === value} data-highlighted={option.id === highlight || undefined}
      onMouseDown={(event) => event.preventDefault()} onClick={() => choose(option.id)}>{option.menuLabel ?? option.label}</div>;
    const previous = groups.at(-1);
    if (previous && previous.group === group && previous.subgroup === subgroup) previous.rows.push(row);
    else groups.push({ key: option.id, group, subgroup, rows: [row] });
  });

  return <div className="searchable-select" data-inline={inline ? '' : undefined}>
    <label htmlFor={id}>{label}</label>
    <div className="searchable-select-field">
      <input ref={input} id={id} className="workspace-input" type="text" role="combobox" autoComplete="off"
        disabled={disabled} maxLength={maxLength}
        aria-expanded={open} aria-controls={`${id}-options`} aria-autocomplete="list"
        aria-activedescendant={open && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
        value={open ? query ?? (allowCustomValue ? displayedValue : '') : displayedValue} placeholder={placeholder}
        onFocus={() => { if (!inline || !open) show(); }} onClick={() => { if (!open) show(); }} onBlur={() => { if (!inline) setOpen(false); }}
        onChange={(event) => {
          setOpen(true);
          setHighlight(undefined);
          setQuery(event.target.value);
          if (allowCustomValue) onChange(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.keyCode === 229) return;
          if (event.key === 'Escape' && open && !inline) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
          } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open) {
              show();
              setHighlight(event.key === 'ArrowDown' ? options[0]?.id : options.at(-1)?.id);
            } else {
              const index = event.key === 'ArrowDown' ? Math.min(choices.length - 1, activeIndex + 1)
                : activeIndex < 0 ? choices.length - 1 : Math.max(0, activeIndex - 1);
              setHighlight(choices[index]?.id);
            }
          } else if (event.key === 'Enter' && open) {
            event.preventDefault();
            const match = choices[activeIndex] ?? (!allowCustomValue && matches.length === 1 ? matches[0] : undefined);
            if (match) choose(match.id);
            else if (allowCustomValue) setOpen(false);
          }
        }} />
      {!inline && <span aria-hidden="true" className="searchable-select-chevron">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 6.25 8 10.25 12 6.25" />
        </svg>
      </span>}
    </div>
    <div ref={list} popover={inline ? undefined : 'manual'} hidden={Boolean(inline) && !open}
      className="searchable-select-options" id={`${id}-options`} role="listbox" aria-label={label}>
      {groups.map(({ key, group, subgroup, rows }, index) => <Fragment key={key}>
        {group && group !== groups[index - 1]?.group && <div className="searchable-select-group-label" aria-hidden="true">{group}</div>}
        {group ? <div role="group" aria-label={subgroup ? `${group} · ${subgroup}` : group}>
          {subgroup && <div className="searchable-select-subgroup-label" aria-hidden="true">{subgroup}</div>}
          {rows}
        </div> : rows}
      </Fragment>)}
      {matches.length === 0 && <div role="status" className="knowledge-muted">{allowCustomValue
        ? customValueHint : words.length ? '没有匹配的资料。' : '暂无可选资料。'}</div>}
    </div>
  </div>;
}
