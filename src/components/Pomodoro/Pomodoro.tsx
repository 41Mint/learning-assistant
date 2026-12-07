import { useEffect, useRef } from 'react';
import { usePomodoroStore } from '../../store/pomodoroStore';
import PomodoroGoal from './PomodoroGoal';

const formatTime = (seconds: number) =>
  String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');

export default function Pomodoro({ onRecordPractice }: {
  onRecordPractice: (cardId: string, trigger: HTMLButtonElement) => void;
}) {
  const { isRunning, timeLeft, mode, studyDuration, breakDuration, completedPomodoros, startTimer, pauseTimer, resetTimer, switchMode, tick } = usePomodoroStore();
  const timerButton = useRef<HTMLButtonElement>(null);
  const duration = mode === 'study' ? studyDuration : breakDuration;
  const progress = duration ? Math.min(1, Math.max(0, 1 - timeLeft / duration)) : 0;

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [isRunning, tick]);

  return (
    <div className="module-card pomodoro-card" data-mode={mode}>
      <div className="timer-hero">
        <div className="timer-mode">{mode === 'study' ? '学习时间' : '休息时间'}</div>
        <div className="timer-readout">
          <div data-testid="timer-display" className="timer-display">{formatTime(timeLeft)}</div>
          <div className="timer-summary">
            <span>今日 {completedPomodoros} 番茄</span>
            <span aria-hidden="true">·</span>
            <span>{studyDuration / 60}/{breakDuration / 60} 分钟</span>
          </div>
        </div>
        <div className="timer-progress" aria-hidden="true"><span style={{ width: progress * 100 + '%' }} /></div>
        <div className="timer-controls">
          <button ref={timerButton} type="button" className="timer-control-primary"
            aria-label={isRunning ? '⏸️ 暂停' : '▶️ 开始'} onClick={isRunning ? pauseTimer : startTimer}>
            <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
              {isRunning
                ? <path d="M3.5 2.5h3v11h-3zm6 0h3v11h-3z" />
                : <path d="M4.2 2.4 13 8l-8.8 5.6Z" />}
            </svg>
            <span>{isRunning ? '暂停' : '开始'}</span>
          </button>
          <button type="button" className="timer-control-icon" aria-label="🔄 重置" title="重置计时器" onClick={resetTimer}>
            <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 8a5 5 0 1 0 1.4-3.5L3 6m0-3v3h3" />
            </svg>
          </button>
          <button type="button" className="timer-control-icon" aria-label="🔀 切换" title={mode === 'study' ? '切到休息时间' : '切到学习时间'} onClick={switchMode}>
            <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2.5 5.5h10.5m0 0-2.5-2.5m2.5 2.5-2.5 2.5M13.5 10.5H3m0 0 2.5-2.5M3 10.5 5.5 13" />
            </svg>
          </button>
        </div>
      </div>
      <PomodoroGoal running={isRunning} onRecordPractice={onRecordPractice} onSelectArrangement={() => {
        requestAnimationFrame(() => timerButton.current?.focus({ preventScroll: true }));
      }} />
    </div>
  );
}
