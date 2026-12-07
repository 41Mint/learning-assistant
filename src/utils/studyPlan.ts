import { isCalendarDate, STORAGE_KEYS } from './storage';

export const STUDY_PERIODS = [
  { id: 'morning', label: '上午' },
  { id: 'afternoon', label: '下午' },
  { id: 'evening', label: '晚上' },
] as const;

export type StudyPeriod = typeof STUDY_PERIODS[number]['id'];

export const STUDY_PRIORITIES = [
  { id: 'high', label: '高' },
  { id: 'normal', label: '普通' },
  { id: 'low', label: '低' },
] as const;

export type StudyPriority = typeof STUDY_PRIORITIES[number]['id'];

export interface StudyPlanTarget {
  type: 'task' | 'growth-card';
  id: string;
  label: string;
}

export interface StudyPlanFields {
  date: string;
  period: StudyPeriod;
  note?: string;
  priority?: StudyPriority;
}

export interface StudyPlanItem extends StudyPlanFields {
  id: string;
  target: StudyPlanTarget;
  completed?: boolean;
}

export function studyPlanPriorityIndex(item: StudyPlanItem) {
  return STUDY_PRIORITIES.findIndex(({ id }) => id === (item.priority ?? 'normal'));
}

export function orderStudyPlanItems(items: readonly StudyPlanItem[]): StudyPlanItem[] {
  return STUDY_PERIODS.flatMap(({ id }) => items.filter(({ period }) => period === id)
    .sort((first, second) => studyPlanPriorityIndex(first) - studyPlanPriorityIndex(second)));
}

function nonempty(value: unknown): value is string {
  return typeof value === 'string' && Boolean(value.trim());
}

function isPlanTarget(value: unknown): value is StudyPlanTarget {
  if (typeof value !== 'object' || value === null || !('type' in value)) return false;
  return (value.type === 'task' || value.type === 'growth-card')
    && 'id' in value && nonempty(value.id) && 'label' in value && nonempty(value.label);
}

function isPlanItem(value: unknown): value is StudyPlanItem {
  return typeof value === 'object' && value !== null
    && 'id' in value && nonempty(value.id)
    && 'date' in value && isCalendarDate(value.date)
    && 'period' in value && STUDY_PERIODS.some(({ id }) => id === value.period)
    && (!('note' in value) || value.note === undefined || typeof value.note === 'string')
    && (!('priority' in value) || value.priority === undefined || STUDY_PRIORITIES.some(({ id }) => id === value.priority))
    && (!('completed' in value) || value.completed === undefined || typeof value.completed === 'boolean')
    && 'target' in value && isPlanTarget(value.target);
}

export function planTargetKey({ type, id }: Pick<StudyPlanTarget, 'type' | 'id'>): string {
  return type + ':' + id;
}

function slotKey({ date, period, target }: StudyPlanItem): string {
  return date + ':' + period + ':' + planTargetKey(target);
}

export function validateStudyPlan(value: unknown): StudyPlanItem[] {
  if (!Array.isArray(value) || !value.every(isPlanItem)) throw new Error('学习安排的日期、时段或条目格式不正确。');
  if (new Set(value.map(({ id }) => id)).size !== value.length || new Set(value.map(slotKey)).size !== value.length) {
    throw new Error('同一时段已有这项安排。');
  }
  return value;
}

export function readStudyPlan(): StudyPlanItem[] {
  const raw = localStorage.getItem(STORAGE_KEYS.STUDY_PLAN);
  return raw === null ? [] : validateStudyPlan(JSON.parse(raw));
}
