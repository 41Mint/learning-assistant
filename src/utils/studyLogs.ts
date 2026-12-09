import { unified } from 'unified';
import remarkParse from 'remark-parse';
import type { Heading, Nodes, PhrasingContent } from 'mdast';
import type { StudyLog, StudyLogSection, TrashedStudyLog } from '../types';
import { generateId, getTodayDate, STORAGE_KEYS } from './storage';

export type StoredStudyLog = StudyLog & { deletedAt?: number };

export type SectionInput = Omit<StudyLogSection, 'updatedAt'>;
export interface LogSectionEdit {
  section: SectionInput;
  original?: StudyLogSection;
}

const markdown = unified().use(remarkParse);

function headingText(node: PhrasingContent): string {
  if ('children' in node) return node.children.map(headingText).join('');
  if ('value' in node) return node.value;
  if ('alt' in node) return node.alt ?? '';
  return ' ';
}

function headingTitle(heading: Heading) {
  return heading.children.map(headingText).join('').replace(/\s+/g, ' ').trim();
}

export function defaultSectionTitle(content: string, date: string, index: number, siblings: readonly StudyLogSection[] = []): string {
  for (const block of markdown.parse(content).children) {
    if (block.type !== 'heading') continue;
    const title = headingTitle(block);
    if (title && title !== date) return title;
  }
  const used = new Set(siblings.map(({ title }) => title));
  let number = index + 1;
  while (used.has(`${date} · 第 ${number} 节`)) number++;
  return `${date} · 第 ${number} 节`;
}

export function startsWithSectionTitle(section: Pick<StudyLogSection, 'title' | 'content'>): boolean {
  const first = markdown.parse(section.content).children[0];
  return first?.type === 'heading' && headingTitle(first) === section.title;
}

export function getLogSections(log: StudyLog): StudyLogSection[] {
  if (log.sections) return log.sections;
  if (isEmptyLogContent(log.content, log.date)) return [];
  return [{ id: log.id, title: defaultSectionTitle(log.content, log.date, 0), content: log.content, updatedAt: log.updatedAt }];
}

export function latestLogSection(sections: readonly StudyLogSection[]): StudyLogSection | undefined {
  return sections.reduce<StudyLogSection | undefined>((latest, section) =>
    !latest || section.updatedAt >= latest.updatedAt ? section : latest, undefined);
}

// Existing citations, assistants and image lookups read one Markdown document per day.
export function logSectionContent(sections: readonly StudyLogSection[]): string {
  if (sections.length <= 1) return sections[0]?.content ?? '';
  return sections.map((section) => startsWithSectionTitle(section)
    ? section.content
    : `## ${section.title}\n\n${section.content}`).join('\n\n');
}

export function isTrashedLog(log: StoredStudyLog): log is TrashedStudyLog {
  return log.deletedAt !== undefined;
}

export function readStoredLogs(): StoredStudyLog[] {
  const raw = localStorage.getItem(STORAGE_KEYS.STUDY_LOGS);
  const logs: unknown = raw === null ? [] : JSON.parse(raw);
  if (!Array.isArray(logs)) throw new Error('学习日志格式不正确。');
  return logs;
}

export function logsWithTaskLinks(logId: string, taskIds: readonly string[], previousIds: readonly string[], validIds: ReadonlySet<string>): StoredStudyLog[] | undefined {
  const stored = readStoredLogs();
  const log = stored.find((item) => item.id === logId && !isTrashedLog(item));
  if (!log) throw new Error('这篇日志已不存在，请重新打开后再试。');
  const current = log.taskIds ?? [];
  if (current.length !== previousIds.length || current.some((id, index) => id !== previousIds[index])) {
    throw new Error('关联任务已更新，请关闭后重新打开选择。');
  }
  const next = [...new Set(taskIds)];
  if (next.some((id) => !validIds.has(id))) throw new Error('所选任务已不存在，请重新选择。');
  if (current.length === next.length && current.every((id, index) => id === next[index])) return;
  const updated = { ...log, taskIds: next.length ? next : undefined, updatedAt: Date.now() };
  return stored.map((item) => item.id === logId ? updated : item);
}

export function logsWithoutTaskLinks(removedIds: ReadonlySet<string>): StoredStudyLog[] | undefined {
  const logs = readStoredLogs();
  let changed = false;
  const updated = logs.map((log) => {
    if (!log.taskIds?.some((id) => removedIds.has(id))) return log;
    changed = true;
    const taskIds = log.taskIds.filter((id) => !removedIds.has(id));
    return { ...log, taskIds: taskIds.length ? taskIds : undefined, updatedAt: Date.now() };
  });
  return changed ? updated : undefined;
}

export function createTodayLogDraft(date = getTodayDate()): StudyLog {
  const now = Date.now();
  return { id: generateId(), date, content: `### ${date}\n\n`, duration: 0, tags: [], knowledgePoints: [], createdAt: now, updatedAt: now };
}

export function isEmptyLogContent(content: string, date: string): boolean {
  const text = content.trim();
  return text === '' || text === `### ${date}`;
}

export function hasLogBodyText(content: string, date: string): boolean {
  if (isEmptyLogContent(content, date)) return false;
  const hasText = (node: Nodes): boolean => {
    if (node.type === 'heading') return false;
    if (node.type === 'text') return node.value.split(/\r?\n/u).some((line) => Boolean(line.trim() && line.trim() !== date));
    if (node.type === 'code' || node.type === 'inlineCode') return Boolean(node.value.trim());
    return 'children' in node && node.children.some(hasText);
  };
  return markdown.parse(content).children.some(hasText);
}
