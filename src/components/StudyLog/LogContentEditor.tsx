import { useContext, useEffect, useRef, useState } from 'react';
import type { ClipboardEvent } from 'react';
import { createPortal } from 'react-dom';
import type { StudyLog, StudyLogSection } from '../../types';
import type { LogReviewSuggestion } from '../../types/logReview';
import { useKnowledgeStore } from '../../store/knowledgeStore';
import { useStudyLogStore } from '../../store/studyLogStore';
import { useWorkspaceStore } from '../../store/workspaceStore';
import FocusEditor from '../common/FocusEditor';
import MarkdownFields from '../common/MarkdownFields';
import LogReviewPanel from './LogReviewPanel';
import { AssistantSlots } from '../Assistant/assistantSlots';
import { getLogSections, isEmptyLogContent } from '../../utils/studyLogs';
import WorkspaceDialog from '../common/WorkspaceDialog';
import { imageMarkdown, prepareImageFile, referencedImageIds, saveWithImages } from '../../utils/imageStorage';
import type { StoredImage } from '../../utils/imageStorage';
import { insertMarkdownBlock } from '../../utils/markdownEditing';

export interface LogSectionDraft {
  log: StudyLog;
  sectionId: string;
  original?: StudyLogSection;
}

export interface LogEditingProps {
  draft: LogSectionDraft | null;
  setDraft: (draft: LogSectionDraft | null) => void;
}

