import { useId, useMemo, useRef, useState } from 'react';
import { useCurrentGoalStore } from '../../store/currentGoalStore';
import { usePomodoroStore } from '../../store/pomodoroStore';
import { useStudyLogStore } from '../../store/studyLogStore';
import { useStudyPlanStore } from '../../store/studyPlanStore';
import { studyPlanHref } from '../../store/workspaceStore';
import { getTodayDate, isCalendarDate, shiftCalendarDate } from '../../utils/storage';
import { planTargetKey, STUDY_PERIODS } from '../../utils/studyPlan';
import type { StudyPeriod, StudyPlanItem } from '../../utils/studyPlan';
import DatePicker from '../common/DatePicker';
import InlineReveal from '../common/InlineReveal';
import WorkspaceDialog from '../common/WorkspaceDialog';
import StudyPlanEditor from './StudyPlanEditor';
import StudyPlanMenu from './StudyPlanMenu';
import type { StudyPlanQuickToggle } from './StudyPlanMenu';
import StudyPlanPeriods from './StudyPlanPeriods';
import useStudyPlanDrag from './useStudyPlanDrag';
import useStudyPlanSources from './useStudyPlanSources';
import '../../styles/study-plan.css';

interface EditorRequest {
  period: StudyPeriod;
  item?: StudyPlanItem;
  trigger: HTMLButtonElement;
}

