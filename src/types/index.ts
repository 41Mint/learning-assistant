import type { RelationAnnotation } from './relations.ts';

// 番茄钟状态
export interface PomodoroState {
  isRunning: boolean;
  timeLeft: number; // 剩余时间（秒）
  mode: 'study' | 'break'; // 学习或休息模式
  studyDuration: number; // 学习时长（秒）
  breakDuration: number; // 休息时长（秒）
  completedPomodoros: number; // 今日完成的番茄钟数
}

export interface StudyLogSection {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
}

// 学习日志
export interface StudyLog {
  id: string;
  date: string; // ISO格式
  duration: number; // 学习时长（分钟）
  content: string; // Markdown内容
  sections?: StudyLogSection[];
  tags: string[]; // 标签
  taskIds?: string[];
  knowledgePoints: string[]; // 知识点
  createdAt: number; // 时间戳
  updatedAt: number; // 时间戳
}

export type TrashedStudyLog = StudyLog & { deletedAt: number };

// Streak状态
export interface StreakState {
  currentStreak: number; // 当前连续天数
  longestStreak: number; // 最长连续记录
  lastStudyDate: string; // 上次学习日期
  totalStudyDays: number; // 总学习天数
}

// 技能节点
export interface SkillNode {
  id: string;
  name: string;
  description: string;
  category: string;
  status: 'locked' | 'available' | 'in-progress' | 'completed';
  prerequisites: string[]; // 前置技能ID
  estimatedTime: number; // 预计学习时长（小时）
  progress: number; // 进度 0-100
}

// 技能树状态
export interface SkillTreeState {
  nodes: SkillNode[];
  completedCount: number;
  totalCount: number;
}

// 技能节点下的可执行学习任务
export interface LearningTask {
  id: string;
  parentSkillId: string;
  title: string;
  description: string;
  completed: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface KnowledgeEntry {
  id: string;
  title: string;
  aliases: string[];
  category: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  codeVersionIds?: string[];
  codeAnnotations?: { versionId: string; annotation: RelationAnnotation }[];
}

export interface KnowledgeLogLink {
  id: string;
  entryId: string;
  logId: string;
  note: string;
  annotation?: RelationAnnotation;
}

export interface KnowledgeRelation {
  id: string;
  sourceId: string;
  targetId: string;
  annotation?: RelationAnnotation;
}

export interface KnowledgeData {
  version: 1;
  entries: KnowledgeEntry[];
  logLinks: KnowledgeLogLink[];
  relations: KnowledgeRelation[];
}

export type TrashedKnowledgeEntry = KnowledgeEntry & { deletedAt: number };

export interface StoredKnowledgeData extends KnowledgeData {
  trash: {
    entries: TrashedKnowledgeEntry[];
    logLinks: KnowledgeLogLink[];
    relations: KnowledgeRelation[];
  };
}

export type GrowthDomain = string;

export interface GrowthPractice {
  id: string;
  date: string;
  note: string;
  logIds: string[];
  entryIds: string[];
  codeVersionIds?: string[];
}

export interface GrowthOutcome {
  id: string;
  title: string;
  domains: GrowthDomain[];
  description?: string;
  practices: GrowthPractice[];
}

export interface SavedExercise {
  id: string;
  title: string;
  domains: GrowthDomain[];
  action: string;
  done: string;
  sources: Required<Pick<GrowthPractice, 'logIds' | 'entryIds' | 'codeVersionIds'>>;
}

export interface GrowthGroup {
  id: string;
  name: string;
  cardIds: string[];
  description?: string;
}

export type GrowthBoardView = 'recent' | 'try';

export interface GrowthData {
  version: 1;
  outcomes: GrowthOutcome[];
  exercises: SavedExercise[];
  hiddenPresetIds: string[];
  groups: GrowthGroup[];
  cardOrder?: string[];
  boardOrder?: Partial<Record<GrowthBoardView, string[]>>;
}

// 设置
export interface Settings {
  studyDuration: number; // 默认25分钟
  breakDuration: number; // 默认5分钟
  longBreakDuration: number; // 长休息15分钟
  pomodorosUntilLongBreak: number; // 几个番茄钟后长休息
  soundEnabled: boolean; // 是否开启音效
  notificationEnabled: boolean; // 是否开启通知
}

// 统计数据
export interface Statistics {
  today: number; // 今日学习时长（分钟）
  thisWeek: number; // 本周学习时长
  thisMonth: number; // 本月学习时长
  total: number; // 总学习时长
  dailyData: { date: string; duration: number }[]; // 每日数据
}
