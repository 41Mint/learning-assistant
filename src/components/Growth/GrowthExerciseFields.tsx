import type { SavedExercise } from '../../types';
import { PRACTICE_VERIFICATION_LABEL } from '../../utils/growthLabels';
import GrowthDomainFields from './GrowthDomainFields';

type ExerciseFields = Pick<SavedExercise, 'title' | 'domains' | 'action' | 'done'>;

export default function GrowthExerciseFields({ value, onChange, customDomain, onCustomDomainChange }: {
  value: ExerciseFields;
  onChange: (fields: Partial<ExerciseFields>) => void;
  customDomain: string;
  onCustomDomainChange: (name: string) => void;
}) {
  return <>
    <label className="growth-field">卡片名称<input required maxLength={100} value={value.title}
      onChange={(event) => onChange({ title: event.target.value })} /></label>
    <GrowthDomainFields domains={value.domains} onChange={(domains) => onChange({ domains })}
      customName={customDomain} onCustomNameChange={onCustomDomainChange} />
    <label className="growth-field">卡片说明（可选）<textarea rows={4} maxLength={1200} value={value.action}
      onChange={(event) => onChange({ action: event.target.value })} /></label>
    <label className="growth-field">{PRACTICE_VERIFICATION_LABEL}（可选）<textarea rows={3} maxLength={1200} value={value.done}
      onChange={(event) => onChange({ done: event.target.value })} /></label>
  </>;
}
