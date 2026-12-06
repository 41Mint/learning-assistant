import { useMemo } from 'react';
import { useGrowthStore } from '../../store/growthStore';
import { useSkillTreeStore } from '../../store/skillTreeStore';
import { useTaskStore } from '../../store/taskStore';
import { exerciseHref, growthOutcomeHref, topicTaskHref } from '../../store/workspaceStore';
import { growthExercises } from '../../utils/growth';
import { planTargetKey } from '../../utils/studyPlan';
import type { StudyPlanTarget } from '../../utils/studyPlan';

interface PlanSource {
  target: StudyPlanTarget;
  href: string;
  fields: string[];
  pickerLabel: string;
  availableToPlan: boolean;
  completed?: boolean;
}

export default function useStudyPlanSources() {
  const tasks = useTaskStore((state) => state.tasks);
  const topics = useSkillTreeStore((state) => state.topics);
  const { outcomes, exercises, hiddenPresetIds } = useGrowthStore();

  return useMemo(() => {
    const topicNames = new Map(topics.map(({ id, name }) => [id, name]));
    const taskSources: PlanSource[] = tasks.map(({ id, title, description, parentSkillId, completed }) => {
      const topic = topicNames.get(parentSkillId);
      return {
        target: { type: 'task', id, label: title },
        href: topicTaskHref(id),
        fields: [description, topic ?? ''],
        pickerLabel: topic ? `${title}（${topic}）` : title,
        availableToPlan: !completed,
        completed,
      };
    });
    const recorded = new Set(outcomes.map(({ id }) => id));
    const exerciseSources: PlanSource[] = growthExercises({ exercises, hiddenPresetIds })
      .filter(({ id }) => !recorded.has(id))
      .map(({ id, title, action, domains }) => ({
        target: { type: 'growth-card', id, label: title },
        href: exerciseHref(id),
        fields: [action, ...domains],
        pickerLabel: title,
        availableToPlan: true,
      }));
    const recordedSources: PlanSource[] = outcomes.map(({ id, title, domains }) => ({
      target: { type: 'growth-card', id, label: title },
      href: growthOutcomeHref(id),
      fields: domains,
      pickerLabel: title,
      availableToPlan: false,
    }));
    const sources = [...taskSources, ...exerciseSources, ...recordedSources];
    const options = (type: StudyPlanTarget['type']) => sources.filter(({ target, availableToPlan }) => target.type === type && availableToPlan)
      .map(({ target, pickerLabel, fields }) => ({ id: planTargetKey(target), label: pickerLabel, fields }));
    return {
      byKey: new Map(sources.map((source) => [planTargetKey(source.target), source])),
      options: { task: options('task'), 'growth-card': options('growth-card') },
    };
  }, [tasks, topics, outcomes, exercises, hiddenPresetIds]);
}
