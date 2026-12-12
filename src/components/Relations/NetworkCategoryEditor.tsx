import { useState } from 'react';
import type { EntryCategoryChange } from '../../store/knowledgeStore';
import type { KnowledgeEntry } from '../../types';
import FocusEditor from '../common/FocusEditor';
import ReferenceChoices from '../common/ReferenceChoices';
import SearchableSelect from '../common/SearchableSelect';
import SegmentedControl from '../common/SegmentedControl';

export type CategoryEditorTarget = { kind: 'rename' | 'members'; category: string } | { kind: 'batch'; ids: string[] };

export default function NetworkCategoryEditor({ title, target, entries, categories, onSave, onCancel }: {
  title: string;
  target: CategoryEditorTarget;
  entries: KnowledgeEntry[];
  categories: string[];
  onSave: (changes: EntryCategoryChange[]) => void;
  onCancel: () => void;
}) {
  // Keep the original categories so the store can reject stale moves atomically.
  const [snapshot] = useState(() => entries);
  const members = target.kind === 'batch' ? snapshot.filter(({ id }) => target.ids.includes(id))
    : snapshot.filter((entry) => entry.category === target.category);
  const [moveIn, setMoveIn] = useState(false);
  const [category, setCategory] = useState(target.kind === 'rename' ? target.category : '');
  const [selection, setSelection] = useState<string[]>([]);
  const [error, setError] = useState('');
  const incoming = target.kind === 'members' && moveIn;
  const choices = incoming ? snapshot.filter((entry) => entry.category !== target.category) : members;
  const destination = incoming ? target.category : category.trim();
  const changed = choices.filter((entry) => entry.category !== destination && (target.kind !== 'members' || selection.includes(entry.id)));
  const description = target.kind === 'batch' ? `已选 ${members.length} 个词条。`
    : `${target.category || '未分类'} · ${members.length} 个词条`;
  const merging = target.kind === 'rename' && changed.length > 0 && categories.includes(destination);
  const changeDirection = (next: boolean) => {
    if (moveIn === next) return;
    setMoveIn(next);
    setSelection([]);
    setCategory('');
    setError('');
  };
  const save = () => {
    try { onSave(changed.map(({ id, category }) => ({ id, from: category, to: destination }))); }
    catch (failure) { setError(failure instanceof Error ? failure.message : '分类保存失败。'); }
  };
  return <FocusEditor title={title} description={description} formLabel={title} saveLabel="保存分类"
    saveDisabled={!changed.length} error={error} onSave={save} onCancel={onCancel}>
    {target.kind === 'members' && <>
      <SegmentedControl label="成员移动方向">
        <button type="button" aria-pressed={!moveIn} onClick={() => changeDirection(false)}>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6.5 3H3.5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h3M10 5l3 3-3 3M6.5 8H13" />
          </svg>
          移出本分类
        </button>
        <button type="button" aria-pressed={moveIn} onClick={() => changeDirection(true)}>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6.5 3H3.5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h3M9.5 5l-3 3 3 3M13.5 8H6.5" />
          </svg>
          移入本分类
        </button>
      </SegmentedControl>
      <div className="network-member-toolbar">
        <span className="relation-muted">
          {moveIn ? `已选 ${selection.length} 项 · 可按名称、别名或原分类搜索` : `已选 ${selection.length} / ${members.length} 个成员`}
        </span>
        <div className="network-member-icon-actions">
          {!moveIn && <button type="button" className="workspace-icon-button network-member-icon-btn"
            aria-label="全选成员" title="全选成员"
            data-active={members.length > 0 && selection.length === members.length || undefined}
            onClick={() => setSelection(members.map(({ id }) => id))}>
            <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2.25" y="2.25" width="9.5" height="9.5" rx="2" />
              <path d="m4.75 7 1.6 1.6 3.1-3.2M13.75 5.5v6.25a2 2 0 0 1-2 2H5.5" />
            </svg>
          </button>}
          <button type="button" className="workspace-icon-button network-member-icon-btn"
            aria-label="清空选择" title="清空选择"
            data-empty={selection.length === 0 || undefined}
            onClick={() => setSelection([])}>
            <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="8" cy="8" r="5.75" />
              <path d="m6 6 4 4m0-4-4 4" />
            </svg>
          </button>
        </div>
      </div>
      <ReferenceChoices key={moveIn ? 'in' : 'out'} title={moveIn ? '选择要移入的词条' : '选择要移动的词条'} initiallyOpen
        emptyText="其他分类中暂无可移入的词条。"
        options={choices.map(({ id, title, aliases, category }) => ({
          id, label: moveIn ? `${title} · ${category || '未分类'}` : title, fields: aliases,
        }))}
        selected={selection} onChange={setSelection} />
    </>}
    <div className="entry-basics network-category-basics">
      {!incoming && <SearchableSelect label="目标分类" placeholder="选择或填写分类，留空归入未分类" allowCustomValue
        options={categories.filter(Boolean).map((name) => ({ id: name, label: name }))}
        value={category} onChange={(next) => { setCategory(next); setError(''); }} />}
      {changed.length > 0 && <p className="relation-muted">
        {merging ? `将 ${changed.length} 个词条合并到「${destination || '未分类'}」。`
          : `将 ${changed.length} 个词条移至「${destination || '未分类'}」。`}
      </p>}
    </div>
  </FocusEditor>;
}
