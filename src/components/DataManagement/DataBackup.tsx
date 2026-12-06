import { useRef, useState } from 'react';
import { createBackup, parseBackup, restoreBackup } from '../../utils/dataBackup';
import type { BackupFile } from '../../utils/dataBackup';
import { usePomodoroStore } from '../../store/pomodoroStore';
import { effectiveCodeLinks } from '../../utils/projectCode';
import RecycleBin from './RecycleBin';

export default function DataBackup() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const handleExport = async () => {
    setBusy(true);
    try {
      const backup = await createBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `learning-assistant-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage(`备份已下载，包含 ${backup.data.studyLogs.length} 条日志、${backup.images.length} 张图片、${backup.data.knowledge.entries.length} 个知识词条、${backup.data.growth.outcomes.length} 项成果和 ${backup.data.projectCode.versions.length} 个代码版本。`);
    } catch (error) { setMessage(error instanceof Error ? error.message : '导出失败，请重试。'); }
    finally { setBusy(false); }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPendingBackup(null);
    setBusy(true);
    try {
      setPendingBackup(parseBackup(JSON.parse(await file.text())));
      setMessage('备份文件检查通过，请核对摘要后确认是否恢复。');
    } catch (error) { setMessage(error instanceof Error ? error.message : '无法读取备份文件。'); }
    finally { setBusy(false); }
  };

  const restore = async () => {
    if (!pendingBackup) return;
    setBusy(true);
    usePomodoroStore.getState().pauseTimer();
    try {
      await restoreBackup(pendingBackup);
      window.location.reload();
    } catch (error) { setMessage(error instanceof Error ? error.message : '恢复失败，请重试。'); setBusy(false); }
  };

  const skills = pendingBackup?.data.skillTree?.completedIds;
  const missing = pendingBackup ? [
    pendingBackup.version < 2 ? '图片' : '',
    pendingBackup.version < 3 ? '知识词条' : '',
    pendingBackup.version < 4 ? '成长记录' : '',
    pendingBackup.version < 5 ? '项目代码' : '',
    pendingBackup.version < 6 ? '已删除日志' : '',
    pendingBackup.version < 7 ? '已删除词条' : '',
    pendingBackup.version < 8 ? '已删除代码版本' : '',
    pendingBackup.version < 11 ? '学习安排' : '',
  ].filter(Boolean) : [];
  return (
    <>
    <RecycleBin />
    <section className="module-card backup-card bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
      <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">💾 数据备份与恢复</h2>
      <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">备份包含日志、回收站、图片、词条、成长记录、项目代码、参考主题、任务、学习安排和进度。恢复会替换当前浏览器中的对应数据。</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" disabled={busy} onClick={handleExport} className="note-button">{busy ? '处理中…' : '导出完整备份'}</button>
        <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className="note-button secondary">选择备份文件恢复</button>
        <input ref={inputRef} aria-label="选择备份文件" type="file" accept="application/json,.json" onChange={handleFileChange} style={{ display: 'none' }} />
      </div>
      {message && <p className="mt-4 text-sm text-gray-600 dark:text-gray-300" role="status">{message}</p>}
      {pendingBackup && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-900/20">
          <h3 className="font-semibold text-amber-900 dark:text-amber-100">确认恢复备份</h3>
          <p className="mt-1 text-sm text-amber-800 dark:text-amber-200">导出时间：{new Date(pendingBackup.exportedAt).toLocaleString()}；包含 {pendingBackup.data.studyLogs.length} 条日志、{pendingBackup.data.tasks.length} 个任务、{Array.isArray(skills) ? skills.length : 0} 个已完成技能节点、{pendingBackup.images.length} 张图片。</p>
          {pendingBackup.version >= 6 && <p>回收站中有 {pendingBackup.data.trashedLogs.length} 篇日志。</p>}
          {pendingBackup.version >= 7 && <p>回收站中有 {pendingBackup.data.knowledge.trash.entries.length} 个词条。</p>}
          {pendingBackup.version >= 8 && <p>回收站中有 {pendingBackup.data.projectCode.trash.versions.length} 个代码版本。</p>}
          {pendingBackup.data.skillTree?.topics && <p>{pendingBackup.data.skillTree.topics.length} 个参考主题。</p>}
          {pendingBackup.data.studyPlan && <p>{pendingBackup.data.studyPlan.length} 项学习安排。</p>}
          <p>{pendingBackup.data.knowledge.entries.length} 个知识词条、{pendingBackup.data.knowledge.logLinks.length} 个日志关联、{pendingBackup.data.knowledge.relations.length} 个词条间关联。</p>
          <p>{pendingBackup.data.growth.outcomes.length} 项成果、{pendingBackup.data.growth.outcomes.reduce((count, outcome) => count + outcome.practices.length, 0)} 次实践。</p>
          <p>{pendingBackup.data.projectCode.projects.length} 个项目、{pendingBackup.data.projectCode.versions.length} 个代码版本、{effectiveCodeLinks(pendingBackup.data.projectCode, pendingBackup.data.growth.outcomes, pendingBackup.data.knowledge.entries).length} 条代码关联。</p>
          {pendingBackup.data.projectCode.projects.some((project) => project.directory) && (
            <p>{pendingBackup.data.projectCode.projects.filter((project) => project.directory).length} 份项目目录快照及其职责说明。</p>
          )}
          <p className="mt-2 text-sm font-medium text-red-700 dark:text-red-300">恢复会替换当前数据，建议先导出当前备份。{missing.length > 0 && `这份备份缺少${missing.join('、')}，恢复后这些内容为空。`}</p>
          <div className="mt-3 flex gap-3">
            <button type="button" disabled={busy} onClick={restore} className="note-button" style={{ backgroundColor: '#dc2626' }}>确认恢复并刷新</button>
            <button type="button" disabled={busy} onClick={() => { setPendingBackup(null); setMessage('已取消恢复，当前数据未更改。'); }} className="note-button secondary">取消</button>
          </div>
        </div>
      )}
    </section>
    </>
  );
}
