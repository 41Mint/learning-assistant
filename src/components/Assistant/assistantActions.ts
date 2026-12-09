import { normalizedName } from '../../utils/knowledge';
import { formatDate, getTodayDate, isCalendarDate } from '../../utils/storage';
import { RECENT_STUDY_LOG_COUNT } from '../../utils/assistantEvidence';
import { RESOURCE_ANSWER_SOURCE_LIMIT } from '../../types/resourceAnswer';

export type { ConversationAction as AssistantAction } from '../../types/assistantChat';
import type { ConversationAction as AssistantAction } from '../../types/assistantChat';

export function isAssistantGuideQuestion(text: string): boolean {
  return /^(?:请问\s*)?(?:(?:你|智能体|助手)(?:可以|能|会|有什么)(?:帮我)?(?:做什么|干什么|做些什么|功能)|(?:怎么|如何)使用(?:这个)?(?:项目|应用|助手|智能体)|(?:这个)?(?:项目|应用)?有什么功能|使用指南)[。？！?!]*$/.test(text.trim());
}

const datePhrase = '(?:(?:\\d{4}[-/.年])?\\d{1,2}(?:[-/.]|月)\\d{1,2}[日号]?|今天|今日|昨天)';
const datedReview = new RegExp(`^(?:整理|梳理)\\s*(${datePhrase})\\s*(?:的\\s*)?(?:学习)?(?:日志|记录)$`);
const reviewFirst = new RegExp(`^(?:整理|梳理)\\s*(?:学习)?(?:日志|记录)(?:\\s*[：:]?\\s*(${datePhrase}))?$`);
const naturalDate = new RegExp(datePhrase, 'u');
const listing = /(?:哪些|什么|哪几|列出|找出|查找|搜索|查看|回看|看看|有没有)/u;
const logMention = /(?:日志|学习记录|学习笔记)/u;
const logCountQuestion = /(?:多少\s*(?:篇|条)|(?:写|记|新增|保存|共|有)(?:了|过)?\s*几\s*(?:篇|条))/u;
const defaultLogCountDays = 7;

type RecentSummary = { kind: 'summarizeRecent'; count: number };
type RecentLogCount = { kind: 'countRecentLogs'; days: number };

function recentNumber(label: string | undefined): number {
  return label ? Number(label) || '一二三四五六七八九十'.indexOf(label.replace('两', '二')) + 1 : 0;
}

function recentStudyAction(request: string, original: string): AssistantAction | RecentSummary | RecentLogCount | undefined {
  const recent = request.match(/(?:最近|近|这|过去)\s*(\d{1,2}|[几一二两三四五六七八九十])\s*(天|日|篇|次|条)|最近|近期/u);
  if (!recent || /^(?:不要|不用|先不|别|为什么|如何|怎么)/u.test(request)) return;
  if (/(?:推荐|生成|给出|安排|有什么).{0,20}(?:练习|实践建议)/u.test(request)) {
    return { kind: 'recommend', focus: original.slice(0, 180), recentLogs: true, generate: true };
  }
  const listsResources = listing.test(request);
  const mentionsLog = logMention.test(request);
  const asksForSummary = /^(?:总结|整理|梳理|归纳|回顾)/u.test(request);
  if (mentionsLog && !asksForSummary && logCountQuestion.test(request)) {
    const days = recent[2] === '天' || recent[2] === '日' ? recentNumber(recent[1]) : 0;
    return { kind: 'countRecentLogs', days: days || defaultLogCountDays };
  }
  const label = recent[1] ?? request.match(/(\d{1,2}|[几一二两三四五六七八九十])\s*篇/u)?.[1];
  const number = recentNumber(label);
  const count = Math.min(number || RECENT_STUDY_LOG_COUNT, RESOURCE_ANSWER_SOURCE_LIMIT);
  if (listsResources && mentionsLog && !asksForSummary) {
    return { kind: 'findLog', query: '', recentCount: count };
  }
  if (listsResources && !mentionsLog && /(?:实践|练习记录)/u.test(request)) {
    return { kind: 'findPractice', query: '' };
  }
  if (/(?:总结|整理|梳理|归纳|回顾)/u.test(request) && /(?:日志|学习(?:内容|记录|笔记|进展|情况|收获)?)/u.test(request)) {
    return { kind: 'summarizeRecent', count };
  }
}

