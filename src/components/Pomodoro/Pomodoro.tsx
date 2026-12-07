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
      <div className="timer-mode">{mode === 'study' ? '学习时间' : '休息时间'}</div>
      <PomodoroGoal running={isRunning} onRecordPractice={onRecordPractice} onSelectArrangement={() => {
        requestAnimationFrame(() => timerButton.current?.focus({ preventScroll: true }));
      }} />

      <div>
        <div data-testid="timer-display" className="timer-display">{formatTime(timeLeft)}</div>
        <div className="timer-completed">今日完成 {completedPomodoros} 个番茄钟</div>
      </div>
      <div className="timer-progress" aria-hidden="true"><span style={{ width: progress * 100 + '%' }} /></div>
      <div className="timer-controls">
        <button ref={timerButton} type="button" onClick={isRunning ? pauseTimer : startTimer}>{isRunning ? '⏸️ 暂停' : '▶️ 开始'}</button>
        <button type="button" onClick={resetTimer}>🔄 重置</button>
        <button type="button" onClick={switchMode}>🔀 切换</button>
      </div>
      <p className="timer-durations">{studyDuration / 60} 分钟学习 · {breakDuration / 60} 分钟休息</p>
    </div>
  );
}
