import { useId, useRef, useState } from 'react';
import { useProjectCodeStore } from '../../store/projectCodeStore';
import type { CodeTarget, CodeVersion } from '../../types/projectCode';
import { codeTargetKey, codeVersionHref, codeVersionLabel, codeVersionSource } from '../../utils/projectCode';
import { codeSearchFields } from '../../utils/resourceSearch';
import SearchableSelect from '../common/SearchableSelect';
import InlineReveal from '../common/InlineReveal';
import CodeVersionForm from './CodeVersionForm';

interface CodeLinksPanelProps {
  target: Exclude<CodeTarget, { kind: 'practice' }>;
  title: string;
}

export default function CodeLinksPanel({ target, title }: CodeLinksPanelProps) {
  const { data, isLoaded, error, linkVersion, unlinkVersion } = useProjectCodeStore();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState('');
  const [adding, setAdding] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const addFormId = useId();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const targetKey = codeTargetKey(target);
  const linkedIds = new Set(data.links.filter((link) => codeTargetKey(link.target) === targetKey).map((link) => link.versionId));
  const linked = data.versions.filter((version) => linkedIds.has(version.id));
  const available = data.versions.filter((version) => !linkedIds.has(version.id)).reverse();
  const canLink = isLoaded && !error && available.length > 0;
  const canAdd = isLoaded && !error && target.kind === 'log';
  const projectName = (version: CodeVersion) => data.projects.find((project) => project.id === version.projectId)?.name;

  const change = async (action: () => Promise<void>, success: string) => {
    setBusy(true);
    try {
      await action();
      setSelected('');
      setMessage(success);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '更新关联失败，请重试。');
    } finally {
      setBusy(false);
    }
  };

  const closePanel = () => {
    setAdding(false);
    setOpen(false);
  };

  return (
    <section className="log-link-section code-links" aria-label={title}>
      <div className="log-link-heading">
        <h3>{title}{linked.length > 0 ? `（${linked.length}）` : ''}</h3>
        {!error && <button ref={trigger} type="button" className="workspace-button" aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={() => { if (open) closePanel(); else setOpen(true); }}>{open ? '收起代码' : '关联代码'}</button>}
      </div>
      {error && <p role="alert">{error}</p>}
      {linked.length > 0 && (
        <ul className="log-link-list">
          {linked.map((version) => (
            <li key={version.id} className="log-link-code-item">
              <div className="log-link-code-row">
                <a href={codeVersionHref(version.id)}>{version.path}</a>
                <button type="button" className="knowledge-text-button" disabled={busy}
                  onClick={() => void change(() => unlinkVersion(version.id, target), '已解除代码关联。')}>解除代码关联</button>
              </div>
              <p className="code-muted">{projectName(version)} · {codeVersionSource(version)} · {new Date(version.savedAt).toLocaleString('zh-CN')}</p>
              {version.note && <p>{version.note}</p>}
            </li>
          ))}
        </ul>
      )}
      <InlineReveal id={panelId} open={open} trigger={trigger}>
        <div className="log-link-panel" onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.nativeEvent.isComposing || event.defaultPrevented) return;
          event.stopPropagation();
          event.preventDefault();
          if (adding) setAdding(false);
          else closePanel();
        }}>
          {!isLoaded && <p className="code-muted">正在读取项目代码…</p>}
          {canLink && <SearchableSelect label="选择已有代码版本" placeholder="按项目、路径或版本说明筛选"
            value={selected} onChange={setSelected} options={available.map((version) => ({
              id: version.id, label: codeVersionLabel(version, projectName(version)), fields: codeSearchFields(version, projectName(version) ?? ''),
            }))} />}
          {(canLink || canAdd) && (
            <div className="log-link-actions">
              {canLink && <button type="button" className="note-button" disabled={adding || busy || !available.some((version) => version.id === selected)}
                onClick={() => void change(() => linkVersion(selected, target), '已关联代码版本。')}>关联所选版本</button>}
              {canAdd && <button ref={addButton} type="button" className="workspace-button" aria-expanded={adding}
                aria-controls={adding ? addFormId : undefined} disabled={adding}
                onClick={() => { setMessage(''); setAdding(true); }}>添加代码版本</button>}
              <button type="button" className="workspace-button" onClick={closePanel}>取消</button>
            </div>
          )}
          <InlineReveal id={addFormId} open={adding} trigger={addButton}>
            <div className="log-link-subform">
              <CodeVersionForm target={target} onCancel={() => setAdding(false)} onSaved={() => {
                setAdding(false);
                setMessage('代码版本已保存并关联到这篇日志。');
              }} />
            </div>
          </InlineReveal>
          {isLoaded && !error && data.versions.length === 0 && target.kind !== 'log' && (
            <p className="code-muted">可从学习日志或<a href="#code">项目代码</a>保存一个版本，再在这里关联。</p>
          )}
        </div>
      </InlineReveal>
      {message && <p role="status" className="knowledge-muted">{message}</p>}
    </section>
  );
}
