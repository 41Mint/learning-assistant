import { useEffect, useMemo, useState } from 'react';
import { isGoalForPlanItem, useCurrentGoalStore } from '../../store/currentGoalStore';
import { useStudyPlanStore } from '../../store/studyPlanStore';
import { topicTaskHref } from '../../store/workspaceStore';
import { PRACTICE_REFERENCE_LABEL } from '../../utils/growthLabels';
import { getTodayDate } from '../../utils/storage';
import { orderStudyPlanItems, planTargetKey, STUDY_PERIODS } from '../../utils/studyPlan';
import type { StudyPeriod, StudyPlanItem } from '../../utils/studyPlan';
import useStudyPlanSources from '../StudyPlan/useStudyPlanSources';

const periodLabel = (period: StudyPeriod) => STUDY_PERIODS.find(({ id }) => id === period)?.label;

export default function PomodoroGoal({ running, onSelectArrangement, onRecordPractice }: {
  running: boolean;
  onSelectArrangement: () => void;
  onRecordPractice: (cardId: string, trigger: HTMLButtonElement) => void;
}) {
  const { goal, loadCurrentGoal, clearCurrentGoal } = useCurrentGoalStore();
  const { items, error, selectItem, setItemCompleted } = useStudyPlanStore();
  const { byKey } = useStudyPlanSources();
  const [actionError, setActionError] = useState('');
  const today = getTodayDate();
  const ordered = useMemo(() => orderStudyPlanItems(items.filter((item) => item.date === today)), [items, today]);
  const currentIndex = ordered.findIndex((item) => isGoalForPlanItem(goal, item));
  const current = ordered[currentIndex];
  const sourceFor = (item: StudyPlanItem) => byKey.get(planTargetKey(item.target));
  const canSelect = (item: StudyPlanItem) => {
    const source = sourceFor(item);
    return Boolean(source && !source.completed);
  };
  const previous = current && ordered.slice(0, currentIndex).findLast(canSelect);
  const next = ordered.slice(currentIndex + 1).find((item) => !item.completed && canSelect(item));
  const exercise = current?.target.type === 'growth-card' ? sourceFor(current) : undefined;
  const practiceReference = goal?.type === 'growth-card';
  const goalLabel = practiceReference ? PRACTICE_REFERENCE_LABEL : '当前学习目标';
  const heading = current ? ['当前安排', periodLabel(current.period), practiceReference && goalLabel].filter(Boolean).join(' · ') : goalLabel;

  useEffect(() => { loadCurrentGoal(); }, [loadCurrentGoal]);

  const updatePlan = (action: () => void) => {
    try {
      action();
      setActionError('');
    } catch (problem) {
      setActionError(problem instanceof Error ? problem.message : '无法更新学习安排，请重试。');
    }
  };
  const switchTo = (item: StudyPlanItem) => updatePlan(() => {
    selectItem(item);
    onSelectArrangement();
  });
  const switchHint = running ? '暂停计时后可切换安排' : undefined;

  return <div className="timer-study-context">
    <div className="timer-goal" data-has-goal={Boolean(goal) || undefined}
      role={current ? 'group' : undefined} aria-label={current ? '当前安排' : undefined}>
      <span>{heading}</span>
      <strong>{goal?.label ?? '可以直接开始学习'}</strong>
      {current?.completed && <small className="study-plan-completed-badge">安排已完成</small>}
      <div className="timer-goal-actions">
        <a className="knowledge-text-button" href={goal?.type === 'task' ? topicTaskHref(goal.id) : '#path/topics'}>
          {goal?.type === 'task' ? '查看任务' : '选择任务'}
        </a>
        {goal && <button type="button" className="knowledge-text-button" onClick={clearCurrentGoal}>
          {practiceReference ? '移除练习参考' : '清除当前目标'}
        </button>}
        {current && <button type="button" className="workspace-button" disabled={Boolean(error)}
          onClick={() => updatePlan(() => setItemCompleted(current, !current.completed))}>
          {current.completed ? '撤销完成' : '标记完成'}
        </button>}
        {exercise && <button type="button" className="workspace-button" onClick={(event) => {
          const trigger = event.currentTarget;
          updatePlan(() => onRecordPractice(exercise.target.id, trigger));
        }}>{exercise.availableToPlan ? '记录实践' : '追加实践'}</button>}
        {previous && <button type="button" className="workspace-button" disabled={running || Boolean(error)}
          title={switchHint ?? `${periodLabel(previous.period)} · ${sourceFor(previous)?.target.label ?? previous.target.label}`}
          onClick={() => switchTo(previous)}>切换到上一条</button>}
      </div>
    </div>
    {next && <div className="timer-plan-next" role="group" aria-label="下一条安排">
      <div>
        <span className="study-plan-muted">下一条安排 · {periodLabel(next.period)}</span>
        <strong>{sourceFor(next)?.target.label ?? next.target.label}</strong>
      </div>
      <button type="button" className="workspace-button" disabled={running || Boolean(error)}
        title={switchHint} onClick={() => switchTo(next)}>切换到下一条</button>
    </div>}
    {(error || actionError) && <p className="study-plan-error" role="alert">{error || actionError}</p>}
  </div>;
}
