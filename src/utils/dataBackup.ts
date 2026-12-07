import { IMAGE_PREFIX, referencedImageIds } from './imageStorage';
import type { StoredImage } from './imageStorage';
import { isCalendarDate, LEGACY_LOG_PREFIX, STORAGE_KEYS } from './storage';
import type { GrowthData, LearningTask, StoredKnowledgeData, StudyLog, StudyLogSection, TrashedStudyLog } from '../types';
import { isTrashedLog, logSectionContent } from './studyLogs';
import type { StoredStudyLog } from './studyLogs';
import type { StoredProjectCodeData } from '../types/projectCode';
import { emptyKnowledge, validateKnowledge } from './knowledge';
import { emptyGrowth, validateGrowth } from './growth';
import { emptyProjectCode, validateProjectCode } from './projectCode';
import { readBackupAssets, replaceBackupAssets } from './projectCodeStorage';
import { validateSkillTree } from './skillPathStorage';
import type { SkillTreeStorage } from './skillPathStorage';
import { readStudyPlan, validateStudyPlan } from './studyPlan';
import type { StudyPlanItem } from './studyPlan';

interface BackupImage { id: string; name: string; type: string; base64: string }
interface BackupData {
  studyLogs: StudyLog[];
  trashedLogs: TrashedStudyLog[];
  tasks: LearningTask[];
  studyPlan?: StudyPlanItem[];
  skillTree: SkillTreeStorage | null;
  currentGoal: Record<string, unknown> | null;
  streak: Record<string, unknown> | null;
  settings: Record<string, unknown> | null;
  pomodoroToday: Record<string, unknown> | null;
  knowledge: StoredKnowledgeData;
  growth: GrowthData;
  projectCode: StoredProjectCodeData;
}
export interface BackupFile {
  format: 'learning-assistant-backup';
  version: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
  exportedAt: string;
  data: BackupData;
  images: BackupImage[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function strings(value: unknown): value is string[] { return Array.isArray(value) && value.every((item) => typeof item === 'string'); }
function number(value: unknown): value is number { return typeof value === 'number' && Number.isFinite(value) && value >= 0; }
function validSections(sections: unknown, content: string): boolean {
  if (sections === undefined) return true;
  return Array.isArray(sections) && sections.every((section): section is StudyLogSection => isRecord(section)
    && typeof section.id === 'string' && Boolean(section.id.trim()) && typeof section.title === 'string' && Boolean(section.title.trim())
    && typeof section.content === 'string' && number(section.updatedAt))
    && new Set(sections.map(({ id }) => id)).size === sections.length && logSectionContent(sections) === content;
}
function isLog(value: unknown): value is StoredStudyLog {
  return isRecord(value) && typeof value.id === 'string' && isCalendarDate(value.date) && number(value.duration)
    && typeof value.content === 'string' && validSections(value.sections, value.content) && strings(value.tags) && strings(value.knowledgePoints)
    && (value.taskIds === undefined || strings(value.taskIds) && new Set(value.taskIds).size === value.taskIds.length)
    && number(value.createdAt) && number(value.updatedAt) && (value.deletedAt === undefined || number(value.deletedAt));
}
function isTask(value: unknown): value is LearningTask {
  return isRecord(value) && typeof value.id === 'string' && typeof value.parentSkillId === 'string'
    && typeof value.title === 'string' && typeof value.description === 'string' && typeof value.completed === 'boolean'
    && number(value.createdAt) && number(value.updatedAt);
}
function optionalRecord(value: unknown): Record<string, unknown> | null {
  if (value === null || value === undefined) return null;
  if (!isRecord(value)) throw new Error('备份中的设置或进度格式不正确。');
  return value;
}

export function parseBackup(value: unknown): BackupFile {
  if (!isRecord(value) || value.format !== 'learning-assistant-backup'
    || (value.version !== 1 && value.version !== 2 && value.version !== 3 && value.version !== 4
      && value.version !== 5 && value.version !== 6 && value.version !== 7 && value.version !== 8
      && value.version !== 9 && value.version !== 10 && value.version !== 11)
    || typeof value.exportedAt !== 'string' || !Number.isFinite(Date.parse(value.exportedAt)) || !isRecord(value.data)) {
    throw new Error('无法识别该备份，请选择由学习助手导出的 JSON 文件。');
  }
  const raw = value.data;
  const trashedLogs = value.version >= 6 ? raw.trashedLogs : [];
  if (!Array.isArray(raw.studyLogs) || !raw.studyLogs.every((log) => isLog(log) && !isTrashedLog(log))
    || !Array.isArray(trashedLogs) || !trashedLogs.every((log): log is TrashedStudyLog => isLog(log) && isTrashedLog(log))
    || !Array.isArray(raw.tasks) || !raw.tasks.every(isTask)) {
    throw new Error('学习记录或任务字段不完整，未修改本地数据。');
  }
  const studyLogs: StudyLog[] = raw.studyLogs;
  const tasks: LearningTask[] = raw.tasks;
  const studyPlan = value.version >= 11 ? validateStudyPlan(raw.studyPlan) : undefined;
  const allLogs = [...studyLogs, ...trashedLogs];
  const logIds = new Set(allLogs.map((log) => log.id));
  const knowledge = value.version >= 3 ? validateKnowledge(raw.knowledge, logIds) : emptyKnowledge();
  const growth = value.version >= 4 ? validateGrowth(raw.growth) : emptyGrowth();
  const projectCode = value.version >= 5 ? validateProjectCode(raw.projectCode) : emptyProjectCode();
  const taskIds = new Set(tasks.map((task) => task.id));
  if (new Set(studyLogs.map((log) => log.date)).size !== studyLogs.length
    || logIds.size !== allLogs.length
    || taskIds.size !== tasks.length) throw new Error('备份存在重复记录，无法恢复。');
  if (allLogs.some((log) => log.taskIds?.some((id) => !taskIds.has(id)))) {
    throw new Error('备份中的学习日志关联了不存在的任务，未修改本地数据。');
  }
  const skillTree = raw.skillTree == null ? null : validateSkillTree(raw.skillTree);
  const currentGoal = optionalRecord(raw.currentGoal);
  if (currentGoal && !(
    currentGoal.version === 1 && (currentGoal.skillId === null || typeof currentGoal.skillId === 'string')
    || currentGoal.version === 2 && (currentGoal.goal === null || isRecord(currentGoal.goal)
      && ['skill', 'task', 'practice', 'growth-card'].includes(String(currentGoal.goal.type))
      && typeof currentGoal.goal.id === 'string' && typeof currentGoal.goal.label === 'string'
      && (currentGoal.goal.planItemId === undefined || (typeof currentGoal.goal.planItemId === 'string' && Boolean(currentGoal.goal.planItemId.trim()))))
  )) throw new Error('学习目标或练习参考格式不正确。');
  const streak = optionalRecord(raw.streak);
  if (streak && (!number(streak.currentStreak) || !number(streak.longestStreak) || !number(streak.totalDays)
    || !(streak.lastStudyDate === null || isCalendarDate(streak.lastStudyDate)))) throw new Error('打卡记录格式不正确。');
  const images: BackupImage[] = [];
  if (value.version >= 2) {
    if (!Array.isArray(value.images)) throw new Error('备份缺少图片数据。');
    for (const image of value.images) {
      if (!isRecord(image) || typeof image.id !== 'string' || typeof image.name !== 'string'
        || !['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(String(image.type)) || typeof image.base64 !== 'string') {
        throw new Error('图片数据格式不正确。');
      }
      try { atob(image.base64); } catch { throw new Error('图片内容损坏，未修改本地数据。'); }
      images.push({ id: image.id, name: image.name, type: String(image.type), base64: image.base64 });
    }
  }
  const ids = new Set(images.map((image) => image.id));
  if (ids.size !== images.length) throw new Error('图片 ID 重复，无法恢复。');
  for (const { content } of [...allLogs, ...knowledge.entries, ...knowledge.trash.entries]) {
    for (const id of referencedImageIds(content)) {
      if (!ids.has(id)) throw new Error(`备份缺少记录引用的图片：${id}`);
    }
  }
  return {
    format: 'learning-assistant-backup', version: value.version, exportedAt: value.exportedAt,
    data: { studyLogs, trashedLogs, tasks, studyPlan, skillTree, currentGoal, streak, settings: optionalRecord(raw.settings), pomodoroToday: optionalRecord(raw.pomodoroToday), knowledge, growth, projectCode }, images,
  };
}

function encodeImage(image: StoredImage): Promise<BackupImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ id: image.id, name: image.name, type: image.blob.type, base64: String(reader.result).split(',')[1] });
    reader.onerror = () => reject(new Error(`读取图片 ${image.name} 失败。`));
    reader.readAsDataURL(image.blob);
  });
}

