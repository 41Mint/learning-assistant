import { Fragment, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { matchesWords, searchWords } from '../../utils/resourceSearch';

interface SearchOption {
  id: string;
  label: string;
  menuLabel?: string;
  fields?: string[];
  group?: string;
  groupKind?: string;
  subgroup?: string;
}

interface OptionBucket {
  key: string;
  bucketId: string;
  group?: string;
  groupKind?: string;
  subgroup?: string;
  options: SearchOption[];
}

export default function SearchableSelect({ label, labelAction, placeholder, options, value, onChange, allowCustomValue = false,
  customValueHint = '可直接填写新分类。', disabled = false, maxLength, inline, collapsible = false }: {
  label: string;
  labelAction?: ReactNode;
  placeholder: string;
  options: SearchOption[];
  value: string;
  onChange: (id: string) => void;
  allowCustomValue?: boolean;
  customValueHint?: string;
  disabled?: boolean;
  maxLength?: number;
  inline?: { initialQuery: string };
  collapsible?: boolean;
}) {
  const [query, setQuery] = useState<string | null>(inline?.initialQuery ?? null);
  const [open, setOpen] = useState(Boolean(inline));
  const [highlight, setHighlight] = useState<string>();
  const [toggledGroups, setToggledGroups] = useState<Record<string, boolean>>({});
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

  const buckets: OptionBucket[] = [];
  choices.forEach((option) => {
    const { group, groupKind, subgroup } = option;
    const previous = buckets.at(-1);
    if (previous && previous.group === group && previous.subgroup === subgroup) {
      previous.options.push(option);
    } else {
      buckets.push({
        key: option.id,
        bucketId: `${group ?? ''}::${subgroup ?? ''}`,
        group,
        groupKind,
        subgroup,
        options: [option],
      });
    }
  });

  const majorTotals = new Map<string, number>();
  buckets.forEach(({ group, options: bucketOptions }) => {
    if (group) majorTotals.set(group, (majorTotals.get(group) ?? 0) + bucketOptions.length);
  });
  const autoCollapse = collapsible && !words.length && matches.length > 24;
  const isBucketOpen = (bucket: OptionBucket) => {
    if (!collapsible || !bucket.group || words.length > 0) return true;
    if (bucket.bucketId in toggledGroups) return toggledGroups[bucket.bucketId];
    if (!autoCollapse) return true;
    if (!bucket.subgroup && majorTotals.size === 1) return true;
    return bucket.options.some((option) => option.id === value);
  };
  const toggleBucket = (bucket: OptionBucket) => {
    const currentlyOpen = isBucketOpen(bucket);
    setToggledGroups((current) => ({ ...current, [bucket.bucketId]: !currentlyOpen }));
  };

  const visibleChoices: SearchOption[] = [];
  const optionIndices = new Map<string, number>();
  buckets.forEach((bucket) => {
    if (!isBucketOpen(bucket)) return;
    bucket.options.forEach((option) => {
      optionIndices.set(option.id, visibleChoices.length);
      visibleChoices.push(option);
    });
  });

  const activeIndex = visibleChoices.findIndex((option) => option.id === highlight);
  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
  };
  const show = () => {
    setQuery(null);
    setHighlight(selected?.id);
    setToggledGroups({});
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
      menu.style.maxHeight = `${Math.min(300, Math.max(80, (flip ? above : below) - 4))}px`;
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

  const renderRows = (bucketOptions: SearchOption[]) => bucketOptions.map((option) => {
    const optionIndex = optionIndices.get(option.id) ?? 0;
    return <div role="option" key={option.id} id={`${id}-option-${optionIndex}`}
      aria-selected={option.id === value} data-highlighted={option.id === highlight || undefined}
      onMouseDown={(event) => event.preventDefault()} onClick={() => choose(option.id)}>{option.menuLabel ?? option.label}</div>;
  });

  return <div className="searchable-select" data-inline={inline ? '' : undefined}>
    {labelAction ? <div className="searchable-select-header">
      <label htmlFor={id}>{label}</label>
      {labelAction}
    </div> : <label htmlFor={id}>{label}</label>}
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
            } else if (visibleChoices.length) {
              const index = event.key === 'ArrowDown' ? Math.min(visibleChoices.length - 1, activeIndex + 1)
                : activeIndex < 0 ? visibleChoices.length - 1 : Math.max(0, activeIndex - 1);
              setHighlight(visibleChoices[index]?.id);
            }
          } else if (event.key === 'Enter' && open) {
            event.preventDefault();
            const match = visibleChoices[activeIndex] ?? (!allowCustomValue && matches.length === 1 ? matches[0] : undefined);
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
      {buckets.map((bucket, index) => {
        const { key, group, groupKind, subgroup, options: bucketOptions } = bucket;
        const bucketOpen = isBucketOpen(bucket);
        const showMajor = Boolean(group && group !== buckets[index - 1]?.group);
        const majorToggleable = collapsible && !subgroup && words.length === 0;
        const subgroupToggleable = collapsible && words.length === 0;
        return <Fragment key={key}>
          {showMajor && group && (majorToggleable ? (
            <button type="button" tabIndex={-1} className="searchable-select-group-label searchable-select-toggle"
              data-kind={groupKind} data-open={bucketOpen || undefined}
              onMouseDown={(event) => event.preventDefault()} onClick={() => toggleBucket(bucket)}>
              <span className="searchable-select-caret" aria-hidden="true" />
              <span className="searchable-select-group-name">{group}</span>
              <span className="searchable-select-count">{majorTotals.get(group)}</span>
            </button>
          ) : (
            <div className="searchable-select-group-label" data-kind={groupKind} aria-hidden="true">
              <span className="searchable-select-group-name">{group}</span>
              <span className="searchable-select-count">{majorTotals.get(group)}</span>
            </div>
          ))}
          {group ? <div role="group" aria-label={subgroup ? `${group} · ${subgroup}` : group}>
            {subgroup && (subgroupToggleable ? (
              <button type="button" tabIndex={-1} className="searchable-select-subgroup-label searchable-select-toggle"
                data-open={bucketOpen || undefined}
                onMouseDown={(event) => event.preventDefault()} onClick={() => toggleBucket(bucket)}>
                <span className="searchable-select-caret" aria-hidden="true" />
                <span className="searchable-select-subgroup-name">{subgroup}</span>
                <span className="searchable-select-count">{bucketOptions.length}</span>
              </button>
            ) : (
              <div className="searchable-select-subgroup-label" aria-hidden="true">
                <span className="searchable-select-subgroup-name">{subgroup}</span>
                <span className="searchable-select-count">{bucketOptions.length}</span>
              </div>
            ))}
            {bucketOpen && renderRows(bucketOptions)}
          </div> : renderRows(bucketOptions)}
        </Fragment>;
      })}
      {matches.length === 0 && <div role="status" className="knowledge-muted">{allowCustomValue
        ? customValueHint : words.length ? '没有匹配的资料。' : '暂无可选资料。'}</div>}
    </div>
  </div>;
}