export default function StudyPlanPage({ date }: { date: string }) {
  const { items, error, moveItem, removeItem } = useStudyPlanStore();
  const dayLog = useStudyLogStore((state) => state.logs.find((log) => log.date === date));
  const setLogTasks = useStudyLogStore((state) => state.setLogTasks);
  const currentGoal = useCurrentGoalStore((state) => state.goal);
  const setCurrentGoal = useCurrentGoalStore((state) => state.setCurrentGoal);
  const clearCurrentGoal = useCurrentGoalStore((state) => state.clearCurrentGoal);
  const running = usePomodoroStore((state) => state.isRunning);
  const sources = useStudyPlanSources();
  const [editor, setEditor] = useState<EditorRequest>();
  const [removing, setRemoving] = useState<{ item: StudyPlanItem; label: string; trigger: HTMLButtonElement }>();
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const editorId = useId();
  const dateFieldId = useId();
  const page = useRef<HTMLElement>(null);
  const dateInput = useRef<HTMLInputElement>(null);
  const planned = items.filter((item) => item.date === date);
  const plannedDates = useMemo(() => new Set(items.map((item) => item.date)), [items]);
  const today = getTodayDate();
  const drag = useStudyPlanDrag(!error && !editor && !removing, (item, period) => {
    setNotice('');
    setActionError('');
    try {
      moveItem(item, period);
      setNotice(`已移到${STUDY_PERIODS.find(({ id }) => id === period)?.label}。`);
      return true;
    } catch (problem) {
      setActionError(problem instanceof Error ? problem.message : '无法移动这项安排，请重试。');
      return false;
    }
  });

  const openEditor = (request: EditorRequest) => {
    setNotice('');
    setActionError('');
    setEditor(request);
  };
  const closeEditor = (saved?: StudyPlanItem, goalSet?: boolean) => {
    const previous = editor;
    setEditor(undefined);
    if (saved && saved.date !== date) {
      window.location.assign(studyPlanHref(saved.date));
      return;
    }
    if (saved) {
      const periodLabel = STUDY_PERIODS.find(({ id }) => id === saved.period)?.label;
      const message = !previous?.item ? '已添加安排。'
        : previous.item.period === saved.period ? '已保存安排。' : `已移到${periodLabel}。`;
      const goalMessage = saved.target.type === 'task' ? '已设为学习目标。' : '已用作练习参考。';
      setNotice(goalSet ? message + goalMessage : message);
    }
    requestAnimationFrame(() => {
      const savedButton = saved && page.current?.querySelector<HTMLButtonElement>(
        `[data-plan-item="${CSS.escape(saved.id)}"] .study-plan-item-title`);
      (savedButton || previous?.trigger)?.focus();
    });
  };
  const toggleLogLink = (item: StudyPlanItem) => {
    setNotice('');
    setActionError('');
    if (!dayLog) {
      setActionError('所选日期暂无日志，无法关联。');
      return;
    }
    const previous = dayLog.taskIds ?? [];
    const linked = previous.includes(item.target.id);
    const next = linked ? previous.filter((id) => id !== item.target.id) : [...previous, item.target.id];
    try {
      setLogTasks(dayLog.id, next, previous);
      setNotice(linked ? '已取消关联当日日志。' : '已关联当日日志。');
    } catch (problem) {
      setActionError(problem instanceof Error ? problem.message : '无法更新日志关联，请重试。');
    }
  };
  const toggleGoal = (item: StudyPlanItem, label: string) => {
    setNotice('');
    setActionError('');
    if (running) {
      setActionError('暂停计时后可切换学习目标。');
      return;
    }
    const active = currentGoal?.type === item.target.type && currentGoal.id === item.target.id;
    try {
      if (active) {
        clearCurrentGoal();
        setNotice(item.target.type === 'task' ? '已取消学习目标。' : '已取消练习参考。');
      } else {
        setCurrentGoal({ type: item.target.type, id: item.target.id, label });
        setNotice(item.target.type === 'task' ? '已设为学习目标。' : '已用作练习参考。');
      }
    } catch (problem) {
      setActionError(problem instanceof Error ? problem.message : '无法更新学习目标，请重试。');
    }
  };
  const addingIn = (period: StudyPeriod) => editor?.period === period && !editor.item;
  const editingItem = (item: StudyPlanItem) => editor?.item?.id === item.id;
  const newEditorId = (period: StudyPeriod) => `${editorId}-new-${period}`;
  const itemEditorId = (item: StudyPlanItem) => `${editorId}-edit-${item.id}`;
  const isCurrentGoal = (item: StudyPlanItem) =>
    date === today && currentGoal?.type === item.target.type && currentGoal.id === item.target.id;

  return <section className="module-card study-plan-page" ref={page} aria-label="按日学习安排">
    <div className="study-plan-heading">
      <div className="study-plan-field">
        <label htmlFor={dateFieldId}>安排日期</label>
        <div className="study-plan-date-nav">
          <button type="button" className="workspace-icon-button" aria-label="前一天" title="前一天"
            onClick={() => window.location.assign(studyPlanHref(shiftCalendarDate(date, -1)))}>‹</button>
          <DatePicker id={dateFieldId} onInputRef={(node) => { dateInput.current = node; }} value={date} markedDates={plannedDates}
            onChange={(next) => { if (isCalendarDate(next)) window.location.assign(studyPlanHref(next)); }} />
          <button type="button" className="workspace-icon-button" aria-label="后一天" title="后一天"
            onClick={() => window.location.assign(studyPlanHref(shiftCalendarDate(date, 1)))}>›</button>
        </div>
      </div>
      <div className="study-plan-actions">
        {date !== today && <a className="workspace-button" href={studyPlanHref(today)}>今天</a>}
        <a className="workspace-button" href={date === today ? '#today' : `#history/${date}`}>{date === today ? '返回今日学习' : '查看当天回顾'}</a>
      </div>
    </div>
    {(error || actionError) && <p className="study-plan-error" role="alert">{error || actionError}</p>}
    {notice && <p className="study-plan-muted" role="status">{notice}</p>}
    <StudyPlanPeriods items={planned} drag={drag} periodActions={(period, label) =>
      <button type="button" className="workspace-button" aria-label={`${label}添加安排`}
        disabled={Boolean(error)} aria-expanded={addingIn(period)} aria-controls={addingIn(period) ? newEditorId(period) : undefined}
        onClick={(event) => {
          if (addingIn(period)) closeEditor();
          else openEditor({ period, trigger: event.currentTarget });
        }}><span aria-hidden="true">＋</span> 添加安排</button>
    } periodEditor={(period) => {
      const open = addingIn(period);
      return <InlineReveal id={newEditorId(period)} open={open}>
        <StudyPlanEditor open={open} initialDate={date} initialPeriod={period} sources={sources} onClose={closeEditor} />
      </InlineReveal>;
    }} describe={(item) => {
      const source = sources.byKey.get(planTargetKey(item.target));
      const linked = item.target.type === 'task' && Boolean(dayLog?.taskIds?.includes(item.target.id));
      const statusParts = [
        !source ? '原条目已移除' : source.completed ? '任务已完成' : undefined,
        linked ? '已关联日志' : undefined,
      ].filter(Boolean);
      return {
        label: date < today ? item.target.label : source?.target.label ?? item.target.label,
        status: statusParts.length ? statusParts.join(' · ') : undefined,
        goalLabel: isCurrentGoal(item) ? (item.target.type === 'task' ? '当前目标' : '练习参考') : undefined,
      };
    }} itemTitle={(item, label) =>
      <button type="button" className="study-plan-item-title" disabled={Boolean(error)}
        aria-label={`编辑安排 · ${label}`} aria-expanded={editingItem(item)}
        aria-controls={editingItem(item) ? itemEditorId(item) : undefined} onClick={(event) => {
          if (editingItem(item)) closeEditor();
          else openEditor({ period: item.period, item, trigger: event.currentTarget });
        }}>{label}</button>
    } itemEditor={(item) => {
      const open = editingItem(item);
      return <InlineReveal id={itemEditorId(item)} open={open}>
        <StudyPlanEditor open={open} initialDate={date} initialPeriod={item.period} item={item} sources={sources} onClose={closeEditor} />
      </InlineReveal>;
    }} actions={(item, label) => {
      const source = sources.byKey.get(planTargetKey(item.target));
      const goalActive = isCurrentGoal(item);
      const toggles: StudyPlanQuickToggle[] = [];
      if (item.target.type === 'task' && source) {
        const linked = Boolean(dayLog?.taskIds?.includes(item.target.id));
        toggles.push({
          label: '关联当日日志',
          checked: linked,
          disabled: !dayLog,
          hint: !dayLog ? '暂无日志' : undefined,
          onToggle: () => toggleLogLink(item),
        });
      }
      if (date === today && source && (!source.completed || goalActive)) {
        toggles.push({
          label: item.target.type === 'task' ? '设为目标' : '用作练习参考',
          checked: goalActive,
          disabled: running,
          hint: running ? '计时中' : undefined,
          onToggle: () => toggleGoal(item, source.target.label),
        });
      }
      return <StudyPlanMenu label={label} sourceHref={source?.href} disabled={Boolean(error)} toggles={toggles}
        onEdit={(trigger) => openEditor({ period: item.period, item, trigger })}
        onRemove={(trigger) => setRemoving({ item, label, trigger })} />;
    }} />
    {removing && <WorkspaceDialog title="移除学习安排" action="移除安排" destructive
      onClose={() => {
        setRemoving(undefined);
        requestAnimationFrame(() => (removing.trigger.isConnected ? removing.trigger : dateInput.current)?.focus());
      }}
      onSave={() => {
        removeItem(removing.item);
        if (editingItem(removing.item)) setEditor(undefined);
        setActionError('');
        setNotice('已移除安排。');
      }}>
      <p>从当天安排中移除「{removing.label}」？可从原任务或练习再次安排。</p>
    </WorkspaceDialog>}
  </section>;
}