export async function createBackup(): Promise<BackupFile> {
  const raw: Record<string, unknown> = {};
  for (const [name, key] of Object.entries({
    studyLogs: STORAGE_KEYS.STUDY_LOGS, tasks: STORAGE_KEYS.TASKS, skillTree: STORAGE_KEYS.SKILL_TREE,
    currentGoal: STORAGE_KEYS.CURRENT_GOAL, streak: STORAGE_KEYS.STREAK, settings: STORAGE_KEYS.SETTINGS, pomodoroToday: STORAGE_KEYS.POMODORO_TODAY,
    knowledge: STORAGE_KEYS.KNOWLEDGE,
    growth: STORAGE_KEYS.GROWTH,
  })) {
    const item = localStorage.getItem(key);
    try { raw[name] = item === null ? null : JSON.parse(item); }
    catch { throw new Error(`无法读取 ${name}，请保留现有数据并联系开发者。`); }
  }
  const stored = raw.studyLogs ?? [];
  if (!Array.isArray(stored) || !stored.every(isLog)) throw new Error('学习日志格式不正确。');
  raw.studyLogs = stored.filter((log) => !isTrashedLog(log));
  raw.trashedLogs = stored.filter(isTrashedLog);
  raw.tasks ??= [];
  raw.knowledge ??= emptyKnowledge();
  raw.growth ??= emptyGrowth();
  const studyPlan = readStudyPlan();
  if (studyPlan.length) raw.studyPlan = studyPlan;
  const assets = await readBackupAssets();
  raw.projectCode = assets.projectCode;
  const images = await Promise.all(assets.images.map(encodeImage));
  const version = studyPlan.length ? 11 : stored.some((log) => log.sections !== undefined) ? 10 : 9;
  return parseBackup({ format: 'learning-assistant-backup', version, exportedAt: new Date().toISOString(), data: raw, images });
}

