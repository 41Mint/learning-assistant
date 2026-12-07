import { GROWTH_PRESETS } from '../../data/growthPresets';
import type { GrowthOutcome, GrowthPractice, SavedExercise } from '../../types';

export interface GrowthDraft {
  outcome: Omit<GrowthOutcome, 'practices'>;
  practice?: GrowthPractice;
  preset: boolean;
  suggestedSources?: Pick<GrowthPractice, 'logIds' | 'entryIds' | 'codeVersionIds'>;
  groupId?: string;
  exercise?: SavedExercise;
  onCancel?: () => void;
}

export function createPracticeDraft(card: GrowthOutcome | SavedExercise): GrowthDraft {
  const preset = GROWTH_PRESETS.some(({ id }) => id === card.id);
  if ('practices' in card) return { outcome: card, preset };
  return {
    outcome: { id: card.id, title: card.title, domains: card.domains, description: card.action },
    preset,
    suggestedSources: card.sources,
  };
}
