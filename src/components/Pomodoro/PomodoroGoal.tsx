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
  const heading = current ? [periodLabel(current.period), practiceReference && goalLabel].filter(Boolean).join(' · ') : goalLabel;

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

  const taskLinkLabel = goal?.type === 'task' ? '查看任务' : '选择任务';
  const clearLabel = practiceReference ? '移除练习参考' : '清除当前目标';

  return <div className="timer-study-context">
    <div className="timer-goal" data-has-goal={Boolean(goal) || undefined}
      role={current ? 'group' : undefined} aria-label={current ? '当前安排' : undefined}>
      <div className="timer-goal-header">
        <div className="timer-goal-meta">
          <span className="timer-goal-label">{heading}</span>
          {current?.completed && <small className="study-plan-completed-badge">安排已完成</small>}
        </div>
        <div className="timer-goal-tools">
          <a className="timer-mini-icon" href={goal?.type === 'task' ? topicTaskHref(goal.id) : '#path/topics'}
            aria-label={taskLinkLabel} title={taskLinkLabel}>
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {goal?.type === 'task'
                ? <path d="M6.5 3.5H4a1 1 0 0 0-1 1V12a1 1 0 0 0 1 1h7.5a1 1 0 0 0 1-1V9.5M9.5 3h3.5v3.5M13 3 7.5 8.5" />
                : <path d="M3 4.5h10M3 8h7M3 11.5h5M11.5 9.5v4M9.5 11.5h4" />}
            </svg>
          </a>
          {goal && <button type="button" className="timer-mini-icon" aria-label={clearLabel} title={clearLabel} onClick={clearCurrentGoal}>
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" aria-hidden="true">
              <path d="m4.5 4.5 7 7m0-7-7 7" />
            </svg>
          </button>}
        </div>
      </div>
      <strong className="timer-goal-title">{goal?.label ?? '可以直接开始学习'}</strong>
      {(current || exercise || previous) && <div className="timer-goal-actions">
        {current && <button type="button" className="workspace-button timer-action-pill" data-done={current.completed || undefined}
          disabled={Boolean(error)} aria-label={current.completed ? '撤销完成' : '标记完成'} title={current.completed ? '撤销完成' : '标记完成'}
          onClick={() => updatePlan(() => setItemCompleted(current, !current.completed))}>
          <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {current.completed
              ? <path d="M3.5 8a4.5 4.5 0 1 0 1.3-3.2L3.5 6m0-2.5V6H6" />
              : <path d="m3.5 8.2 3 3 6-6.2" />}
          </svg>
          <span>{current.completed ? '撤销' : '完成'}</span>
        </button>}
        {exercise && <button type="button" className="workspace-button timer-action-pill"
          aria-label={exercise.availableToPlan ? '记录实践' : '追加实践'} title={exercise.availableToPlan ? '记录实践' : '追加实践'}
          onClick={(event) => {
            const trigger = event.currentTarget;
            updatePlan(() => onRecordPractice(exercise.target.id, trigger));
          }}>
          <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M11.2 2.8a1.5 1.5 0 0 1 2.1 2.1L6.2 12l-3 .8.8-3 7.2-7Z" />
          </svg>
          <span>{exercise.availableToPlan ? '记录实践' : '追加实践'}</span>
        </button>}
        {previous && <button type="button" className="workspace-icon-button timer-nav-icon" disabled={running || Boolean(error)}
          aria-label="切换到上一条"
          title={switchHint ?? `切换到上一条 · ${periodLabel(previous.period)} · ${sourceFor(previous)?.target.label ?? previous.target.label}`}
          onClick={() => switchTo(previous)}>
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10 3.5 5.5 8 10 12.5" />
          </svg>
        </button>}
      </div>}
    </div>
    {next && <div className="timer-plan-next" role="group" aria-label="下一条安排">
      <div className="timer-plan-next-info">
        <span className="study-plan-muted">下一条 · {periodLabel(next.period)}</span>
        <strong>{sourceFor(next)?.target.label ?? next.target.label}</strong>
      </div>
      <button type="button" className="workspace-icon-button timer-nav-icon" disabled={running || Boolean(error)}
        aria-label="切换到下一条"
        title={switchHint ?? `切换到下一条 · ${sourceFor(next)?.target.label ?? next.target.label}`}
        onClick={() => switchTo(next)}>
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 3.5 10.5 8 6 12.5" />
        </svg>
      </button>
    </div>}
    {(error || actionError) && <p className="study-plan-error" role="alert">{error || actionError}</p>}
  </div>;
}
