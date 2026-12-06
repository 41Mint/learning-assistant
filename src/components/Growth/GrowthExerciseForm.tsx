import { useState } from 'react';
import { useGrowthStore } from '../../store/growthStore';
import type { SavedExercise } from '../../types';
import { withGrowthDomain } from '../../utils/growthDomains';
import { ADD_EXERCISE_LABEL } from '../../utils/growthLabels';
import FocusEditor from '../common/FocusEditor';
import GrowthExerciseFields from './GrowthExerciseFields';

export interface GrowthExerciseDraft {
  exercise: SavedExercise;
  creating: boolean;
  groupId?: string;
}

export default function GrowthExerciseForm({ exercise, creating, groupId, onSaved, onCancel }: {
  onSaved: () => void;
  onCancel: () => void;
} & GrowthExerciseDraft) {
  const [draft, setDraft] = useState(exercise);
  const [customDomain, setCustomDomain] = useState('');
  const [error, setError] = useState('');
  const save = useGrowthStore((state) => state.editExercise);

  return <FocusEditor title={creating ? ADD_EXERCISE_LABEL : '编辑练习卡片'} formLabel="练习卡片表单"
    description="记下想试的点子或练习，做过以后可以记录实践。" saveLabel="保存卡片" cancelLabel="取消" error={error}
    onCancel={onCancel} onSave={() => {
      try {
        save({ ...draft, title: draft.title.trim(), action: draft.action.trim(), done: draft.done.trim(),
          domains: withGrowthDomain(draft.domains, customDomain) }, groupId);
        onSaved();
      } catch (error) {
        setError(error instanceof Error ? error.message : '保存卡片失败，请重试。');
      }
    }}>
    <GrowthExerciseFields value={draft} onChange={(fields) => setDraft((current) => ({ ...current, ...fields }))}
      customDomain={customDomain} onCustomDomainChange={setCustomDomain} />
  </FocusEditor>;
}
