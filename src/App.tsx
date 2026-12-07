import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Pomodoro from './components/Pomodoro/Pomodoro';
import StudyLog from './components/StudyLog/StudyLog';
import Streak from './components/Streak/Streak';
import History from './components/History/History';
import StudyPlanPage from './components/StudyPlan/StudyPlanPage';
import GrowthWorkspace from './components/Growth/GrowthWorkspace';
import DataBackup from './components/DataManagement/DataBackup';
import DevTools from './components/DevTools/DevTools';
import KnowledgeBase from './components/Knowledge/KnowledgeBase';
import ProjectCodeWorkspace from './components/ProjectCode/ProjectCodeWorkspace';
import WorkspaceNavigation from './components/common/WorkspaceNavigation';
import RelationsWorkspace from './components/Relations/RelationsWorkspace';
import KnowledgeNetwork from './components/Relations/KnowledgeNetwork';
import AssistantDock from './components/Assistant/AssistantDock';
import type { AssistantStart } from './components/Assistant/AssistantGuide';
import { createPracticeDraft } from './components/Growth/growthPracticeDraft';
import type { GrowthDraft } from './components/Growth/growthPracticeDraft';
import type { GrowthExerciseDraft } from './components/Growth/GrowthExerciseForm';
import type { SavedExercise } from './types';
import type { LogSectionDraft } from './components/StudyLog/LogContentEditor';
import { startSectionDraft } from './components/StudyLog/useLogSectionEditor';
import { getLogSections, latestLogSection } from './utils/studyLogs';
import { usePomodoroStore } from './store/pomodoroStore';
import { useStudyLogStore } from './store/studyLogStore';
import { useStudyPlanStore } from './store/studyPlanStore';
import { useStreakStore } from './store/streakStore';
import { useCurrentGoalStore } from './store/currentGoalStore';
import { useGrowthStore } from './store/growthStore';
import { exerciseHref, growthBoardHref, growthOutcomeHref, readWorkspaceHash, useWorkspaceStore } from './store/workspaceStore';
import { IS_TEST_WORKSPACE } from './utils/workspaceMode';
import { generateId, STORAGE_KEYS } from './utils/storage';
import { GROWTH_PRESETS } from './data/growthPresets';
import { normalizedName } from './utils/knowledge';
import { growthExercises } from './utils/growth';
import { PRACTICE_REFERENCE_LABEL } from './utils/growthLabels';

const Statistics = lazy(() => import('./components/Statistics/Statistics'));

const PAGES = [
  { id: 'today', label: '今日学习' },
  { id: 'path', label: '成长记录' },
  { id: 'history', label: '历史回顾' },
  { id: 'study-plan', label: '学习安排' },
  { id: 'knowledge', label: '知识词条' },
  { id: 'network', label: '知识网络' },
  { id: 'data', label: '数据管理' },
  { id: 'code', label: '项目代码' },
  { id: 'relations', label: '关系视图' },
] as const;
type PageId = typeof PAGES[number]['id'];

function pageFromHash(): PageId | undefined {
  return PAGES.find((page) => page.id === readWorkspaceHash().page)?.id;
}

function SessionStatus({ editingToday, inToday }: { editingToday: boolean; inToday: boolean }) {
  const { isRunning, mode, timeLeft, startTimer, pauseTimer } = usePomodoroStore();
  const minutes = Math.floor(timeLeft / 60).toString().padStart(2, '0');
  const seconds = (timeLeft % 60).toString().padStart(2, '0');
  const status = (
    <>
      <span className={`session-dot ${isRunning ? 'running' : ''}`} aria-hidden="true" />
      {mode === 'study' ? '学习' : '休息'}{isRunning ? '中' : '已暂停'} · {minutes}:{seconds}
    </>
  );
  return inToday ? (
    <div className="session-status">
      {status}
      <button type="button" onClick={isRunning ? pauseTimer : startTimer}>{isRunning ? '暂停计时' : '开始计时'}</button>
    </div>
  ) : (
    <a className="session-status" href="#today">
      {status}
      <span>{editingToday ? '返回今日编辑 →' : '返回计时器 →'}</span>
    </a>
  );
}

