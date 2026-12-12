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
        <button type="button" aria-pressed={!moveIn} onClick={() => changeDirection(false)}>移出本分类</button>
        <button type="button" aria-pressed={moveIn} onClick={() => changeDirection(true)}>移入本分类</button>
      </SegmentedControl>
      <div className="network-actions network-member-actions">
        {moveIn ? <span className="relation-muted">可按名称、别名或原分类搜索</span>
          : <button type="button" className="workspace-button" onClick={() => setSelection(members.map(({ id }) => id))}>全选成员</button>}
        <button type="button" className="workspace-button" onClick={() => setSelection([])}>清空选择</button>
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
