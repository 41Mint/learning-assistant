import { create } from 'zustand';
import { STORAGE_KEYS, LEGACY_LOG_PREFIX, generateId, getTodayDate, isCalendarDate } from '../utils/storage';
import { createTodayLogDraft, defaultSectionTitle, getLogSections, isEmptyLogContent, isTrashedLog, logSectionContent, logsWithTaskLinks, readStoredLogs } from '../utils/studyLogs';
import type { SectionInput, StoredStudyLog } from '../utils/studyLogs';
import type { LearningTask, StudyLog, StudyLogSection, TrashedStudyLog } from '../types';

function migrateLegacyLogs(logs: StoredStudyLog[]): StoredStudyLog[] {
  const knownDates = new Set(logs.map((log) => log.date));
  const migratedLogs: StudyLog[] = [];

  Object.keys(localStorage)
    .filter((key) => key.startsWith(LEGACY_LOG_PREFIX))
    .forEach((key) => {
      const date = key.slice(LEGACY_LOG_PREFIX.length);
      if (knownDates.has(date)) return;

      try {
        const legacyLog = JSON.parse(localStorage.getItem(key) || '{}') as { duration?: unknown; content?: unknown };
        if (typeof legacyLog.duration !== 'number') return;

        const now = Date.now();
        migratedLogs.push({
          id: generateId(),
          date,
          duration: legacyLog.duration,
          content: typeof legacyLog.content === 'string' ? legacyLog.content : '',
          tags: [],
          knowledgePoints: [],
          createdAt: now,
          updatedAt: now,
        });
        knownDates.add(date);
      } catch {
        // 忽略无法解析的旧调试数据，避免影响正式学习日志加载。
      }
    });

  return migratedLogs.length > 0 ? [...logs, ...migratedLogs] : logs;
}

function splitLogs(stored: StoredStudyLog[]) {
  const logs = stored.filter((log) => !isTrashedLog(log));
  return { logs, trashedLogs: stored.filter(isTrashedLog), currentLog: logs.find(({ date }) => date === getTodayDate()) ?? null };
}

function saveStoredLogs(stored: StoredStudyLog[]) {
  localStorage.setItem(STORAGE_KEYS.STUDY_LOGS, JSON.stringify(stored));
  return { ...splitLogs(stored), error: '' };
}

function persistLog(stored: StoredStudyLog[], log: StudyLog) {
  const previous = stored.find(({ id }) => id === log.id);
  if (previous && isTrashedLog(previous)) throw new Error('日志已在回收站，请先恢复再保存。');
  if (stored.some((item) => item.id !== log.id && item.date === log.date && !isTrashedLog(item))) {
    throw new Error('这一天已有学习日志，请重新打开后再保存。');
  }
  // Task links are edited independently while a note draft may still be open.
  const updated = { ...log, taskIds: previous?.taskIds, updatedAt: Date.now() };
  return saveStoredLogs(previous ? stored.map((item) => item.id === log.id ? updated : item) : [...stored, updated]);
}

function checkOriginalSection(current: StudyLogSection | undefined, original: StudyLogSection) {
  // A metadata-only edit can change a legacy log's timestamp without changing its section.
  if (!current || current.id !== original.id || current.content !== original.content || current.title !== original.title) {
    throw new Error('这一小节已被修改或删除。请先复制本次草稿，再重新打开小节核对。');
  }
}

interface StudyLogStore {
  logs: StudyLog[];
  trashedLogs: TrashedStudyLog[];
  error: string;
  currentLog: StudyLog | null;

  // 加载所有日志
  loadLogs: () => void;

  // 获取今天的日志（如果不存在则创建）
  getTodayLog: () => StudyLog;

  // 保存日志
  saveLog: (log: StudyLog) => void;
  saveLogSection: (log: StudyLog, section: SectionInput, original?: StudyLogSection, addedTags?: string[]) => void;
  removeLogSection: (logId: string, original: StudyLogSection) => void;
  trashLog: (id: string) => void;
  restoreLog: (id: string, date: string) => void;
  appendToDate: (date: string, content: string) => void;
  updateLogContent: (id: string, content: string, originalContent?: string, addedTags?: string[]) => void;
  setLogTasks: (id: string, taskIds: string[], previousTaskIds: readonly string[]) => void;

  // 更新当前日志内容
  updateContent: (content: string) => void;

  // 添加标签
  addTag: (tag: string) => void;
  changeTag: (logId: string, tag: string, add: boolean) => void;
  renameTag: (logId: string, previous: string, value: string) => void;

  // 删除标签
  removeTag: (tag: string) => void;

  // 添加知识点
  addKnowledgePoint: (point: string) => void;

