import { create } from 'zustand';
import type { GrowthData, LearningTask, SavedExercise } from '../types';
import { growthExercises } from '../utils/growth';
import { generateId, getTodayDate, STORAGE_KEYS, writeStorageItems } from '../utils/storage';
import { isTrashedLog, logsWithTaskLinks, readStoredLogs } from '../utils/studyLogs';
import type { StoredStudyLog } from '../utils/studyLogs';
import { planTargetKey, readStudyPlan, validateStudyPlan } from '../utils/studyPlan';
import type { StudyPeriod, StudyPlanFields, StudyPlanItem, StudyPlanTarget } from '../utils/studyPlan';
import { useCurrentGoalStore } from './currentGoalStore';
import { prepareExerciseEdit, readGrowth, useGrowthStore } from './growthStore';
import { usePomodoroStore } from './pomodoroStore';
import { useStudyLogStore } from './studyLogStore';
import { prepareTaskCreation, readCurrentTasks, useTaskStore } from './taskStore';
import type { TaskDraft } from './taskStore';

export type ExerciseDraft = Omit<SavedExercise, 'id' | 'sources'>;
export type StudyPlanSource = { target: StudyPlanTarget } | { task: TaskDraft } | { exercise: ExerciseDraft };
type StudyPlanSave = {
  fields: StudyPlanFields;
  logLink?: { id: string; linked: boolean };
  setGoal?: boolean;
} & ({ item: StudyPlanItem; source?: never } | { item?: never; source: StudyPlanSource });

interface StudyPlanStore {
  items: StudyPlanItem[];
  error: string;
  loadPlan: () => void;
  saveItem: (request: StudyPlanSave) => StudyPlanItem;
  moveItem: (item: StudyPlanItem, period: StudyPeriod) => void;
  removeItem: (item: StudyPlanItem) => void;
}

function findItem(items: StudyPlanItem[], expected: StudyPlanItem): StudyPlanItem {
  const item = items.find(({ id }) => id === expected.id);
  if (!item || item.date !== expected.date || item.period !== expected.period
    || item.note !== expected.note || item.priority !== expected.priority
    || planTargetKey(item.target) !== planTargetKey(expected.target) || item.target.label !== expected.target.label) {
    throw new Error('这项安排已更新，请核对后再试。');
  }
  return item;
}

function cleanFields(fields: StudyPlanFields): StudyPlanFields {
  return { ...fields, note: fields.note?.trim() || undefined, priority: fields.priority ?? 'normal' };
}

interface PreparedSource {
  target: StudyPlanTarget;
  newTasks?: LearningTask[];
  newExercise?: SavedExercise;
}

function prepareSource(selection: StudyPlanSource, allowCompleted: boolean): PreparedSource {
  if ('task' in selection) {
    const { task, tasks } = prepareTaskCreation(selection.task);
    return { target: { type: 'task', id: task.id, label: task.title }, newTasks: tasks };
  }
  if ('exercise' in selection) {
    const exercise: SavedExercise = {
      ...selection.exercise, id: generateId(), title: selection.exercise.title.trim(),
      action: selection.exercise.action.trim(), done: selection.exercise.done.trim(),
      sources: { logIds: [], entryIds: [], codeVersionIds: [] },
    };
    return { target: { type: 'growth-card', id: exercise.id, label: exercise.title }, newExercise: exercise };
  }
  const { target } = selection;
  if (target.type === 'task') {
    const task = readCurrentTasks().find(({ id }) => id === target.id);
    if (!task || (task.completed && !allowCompleted)) throw new Error('这项任务已完成或不可用，请重新选择。');
    return { target: { ...target, label: task.title } };
  }
  const growth = readGrowth();
  const outcome = growth.outcomes.find(({ id }) => id === target.id);
  const exercise = outcome ? undefined : growthExercises(growth).find(({ id }) => id === target.id);
  const label = exercise?.title ?? (allowCompleted ? outcome?.title : undefined);
  if (!label) throw new Error('这张练习卡片已不可用，请重新选择。');
  return { target: { ...target, label } };
}

