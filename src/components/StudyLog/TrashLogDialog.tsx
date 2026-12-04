import type { StudyLog } from '../../types';
import { useStudyLogStore } from '../../store/studyLogStore';
import WorkspaceDialog from '../common/WorkspaceDialog';

export default function TrashLogDialog({ log, onMoved, onClose }: { log: StudyLog; onMoved: () => void; onClose: () => void }) {
  const trashLog = useStudyLogStore((state) => state.trashLog);

  return <WorkspaceDialog title="删除学习日志" action="移入回收站" destructive onClose={onClose} onSave={() => {
      trashLog(log.id);
      onMoved();
    }}>
      <p>将 {log.date} 的整篇学习日志及其中的所有小节移入回收站？可在「数据管理」中恢复正文、图片和关联资料。</p>
    </WorkspaceDialog>;
}