export default function LogContentEditor({ draft, kind, onClose }: {
  draft: LogSectionDraft;
  kind: 'today' | 'history';
  onClose: (result: 'saved' | 'deleted' | 'cancelled') => void;
}) {
  const { log, original, sectionId } = draft;
  const first = !original && !getLogSections(log).length;
  const [content, setContent] = useState(original?.content ?? '');
  const [title, setTitle] = useState(original?.title ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [images, setImages] = useState<StoredImage[]>([]);
  const [operation, setOperation] = useState<'pasting' | 'saving'>();
  const inProgress = useRef(false);
  const [review, setReview] = useState<{ selected: LogReviewSuggestion[]; sourceText: string }>();
  const slots = useContext(AssistantSlots);
  const slot = slots[kind];
  const { setLogDraft } = slots;
  const today = kind === 'today';
  const emptyDraft = isEmptyLogContent(content, log.date);
  const changed = !original || content !== original.content || title.trim() !== original.title;
  const saveSection = (selected: LogReviewSuggestion[] = []) => {
    const section = { id: sectionId, title: title.trim(), content };
    if (selected.length) {
      useKnowledgeStore.getState().saveReviewedLog(log.id, content, original?.content ?? '', selected, log, { section, original });
    } else {
      useStudyLogStore.getState().saveLogSection(log, section, original);
    }
  };

  useEffect(() => { setLogDraft(kind, { id: log.id, date: log.date, text: content }); }, [kind, log.id, log.date, content, setLogDraft]);
  useEffect(() => () => setLogDraft(kind), [kind, setLogDraft]);

  const pasteImages = async (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const clipboard = event.clipboardData;
    const files = Array.from(clipboard.files).filter((file) => file.type.startsWith('image/'));
    const imageFiles = files.length ? files : Array.from(clipboard.items).flatMap((item) => {
      const file = item.kind === 'file' && item.type.startsWith('image/') ? item.getAsFile() : null;
      return file ? [file] : [];
    });
    if (!imageFiles.length) return;
    event.preventDefault();
    if (inProgress.current) return;
    inProgress.current = true;
    setOperation('pasting');
    setError('');
    const editor = event.currentTarget;
    const { value, selectionStart, selectionEnd } = editor;
    try {
      const prepared = await Promise.all(imageFiles.map(prepareImageFile));
      const markdown = prepared.map(({ id }, index) => imageMarkdown(id, prepared.length === 1 ? '截图' : `截图 ${index + 1}`)).join('\n\n');
      const edit = insertMarkdownBlock(value, selectionStart, selectionEnd, markdown);
      const next = value.slice(0, edit.start) + edit.text + value.slice(edit.end);
      setImages((draftImages) => [...draftImages, ...prepared]);
      setContent(next);
      window.requestAnimationFrame(() => {
        if (document.activeElement === editor && editor.value === next) editor.setSelectionRange(edit.selectionStart, edit.selectionEnd);
      });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : '无法粘贴这张图片，请重试。');
    } finally {
      inProgress.current = false;
      setOperation(undefined);
    }
  };

  const save = async () => {
    if (emptyDraft || inProgress.current) return;
    inProgress.current = true;
    setOperation('saving');
    setError('');
    try {
      if (review?.selected.length && review.sourceText !== content) throw new Error('正文已修改，请重新生成建议，或取消勾选后保存。');
      const referenced = new Set(referencedImageIds(content));
      await saveWithImages(images.filter(({ id }) => referenced.has(id)), () => {
        saveSection(review?.selected);
      });
      onClose('saved');
    } catch (error) {
      setError(error instanceof Error ? error.message : '保存失败，请重试。');
    } finally {
      inProgress.current = false;
      setOperation(undefined);
    }
  };

  return (
    <div className="workspace-editor-overlay">
      <section className="module-card log-focus-card workspace-editor-sheet workspace-editor-wide" aria-label={today ? '今日记录编辑' : '历史记录编辑'}>
      <FocusEditor title={!original && !first ? '添加小节' : today ? '编辑今日记录' : '编辑历史记录'} description={log.date + ' · 支持 Markdown 和直接粘贴截图。'}
        formLabel={today ? '今日记录编辑表单' : '历史记录编辑表单'} saveLabel={today ? '保存记录' : '保存补充'}
        saveDisabled={emptyDraft || operation === 'pasting'} busy={operation === 'saving'} error={error} onSave={() => void save()} onCancel={() => onClose('cancelled')}
        extraAction={original && <button type="button" className="workspace-button log-section-delete" data-danger disabled={Boolean(operation)}
          onClick={() => setConfirmDelete(true)}>删除本节</button>}>
        <label className="log-section-title-field">小节标题（可选）
          <input className="workspace-input" type="text" value={title} onChange={(event) => setTitle(event.target.value)}
            disabled={Boolean(operation)} placeholder="可从正文的第一个标题自动取名" />
        </label>
        <MarkdownFields id={today ? 'study-log-content' : 'history-content'} label={today ? '学习内容（Markdown）' : '历史学习内容'}
          previewLabel={today ? '学习内容预览' : '历史学习内容预览'} value={content} onChange={setContent}
          onInsertImages={(prepared) => setImages((draft) => [...draft, ...prepared])}
          placeholder="记录这次学习的内容、疑问或尝试。" images={images} readOnly={Boolean(operation)} onPaste={(event) => void pasteImages(event)} />
        {operation === 'pasting' && <p className="knowledge-muted" role="status">正在读取截图…</p>}
        {!!review?.selected.length && <p className="knowledge-muted">
          {review.sourceText === content ? `已选 ${review.selected.length} 项整理建议，将随日志保存。` : '正文已修改，请在智能体中更新或取消所选建议。'}
        </p>}
      </FocusEditor>
      {confirmDelete && original && <WorkspaceDialog title="删除本节" action="删除本节" destructive
        onClose={() => setConfirmDelete(false)} onSave={() => {
          useStudyLogStore.getState().removeLogSection(log.id, original);
          onClose('deleted');
        }}>
        <p>永久删除「{original.title}」及其正文？当天的学习时长、标签和关联资料会保留。</p>
      </WorkspaceDialog>}
      {slot && createPortal(<LogReviewPanel logId={log.id} date={log.date} content={content} formId={`assistant-review-${kind}`}
        onApply={async (suggestions, original, includeLog) => {
          if (inProgress.current || original !== content) throw new Error('日志草稿已变化，请核对后再保存。');
          if (changed && !includeLog) {
            throw new Error('这篇日志还有未保存的正文。若也要保存正文，可以说「把正文和刚才选的词条一起保存」。');
          }
          if (!changed) {
            saveSection(suggestions);
            return;
          }
          inProgress.current = true;
          setOperation('saving');
          try {
            const referenced = new Set(referencedImageIds(content));
            await saveWithImages(images.filter(({ id }) => referenced.has(id)), () => {
              saveSection(suggestions);
            });
            onClose('saved');
          } finally { inProgress.current = false; setOperation(undefined); }
        }} onReturn={() => {
        slots.close();
        if (today) window.location.hash = 'today';
        else useWorkspaceStore.getState().openLog(log.date);
      }} onSelection={(selected, sourceText) => {
          setReview({ selected, sourceText });
          setError('');
      }} />, slot)}
      </section>
    </div>
  );
}