  // 删除知识点
  removeKnowledgePoint: (point: string) => void;

  // 增加学习时长（分钟）
  addDuration: (minutes: number, contextTag?: string) => void;

  // 获取指定日期的日志
  getLogByDate: (date: string) => StudyLog | undefined;
}

export function storedStudyLogIds({ logs, trashedLogs }: Pick<StudyLogStore, 'logs' | 'trashedLogs'>): Set<string> {
  return new Set([...logs, ...trashedLogs].map(({ id }) => id));
}

export const useStudyLogStore = create<StudyLogStore>((set, get) => ({
  logs: [],
  trashedLogs: [],
  error: '',
  currentLog: null,

  loadLogs: () => {
    try {
      const logs = readStoredLogs();
      const migratedLogs = migrateLegacyLogs(logs);
      if (migratedLogs !== logs) set(saveStoredLogs(migratedLogs));
      else set({ ...splitLogs(logs), error: '' });
    } catch {
      set({ error: '学习日志读取失败。请先保留现有数据，再检查浏览器存储。' });
    }
  },

  getTodayLog: () => {
    const state = splitLogs(readStoredLogs());
    let log = state.currentLog;
    if (log) {
      set({ ...state, error: '' });
    } else {
      log = createTodayLogDraft();

      try { get().saveLog(log); return get().currentLog!; }
      catch (error) {
        set({ error: '无法创建今日日志，请检查浏览器存储后重试。' });
        throw error;
      }
    }

    return log;
  },

  saveLog: (log: StudyLog) => {
    const stored = readStoredLogs();
    const previous = stored.find(({ id }) => id === log.id);
    if (previous && previous.updatedAt !== log.updatedAt && previous.content !== log.content) {
      throw new Error('这篇正文已有新的保存内容，请重新打开后再保存。');
    }
    if (previous?.sections && previous.content !== log.content) {
      if (previous.sections.length > 1) throw new Error('这篇日志包含多个小节，请打开对应小节编辑。');
      const first = previous.sections[0];
      const sections = isEmptyLogContent(log.content, log.date) ? [] : [{
        id: first?.id ?? log.id, title: first?.title ?? defaultSectionTitle(log.content, log.date, 0),
        content: log.content, updatedAt: Date.now(),
      }];
      set(persistLog(stored, { ...log, sections, content: logSectionContent(sections) }));
    } else {
      set(persistLog(stored, previous?.sections ? { ...log, sections: previous.sections } : log));
    }
  },

  saveLogSection: (snapshot, input, original, addedTags = []) => {
    if (!input.id || !input.content.trim()) throw new Error('请填写小节内容。');
    const stored = readStoredLogs();
    const previous = stored.find(({ id }) => id === snapshot.id);
    if (previous && isTrashedLog(previous)) throw new Error('日志已在回收站，请先恢复再保存。');
    if (!previous && (original || getLogSections(snapshot).length)) throw new Error('日志已不存在，请重新打开后再保存。');
    if (previous && previous.date !== snapshot.date) throw new Error('日志日期已变更，请重新打开后再保存。');
    const log = previous ?? snapshot;
    const sections = getLogSections(log);
    const index = sections.findIndex(({ id }) => id === input.id);
    if (original) checkOriginalSection(sections[index], original);
    else if (index >= 0) throw new Error('这一小节已经保存，请重新打开后再编辑。');
    const title = input.title.trim() || defaultSectionTitle(input.content, log.date, index < 0 ? sections.length : index, sections.filter(({ id }) => id !== input.id));
    const current = sections[index];
    const unchanged = current?.title === title && current.content === input.content;
    const tags = [...new Set([...log.tags, ...addedTags])];
    if (unchanged && tags.length === log.tags.length) return;
    const section = { ...input, title, updatedAt: unchanged ? current.updatedAt : Date.now() };
    const next = index < 0 ? [...sections, section] : sections.map((item) => item.id === input.id ? section : item);
    set(persistLog(stored, { ...log, tags, sections: next, content: logSectionContent(next) }));
  },

  removeLogSection: (logId, original) => {
    const stored = readStoredLogs();
    const log = stored.find((item) => item.id === logId && !isTrashedLog(item));
    if (!log) throw new Error('日志已不存在，请重新打开后再试。');
    const sections = getLogSections(log);
    checkOriginalSection(sections.find(({ id }) => id === original.id), original);
    const next = sections.filter(({ id }) => id !== original.id);
    set(persistLog(stored, { ...log, sections: next, content: logSectionContent(next) }));
  },

  trashLog: (id) => {
    const stored = readStoredLogs();
    const log = stored.find((item) => item.id === id && !isTrashedLog(item));
    if (!log) throw new Error('这篇日志已不在学习记录中。');
    set(saveStoredLogs(stored.map((item) => item.id === id ? { ...log, deletedAt: Date.now() } : item)));
  },

  restoreLog: (id, date) => {
    if (!isCalendarDate(date)) throw new Error('请选择一个有效的日期。');
    const stored = readStoredLogs();
    const trashed = stored.find((item) => item.id === id && isTrashedLog(item));
    if (!trashed) throw new Error('这篇日志已不在回收站。');
    if (stored.some((item) => item.date === date && !isTrashedLog(item))) {
      throw new Error('该日期已有学习记录，请选择一个空日期。');
    }
    const { deletedAt: _, ...log } = trashed;
    set(saveStoredLogs(stored.map((item) => item.id === id ? { ...log, date } : item)));
  },

  appendToDate: (date, content) => {
    const existing = readStoredLogs().find((log) => log.date === date && !isTrashedLog(log));
    const log = existing ?? createTodayLogDraft(date);
    if (!log.sections && isEmptyLogContent(log.content, date)) get().saveLog({ ...log, content });
    else get().saveLogSection(log, { id: generateId(), title: '', content });
  },

  updateLogContent: (id, content, originalContent, addedTags) => {
    const log = readStoredLogs().find((candidate) => candidate.id === id && !isTrashedLog(candidate));
    if (!log) throw new Error('这条记录不存在，请重新打开后再编辑。');
    if (originalContent !== undefined && log.content !== originalContent) {
      throw new Error('这篇正文已有新的保存内容。请先复制本次草稿，再重新打开记录核对。');
    }
    const tags = addedTags?.length ? [...new Set([...log.tags, ...addedTags])] : log.tags;
    get().saveLog({ ...log, content, tags });
  },

  setLogTasks: (id, taskIds, previousTaskIds) => {
    const tasks: LearningTask[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.TASKS) ?? '[]');
    const logs = logsWithTaskLinks(id, taskIds, previousTaskIds, new Set(tasks.map((task) => task.id)));
    if (logs) set(saveStoredLogs(logs));
  },

  updateContent: (content: string) => {
    const currentLog = get().currentLog;
    if (currentLog) get().updateLogContent(currentLog.id, content, currentLog.content);
  },

  changeTag: (logId, tag, add) => {
    const log = readStoredLogs().find((candidate) => candidate.id === logId && !isTrashedLog(candidate));
    if (!log) throw new Error('这条记录不存在，请刷新后重试。');
    const label = add ? tag.trim() : tag;
    if ((add && !label) || log.tags.includes(label) === add) return;
    const tags = add ? [...log.tags, label] : log.tags.filter((item) => item !== label);
    get().saveLog({ ...log, tags });
  },

  renameTag: (logId, previous, value) => {
    const log = readStoredLogs().find((candidate) => candidate.id === logId && !isTrashedLog(candidate));
    if (!log?.tags.includes(previous)) throw new Error('原标签已不存在，请重新打开日志。');
    const tag = value.trim();
    if (tag === previous) return;
    if (!tag || log.tags.includes(tag)) throw new Error('标签不能为空，也不能与已有标签重复。');
    get().saveLog({ ...log, tags: log.tags.map((item) => item === previous ? tag : item) });
  },

  addTag: (tag) => {
    const currentLog = get().currentLog;
    if (currentLog) get().changeTag(currentLog.id, tag, true);
  },

  removeTag: (tag) => {
    const currentLog = get().currentLog;
    if (currentLog) get().changeTag(currentLog.id, tag, false);
  },

  addKnowledgePoint: (point: string) => {
    const currentLog = get().currentLog;
    if (currentLog && !currentLog.knowledgePoints.includes(point)) {
      get().saveLog({
        ...currentLog,
        knowledgePoints: [...currentLog.knowledgePoints, point],
      });
    }
  },

  removeKnowledgePoint: (point: string) => {
    const currentLog = get().currentLog;
    if (currentLog) {
      get().saveLog({
        ...currentLog,
        knowledgePoints: currentLog.knowledgePoints.filter(p => p !== point),
      });
    }
  },

  addDuration: (minutes: number, contextTag?: string) => {
    const currentLog = get().getTodayLog();
    const tags = contextTag && !currentLog.tags.includes(contextTag)
      ? [...currentLog.tags, contextTag]
      : currentLog.tags;

    get().saveLog({
      ...currentLog,
      duration: currentLog.duration + minutes,
      tags,
    });
  },

  getLogByDate: (date: string) => {
    return get().logs.find(l => l.date === date);
  },
}));