function App() {
  const [activePage, setActivePage] = useState<PageId>(() => pageFromHash() ?? 'today');
  const [networkVisited, setNetworkVisited] = useState(activePage === 'network');
  const [todayDraft, setTodayDraft] = useState<LogSectionDraft | null>(null);
  const [historyDraft, setHistoryDraft] = useState<LogSectionDraft | null>(null);
  const [growthDraft, setGrowthDraft] = useState<GrowthDraft | null>(null);
  const [exerciseDraft, setExerciseDraft] = useState<GrowthExerciseDraft>();
  const [addingCode, setAddingCode] = useState(false);
  const growthView = useWorkspaceStore((state) => state.growthView);
  const processedPomodorosRef = useRef(usePomodoroStore.getState().completedPomodoros);
  const completedPomodoros = usePomodoroStore((state) => state.completedPomodoros);
  const addDuration = useStudyLogStore((state) => state.addDuration);
  const todayLog = useStudyLogStore((state) => state.currentLog);
  const historyDate = useWorkspaceStore((state) => state.historyDate);
  const studyPlanDate = useWorkspaceStore((state) => state.studyPlanDate);
  const historyLog = useStudyLogStore((state) => state.logs.find((log) => log.date === historyDate));
  const updateStreak = useStreakStore((state) => state.updateStreak);
  const currentGoal = useCurrentGoalStore((state) => state.goal);
  const enterPage = useCallback((page: PageId) => {
    setActivePage(page);
    if (page === 'network') setNetworkVisited(true);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const page = pageFromHash();
      useWorkspaceStore.getState().syncHash();
      if (page) enterPage(page);
      else if (!window.location.hash) enterPage('today');
    };
    window.addEventListener('hashchange', onHashChange);
    onHashChange();
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [enterPage]);

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [activePage]);

  useEffect(() => {
    const { loadPlan } = useStudyPlanStore.getState();
    loadPlan();
    const syncPlan = (event: StorageEvent) => {
      if (event.key === STORAGE_KEYS.STUDY_PLAN || event.key === null) loadPlan();
    };
    window.addEventListener('storage', syncPlan);
    return () => window.removeEventListener('storage', syncPlan);
  }, []);

  // 当完成番茄钟时，自动增加学习时长并更新Streak
  useEffect(() => {
    const newlyCompleted = completedPomodoros - processedPomodorosRef.current;
    if (newlyCompleted > 0) {
      const label = currentGoal?.type === 'growth-card' ? PRACTICE_REFERENCE_LABEL : '目标';
      addDuration(25 * newlyCompleted, currentGoal ? `${label}：${currentGoal.label}` : undefined);
      updateStreak(); // 更新连续学习天数
      processedPomodorosRef.current = completedPomodoros;
    }
  }, [completedPomodoros, currentGoal, addDuration, updateStreak]);

  const activeLog = activePage === 'today' ? todayDraft?.log ?? todayLog
    : activePage === 'history' ? historyDraft?.log ?? historyLog : undefined;
  const assistantLog = activeLog ? {
    kind: activePage === 'today' ? 'today' as const : 'history' as const,
    log: activeLog,
    editing: activePage === 'today' ? Boolean(todayDraft) : Boolean(historyDraft),
  } : undefined;
  const startFromAssistant = (page: AssistantStart) => {
    if (page === 'today' && todayLog) {
      const latest = latestLogSection(getLogSections(todayLog));
      setTodayDraft((draft) => draft ?? startSectionDraft(todayLog, latest));
    }
    if (page === 'path' && !exerciseDraft) setGrowthDraft((draft) => draft ?? { outcome: { id: generateId(), title: '', domains: [] }, preset: false });
    window.location.hash = page;
    enterPage(page);
  };
  const recordPlannedPractice = (cardId: string, trigger: HTMLButtonElement) => {
    const resume = growthDraft?.outcome.id === cardId && Boolean(growthDraft.onCancel);
    if (exerciseDraft || (growthDraft && !resume)) throw new Error('请先保存或取消成长记录中正在编辑的表单。');
    const growth = useGrowthStore.getState();
    if (!growth.isLoaded || growth.error) throw new Error(growth.error || '成长记录正在加载。');
    const outcome = growth.outcomes.find(({ id }) => id === cardId);
    const card = outcome ?? growthExercises(growth).find(({ id }) => id === cardId);
    if (!card) throw new Error('这项练习已不可用。');
    if (!resume) setGrowthDraft({
      ...createPracticeDraft(card),
      onCancel: () => {
        window.location.assign('#today');
        enterPage('today');
        window.requestAnimationFrame(() => trigger.focus({ preventScroll: true }));
      },
    });
    window.location.assign(outcome ? growthOutcomeHref(cardId) : exerciseHref(cardId));
    enterPage('path');
  };
  const recordRecommendation = ({ id, title, domains, action, sources }: SavedExercise, targetGroupId?: string) => {
    const { outcomes, exercises, hiddenPresetIds, groups } = useGrowthStore.getState();
    const saved = outcomes.find((item) => item.id === id || normalizedName(item.title) === normalizedName(title));
    const exercise = growthExercises({ exercises, hiddenPresetIds }).find((item) => item.id === id || normalizedName(item.title) === normalizedName(title));
    const existing = saved ?? exercise;
    const group = groups.find((item) => existing ? item.cardIds.includes(existing.id) : item.id === targetGroupId);
    setGrowthDraft((draft) => draft ?? {
      outcome: { id: existing?.id ?? id, title: existing?.title ?? title, domains: existing?.domains ?? domains,
        description: saved?.description ?? exercise?.action ?? action },
      preset: GROWTH_PRESETS.some((item) => item.id === existing?.id),
      suggestedSources: exercises.find((item) => item.id === exercise?.id)?.sources ?? sources,
      groupId: group?.id,
    });
    const view = targetGroupId && activePage === 'path' && growthView === 'try' ? 'try' : 'recent';
    const href = growthBoardHref(view, group?.id);
    if (window.location.hash !== href) window.location.assign(href);
    enterPage('path');
  };
  const pageLabel = activePage === 'path' && growthView === 'topics' ? '参考路径与任务'
    : PAGES.find((item) => item.id === activePage)?.label;

  return (
    <AssistantDock activePage={activePage} activeLog={assistantLog} onStart={startFromAssistant}
      onRecordRecommendation={recordRecommendation} editingGrowth={Boolean(growthDraft || exerciseDraft)}>
    <div className="app-shell" data-test-workspace={IS_TEST_WORKSPACE || undefined}>
      <header className="app-header">
        <a className="app-brand" href="#today" aria-label="游戏开发学习助手首页" title="游戏开发学习助手">
          <span className="app-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.75"
              strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3.2 19.6 7.6 12 12 4.4 7.6Z" fill="currentColor" fillOpacity="0.26" stroke="none" />
              <path d="M12 3.2 19.6 7.6v8.8L12 20.8l-7.6-4.4V7.6ZM12 12l7.6-4.4M12 12 4.4 7.6M12 12v8.8" />
              <circle cx="12" cy="12" r="1.65" fill="currentColor" stroke="none" />
            </svg>
          </span>
        </a>
        <WorkspaceNavigation activePage={activePage} activeLabel={pageLabel ?? '页面菜单'} growthView={growthView} />
        <h1>{pageLabel}</h1>
        {(activePage !== 'today' || todayDraft) && <SessionStatus editingToday={Boolean(todayDraft)} inToday={activePage === 'today'} />}
      </header>
      <div className="app-content">
      {IS_TEST_WORKSPACE && <div className="test-workspace-banner">
        <strong>测试工作区</strong>
      </div>}

      <main>
        {/* 保留各模块挂载，切换入口时维持计时、日期选择和未保存草稿。 */}
        <section id="today" className="workspace-panel today-layout" aria-label="今日学习" hidden={activePage !== 'today'}>
          <div className="today-timer-column" aria-hidden={Boolean(todayDraft) || undefined} inert={Boolean(todayDraft)}>
            <Pomodoro onRecordPractice={recordPlannedPractice} />
          </div>
          <StudyLog draft={todayDraft} setDraft={setTodayDraft} />
        </section>
        <section id="path" className="workspace-panel" aria-label="成长记录" hidden={activePage !== 'path'}>
          <GrowthWorkspace active={activePage === 'path'} draft={growthDraft} setDraft={setGrowthDraft}
            exerciseDraft={exerciseDraft} setExerciseDraft={setExerciseDraft} />
        </section>
        <section id="history" className="workspace-panel history-layout" aria-label="历史回顾" hidden={activePage !== 'history'}>
          <History draft={historyDraft} setDraft={setHistoryDraft} />
          <aside className="history-sidebar" aria-label="学习统计与打卡" aria-hidden={Boolean(historyDraft) || undefined} inert={Boolean(historyDraft)}>
            {activePage === 'history' && <Suspense fallback={null}><Statistics /></Suspense>}
            <Streak />
          </aside>
        </section>
        {activePage === 'study-plan' && <section id="study-plan" className="workspace-panel" aria-label="学习安排">
          <StudyPlanPage key={studyPlanDate} date={studyPlanDate} />
        </section>}
        <section id="data" className="workspace-panel" aria-label="数据管理" hidden={activePage !== 'data'}>
          <DataBackup />
        </section>
        <section id="knowledge" className="workspace-panel" aria-label="知识词条" hidden={activePage !== 'knowledge'}>
          <KnowledgeBase />
        </section>
        {networkVisited && <section id="network" className="workspace-panel" aria-label="知识网络" hidden={activePage !== 'network'}>
          <KnowledgeNetwork active={activePage === 'network'} />
        </section>}
        <section id="code" className="workspace-panel" aria-label="项目代码" hidden={activePage !== 'code'}>
          <ProjectCodeWorkspace adding={addingCode} setAdding={setAddingCode} />
        </section>
        {activePage === 'relations' && <section id="relations" className="workspace-panel" aria-label="关系视图">
          <RelationsWorkspace />
        </section>}
      </main>
      </div>
      <DevTools />
    </div>
    </AssistantDock>
  );
}

export default App;