interface StudyPlanChanges {
  tasks?: LearningTask[];
  growth?: GrowthData;
  logs?: StoredStudyLog[];
  goal?: StudyPlanTarget;
}

function planChanges({ target, newTasks, newExercise }: PreparedSource, { logLink, fields, setGoal }: StudyPlanSave): StudyPlanChanges {
  const changes: StudyPlanChanges = { tasks: newTasks, goal: setGoal ? target : undefined };
  if (logLink) {
    if (target.type !== 'task') throw new Error('任务安排支持关联当日日志。');
    const log = readStoredLogs().find((entry) => entry.id === logLink.id && entry.date === fields.date && !isTrashedLog(entry));
    if (!log) throw new Error('这一天的日志已变更，请重新选择关联。');
    const previous = log.taskIds ?? [];
    const next = logLink.linked ? [...previous, target.id] : previous.filter((id) => id !== target.id);
    const validIds = new Set((newTasks ?? readCurrentTasks()).map(({ id }) => id));
    changes.logs = logsWithTaskLinks(log.id, next, previous, validIds);
  }
  if (newExercise) changes.growth = prepareExerciseEdit(newExercise);
  return changes;
}

export const useStudyPlanStore = create<StudyPlanStore>((set) => {
  const save = (items: StudyPlanItem[], { tasks, growth, logs, goal }: StudyPlanChanges = {}) => {
    validateStudyPlan(items);
    const writes: [string, unknown][] = [];
    if (tasks) writes.push([STORAGE_KEYS.TASKS, tasks]);
    if (growth) writes.push([STORAGE_KEYS.GROWTH, growth]);
    if (logs) writes.push([STORAGE_KEYS.STUDY_LOGS, logs]);
    if (goal) writes.push([STORAGE_KEYS.CURRENT_GOAL, { version: 2, goal }]);
    writes.push([STORAGE_KEYS.STUDY_PLAN, items]);
    try {
      writeStorageItems(writes);
    } catch {
      throw new Error('学习安排保存失败，请检查浏览器存储后重试。');
    }
    if (tasks) useTaskStore.setState({ tasks });
    if (growth) useGrowthStore.setState({ ...growth, cardOrder: growth.cardOrder, boardOrder: growth.boardOrder,
      arrangementHistory: { undo: [], redo: [] } });
    if (logs) useStudyLogStore.getState().loadLogs();
    if (goal) useCurrentGoalStore.setState({ goal, isLoaded: true });
    set({ items, error: '' });
  };
  return {
    items: [],
    error: '',
    loadPlan: () => {
      try {
        set({ items: readStudyPlan(), error: '' });
      } catch {
        set({ error: '学习安排读取失败，浏览器中的原始数据已保留。' });
      }
    },
    saveItem: (request) => {
      const items = readStudyPlan();
      const original = request.item && findItem(items, request.item);
      if (request.setGoal && (request.fields.date !== getTodayDate() || usePomodoroStore.getState().isRunning)) {
        throw new Error('暂停计时后可将今天的安排设为学习目标。');
      }
      const source = request.item ? { target: request.item.target } : request.source;
      const prepared = original && !request.logLink && !request.setGoal ? { target: original.target }
        : prepareSource(source, Boolean(original && (!request.setGoal || original.target.type === 'growth-card')));
      const item = { ...cleanFields(request.fields), id: original?.id ?? generateId(), target: original?.target ?? prepared.target };
      const next = original ? items.map((candidate) => candidate.id === item.id ? item : candidate) : [...items, item];
      save(next, planChanges(prepared, request));
      return item;
    },
    moveItem: (expected, period) => {
      const items = readStudyPlan();
      const item = findItem(items, expected);
      if (item.period === period) return;
      save(items.map((candidate) => candidate.id === item.id ? { ...item, period } : candidate));
    },
    removeItem: (expected) => {
      const items = readStudyPlan();
      const item = findItem(items, expected);
      save(items.filter(({ id }) => id !== item.id));
    },
  };
});