export async function restoreBackup(backup: BackupFile): Promise<void> {
  // 再次校验后，先解码并准备数据；任何失败均不触发页面刷新。
  const checked = parseBackup(backup);
  const images: StoredImage[] = checked.images.map((image) => ({
    id: image.id, name: image.name,
    blob: new Blob([Uint8Array.from(atob(image.base64), (character) => character.charCodeAt(0))], { type: image.type }),
  }));
  const mappings: Array<[string, unknown]> = [
    [STORAGE_KEYS.STUDY_LOGS, [...checked.data.studyLogs, ...checked.data.trashedLogs]], [STORAGE_KEYS.TASKS, checked.data.tasks],
    [STORAGE_KEYS.STUDY_PLAN, checked.data.studyPlan ?? null],
    [STORAGE_KEYS.SKILL_TREE, checked.data.skillTree], [STORAGE_KEYS.CURRENT_GOAL, checked.data.currentGoal],
    [STORAGE_KEYS.STREAK, checked.data.streak], [STORAGE_KEYS.SETTINGS, checked.data.settings], [STORAGE_KEYS.POMODORO_TODAY, checked.data.pomodoroToday],
    [STORAGE_KEYS.KNOWLEDGE, checked.data.knowledge],
    [STORAGE_KEYS.GROWTH, checked.data.growth],
  ];
  // 避免旧版按日调试键在刷新后重新迁移出不属于这份备份的记录。
  const keys = [...mappings.map(([key]) => key), ...Object.keys(localStorage).filter((key) => key.startsWith(LEGACY_LOG_PREFIX))];
  const previous = keys.map((key) => [key, localStorage.getItem(key)] as const);
  try {
    keys.forEach((key) => localStorage.removeItem(key));
    mappings.forEach(([key, value]) => { if (value !== null) localStorage.setItem(key, JSON.stringify(value)); });
    // 图片和项目代码在同一次事务里替换，失败时两者均回退。
    await replaceBackupAssets(images, checked.data.projectCode);
  } catch (error) {
    keys.forEach((key) => localStorage.removeItem(key));
    previous.forEach(([key, value]) => { if (value !== null) localStorage.setItem(key, value); });
    throw new Error(`恢复失败，已回退原数据：${error instanceof Error ? error.message : '浏览器存储异常'}`);
  }
}

export { IMAGE_PREFIX };
