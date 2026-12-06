import { useState } from 'react';
import { matchesWords, searchWords } from '../../utils/resourceSearch';

interface ReferenceChoicesProps {
  title: string;
  options: { id: string; label: string; fields?: string[] }[];
  selected: string[];
  onChange: (ids: string[]) => void;
  emptyText?: string;
  initiallyOpen?: boolean;
}

export function ReferenceOptions({ title, options, selected, onChange, emptyText = '暂无可选记录。' }: Omit<ReferenceChoicesProps, 'initiallyOpen'>) {
  const [query, setQuery] = useState('');
  const words = searchWords(query);
  const optionIds = new Set(options.map((option) => option.id));
  const unavailable = selected.filter((id) => !optionIds.has(id)).map((id) => ({ id, label: '原记录已不可用' }));
  const allChoices: ReferenceChoicesProps['options'] = [...options, ...unavailable];
  const choices = words.length ? allChoices.filter(({ label, fields = [] }) => matchesWords([label, ...fields], words)) : allChoices;

  return (
    <>
      {options.length > 0 && (
        <input className="search-input" type="search" autoComplete="off" aria-label={'筛选' + title} placeholder="按关键词筛选"
          value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.preventDefault();
          }} />
      )}
      <div className="reference-options" role="group" aria-label={title}>
        {choices.length === 0 && <p className="growth-muted">{words.length ? '没有匹配的资料。' : emptyText}</p>}
        {choices.map(({ id, label }) => (
          <label key={id}>
            <input type="checkbox" checked={selected.includes(id)} onChange={(event) => {
              onChange(event.target.checked ? [...selected, id] : selected.filter((value) => value !== id));
            }} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </>
  );
}

export default function ReferenceChoices({ initiallyOpen, ...props }: ReferenceChoicesProps) {
  return <details className="reference-choices" open={initiallyOpen}>
    <summary>
      <svg className="reference-choices-chevron" viewBox="0 0 16 16" width="14" height="14" fill="none"
        stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m6 4 4 4-4 4" />
      </svg>
      <span>{props.title}（{props.selected.length}）</span>
    </summary>
    <div className="reference-choices-body">
      <ReferenceOptions {...props} />
    </div>
  </details>;
}
