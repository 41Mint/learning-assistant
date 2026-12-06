import { useId, useState } from 'react';
import { usePomodoroStore } from '../../store/pomodoroStore';
import { useSkillTreeStore } from '../../store/skillTreeStore';
import { useStudyLogStore } from '../../store/studyLogStore';
import { useStudyPlanStore } from '../../store/studyPlanStore';
import type { ExerciseDraft, StudyPlanSource } from '../../store/studyPlanStore';
import type { TaskDraft } from '../../store/taskStore';
import { withGrowthDomain } from '../../utils/growthDomains';
import { getTodayDate, isCalendarDate } from '../../utils/storage';
import { planTargetKey, STUDY_PERIODS, STUDY_PRIORITIES } from '../../utils/studyPlan';
import type { StudyPeriod, StudyPlanFields, StudyPlanItem, StudyPlanTarget, StudyPriority } from '../../utils/studyPlan';
import DatePicker from '../common/DatePicker';
import SearchableSelect from '../common/SearchableSelect';
import SegmentedControl from '../common/SegmentedControl';
import GrowthExerciseFields from '../Growth/GrowthExerciseFields';
import TaskFields from '../SkillTree/TaskFields';
import type useStudyPlanSources from './useStudyPlanSources';

export default function StudyPlanEditor({ open, initialDate, initialPeriod, item, sources, onClose }: {
  open: boolean;
  initialDate: string;
  initialPeriod: StudyPeriod;
  item?: StudyPlanItem;
  sources: ReturnType<typeof useStudyPlanSources>;
  onClose: (saved?: StudyPlanItem, goalSet?: boolean) => void;
}) {
  const { items, error: storageError, saveItem } = useStudyPlanStore();
  const dateFieldId = useId();
  const [original] = useState(item);
  const [kind, setKind] = useState<StudyPlanTarget['type']>(original?.target.type ?? 'task');
  const [creating, setCreating] = useState(sources.options.task.length === 0);
  const [targetId, setTargetId] = useState('');
  const [task, setTask] = useState<TaskDraft>({ parentSkillId: '', title: '', description: '' });
  const [exercise, setExercise] = useState<ExerciseDraft>({ title: '', domains: [], action: '', done: '' });
  const [customDomain, setCustomDomain] = useState('');
  const [logLink, setLogLink] = useState<{ id: string; linked: boolean }>();
  const [assignGoal, setAssignGoal] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<StudyPlanFields>(() => ({
    date: initialDate, period: initialPeriod, note: original?.note ?? '', priority: original?.priority ?? 'normal',
  }));
  const log = useStudyLogStore((state) => state.logs.find(({ date }) => date === fields.date));
  const running = usePomodoroStore((state) => state.isRunning);
  const topics = useSkillTreeStore((state) => state.topics);
  const selected = sources.byKey.get(original ? planTargetKey(original.target) : creating ? '' : targetId);
  const target = original?.target ?? (selected?.availableToPlan ? selected.target : undefined);
  const newTask = creating && kind === 'task' && task.title.trim() && topics.some(({ id }) => id === task.parentSkillId);
  const newExercise = creating && kind === 'growth-card' && exercise.title.trim();
  const source: StudyPlanSource | undefined = target ? { target } : newTask ? { task } :
    newExercise ? { exercise: { ...exercise, domains: withGrowthDomain(exercise.domains, customDomain) } } : undefined;
  const duplicate = open && target && items.some((candidate) =>
    candidate.id !== original?.id && candidate.date === fields.date && candidate.period === fields.period
    && planTargetKey(candidate.target) === planTargetKey(target));
  const valid = open && Boolean(source && isCalendarDate(fields.date) && !duplicate && !storageError);
  const hasAvailableSource = Boolean(selected || (!original && creating));
  const showLogOption = !original && kind === 'task' && (hasAvailableSource || Boolean(logLink));
  const linkAlreadyExists = Boolean(log && target && log.taskIds?.includes(target.id));
  const canLink = Boolean(log && hasAvailableSource);
  const today = fields.date === getTodayDate();
  const canSetGoal = !original && today && hasAvailableSource && !selected?.completed;
  const title = original ? '编辑学习安排' : '添加学习安排';
  const change = (next: Partial<StudyPlanFields>) => setFields((current) => ({ ...current, ...next }));
  const changeSource = (nextKind: StudyPlanTarget['type'], nextCreating: boolean) => {
    if (kind === nextKind && creating === nextCreating) return;
    setKind(nextKind);
    setCreating(nextCreating);
    setLogLink(undefined);
    setAssignGoal(false);
    setError('');
  };
  const save = () => {
    if (!source || !valid) return;
    setError('');
    try {
      const setGoal = canSetGoal && assignGoal;
      const details = { fields, logLink: original ? undefined : logLink, setGoal };
      const saved = saveItem(original ? { ...details, item: original } : { ...details, source });
      onClose(saved, setGoal);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : '学习安排保存失败，请重试。');
    }
  };

  return <form className="study-plan-editor" aria-label={title} data-preserves-on-navigation
    onSubmit={(event) => { event.preventDefault(); save(); }} onKeyDown={(event) => {
      if (event.key !== 'Escape' || event.nativeEvent.isComposing || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }}>
      {!original && <>
        <div className="study-plan-source-switches">
          <SegmentedControl label="安排类型">
            <button type="button" aria-pressed={kind === 'task'} onClick={() => {
              if (kind !== 'task') { setTargetId(''); changeSource('task', sources.options.task.length === 0); }
            }}>任务</button>
            <button type="button" aria-pressed={kind === 'growth-card'} onClick={() => {
              if (kind !== 'growth-card') { setTargetId(''); changeSource('growth-card', sources.options['growth-card'].length === 0); }
            }}>练习</button>
          </SegmentedControl>
          <SegmentedControl label="条目来源">
            <button type="button" aria-pressed={!creating} onClick={() => changeSource(kind, false)}>选择已有</button>
            <button type="button" aria-pressed={creating} onClick={() => changeSource(kind, true)}>新建</button>
          </SegmentedControl>
        </div>
        {!creating ? <SearchableSelect label={kind === 'task' ? '已有任务' : '已有练习'}
          placeholder={kind === 'task' ? '搜索任务或主题' : '搜索练习或领域'}
          options={sources.options[kind]} value={targetId} onChange={(id) => {
            if (id === targetId) return;
            setTargetId(id);
            setLogLink(undefined);
            setAssignGoal(false);
            setError('');
          }} /> : <div className="study-plan-new-source">
          {kind === 'task' ? <>
            <SearchableSelect label="所属主题" placeholder="搜索或选择主题" value={task.parentSkillId}
              onChange={(parentSkillId) => setTask((current) => ({ ...current, parentSkillId }))}
              options={topics.map(({ id, name, category, description }) => ({ id, label: name, fields: [category, description] }))} />
            <TaskFields title={task.title} description={task.description}
              onTitle={(title) => setTask((current) => ({ ...current, title }))}
              onDescription={(description) => setTask((current) => ({ ...current, description }))} />
          </> : <GrowthExerciseFields value={exercise} onChange={(fields) => setExercise((current) => ({ ...current, ...fields }))}
            customDomain={customDomain} onCustomDomainChange={setCustomDomain} />}
        </div>}
      </>}
      <div className="study-plan-editor-schedule">
        <div className="study-plan-field">
          <label htmlFor={dateFieldId}>日期</label>
          <DatePicker id={dateFieldId} value={fields.date}
            onChange={(next) => {
              change({ date: next });
              setLogLink(undefined);
              setAssignGoal(false);
            }} />
        </div>
        <label className="study-plan-field">时段
          <select className="workspace-input" value={fields.period}
            onChange={(event) => change({ period: event.target.value as StudyPeriod })}>
            {STUDY_PERIODS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label className="study-plan-field">优先级
          <select className="workspace-input" value={fields.priority}
            onChange={(event) => change({ priority: event.target.value as StudyPriority })}>
            {STUDY_PRIORITIES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      </div>
      <label className="study-plan-field">备注（可选）
        <textarea className="workspace-input" rows={3} value={fields.note}
          onChange={(event) => change({ note: event.target.value })} />
      </label>
      {showLogOption && <div className="study-plan-editor-option">
        <label><input type="checkbox" checked={logLink?.linked ?? linkAlreadyExists}
          disabled={!canLink && !logLink} onChange={(event) => {
            const linked = event.target.checked;
            setLogLink(log && linked !== linkAlreadyExists ? { id: log.id, linked } : undefined);
          }} /> 关联当日日志</label>
        <small className="study-plan-muted">{linkAlreadyExists && !logLink ? '已关联'
          : !log ? '所选日期暂无日志。' : undefined}</small>
      </div>}
      {canSetGoal && <div className="study-plan-editor-option">
        <label><input type="checkbox" checked={assignGoal} disabled={running && !assignGoal}
          onChange={(event) => setAssignGoal(event.target.checked)} /> {kind === 'task' ? '设为目标' : '用作练习参考'}</label>
        {running && <small className="study-plan-muted">暂停计时后可切换学习目标。</small>}
      </div>}
      {duplicate && <p className="study-plan-muted" role="status">该日期和时段已有这项安排。</p>}
      {(error || storageError) && <p className="study-plan-error" role="alert">{error || storageError}</p>}
      <div className="code-actions detail-actions study-plan-editor-actions">
        <button className="note-button" type="submit" disabled={!valid}>保存安排</button>
        <button className="workspace-button" type="button" onClick={() => onClose()}>取消</button>
      </div>
  </form>;
}