export function assistantAction(text: string, inferTool = true): AssistantAction | RecentSummary | RecentLogCount | undefined {
  const request = normalizedName(text).replace(/[。！？!?]+$/, '').replace(/^(?:请(?:你)?\s*)?(?:(?:帮我|为我)\s*)?/, '');
  const recent = recentStudyAction(request, text);
  if (recent) return recent;
  if (/^(?:推荐|生成)\s*(?:一个|一些|几个|一批)?\s*(?:练习|实践)(?:建议|候选)?$/.test(request)) return { kind: 'recommend' };
  if (/^(?:解释|看一下|问一下|分析)\s*(?:一段|这段)?\s*代码$/.test(request)) return { kind: 'code' };
  const review = request.match(datedReview) ?? request.match(reviewFirst);
  if (review) return { kind: 'review', date: review[1] ?? '' };
  if (/^(?:整理|梳理)\s*(?:这篇|当前)(?:的)?(?:学习)?(?:日志|记录)$/.test(request)) return { kind: 'review', date: '' };
  if (inferTool && /(?:整理|梳理|总结|归纳|提炼).*(?:日志|学习笔记|学习记录)|(?:日志|学习记录|学习笔记).*(?:整理|梳理|总结|归纳|提炼)/u.test(request)
    && !/^(?:怎么|如何|为什么|什么是)|适合吗[？?]?$/u.test(request)) {
    return { kind: 'review', date: request.match(naturalDate)?.[0] ?? '', focus: text };
  }
  const entry = request.match(/^(?:查找|找一下|查一下|找到|找|搜索|打开|跳转到)\s*(?:(?:知识)?词条\s*[:：]?\s*(.+?)|(.+?)\s*(?:的\s*)?(?:知识)?词条)$/);
  const query = (entry?.[1] ?? entry?.[2])?.replace(/^[「“"']+|[」”"']+$/g, '').trim();
  if (query) return { kind: 'findEntry', query };
  const log = request.match(/^(?:查找|找一下|查一下|找出|找|搜索|找回|列出|查看|回看|打开)\s*(?:(?:学习日志|日志|学习记录|学习笔记)\s*[:：]?\s*(.*)|(.*?)(?:的|相关)*(?:本地)?\s*(?:学习日志|日志|学习记录|学习笔记))$/u);
  if (log) return { kind: 'findLog', query: (log[1] ?? log[2] ?? '').trim() };
  const practice = request.match(/^(?:查找|找一下|找|搜索|回看|打开)\s*(?:实践\s*[:：]?\s*(.*?)|(.+?)\s*(?:的\s*)?实践)$/)
    ?? (inferTool ? request.match(/^(?:上次|之前)\s*(?:我\s*)?(?:是\s*)?(?:怎么|如何)\s*(?:实现|做出)?\s*(.+?)\s*(?:的)?$/) : null);
  if (practice) return { kind: 'findPractice', query: (practice[1] ?? practice[2] ?? '').trim() };
  const resources = request.match(/^(?:查找|找一下|查一下|搜索|找回)\s*(.*?)(?:的)?(?:相关)?(?:本地)?(?:资料|代码版本)$/u);
  if (resources) return { kind: 'findResources', query: resources[1].trim() };
}

export function reviewDateFilter(query: string): ((date: string) => boolean) | undefined {
  const text = normalizedName(query);
  if (text === '今天' || text === '今日') return (date) => date === getTodayDate();
  if (text === '昨天' || text === '前天') {
    const yesterday = new Date(`${getTodayDate()}T12:00:00`);
    yesterday.setDate(yesterday.getDate() - (text === '前天' ? 2 : 1));
    const target = formatDate(yesterday);
    return (date) => date === target;
  }
  const match = text.match(/^(?:(\d{4})[-/.年])?(\d{1,2})(?:[-/.]|月)(\d{1,2})[日号]?$/);
  if (!match) return undefined;
  const [, year, month, day] = match;
  const suffix = '-' + month.padStart(2, '0') + '-' + day.padStart(2, '0');
  if (!isCalendarDate((year ?? '2000') + suffix)) return undefined;
  return (date) => date.endsWith(suffix) && (!year || date.startsWith(year + '-'));
}
