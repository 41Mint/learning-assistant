import type { ReactNode } from 'react';
import { orderStudyPlanItems, studyPlanPriorityIndex, STUDY_PERIODS, STUDY_PRIORITIES } from '../../utils/studyPlan';
import type { StudyPeriod, StudyPlanItem } from '../../utils/studyPlan';
import type useStudyPlanDrag from './useStudyPlanDrag';

export interface PlanItemDetails {
  label: string;
  status?: string;
  goalLabel?: string;
}

export default function StudyPlanPeriods({ items, describe, periodActions, periodEditor, itemTitle, itemEditor, actions, drag }: {
  items: StudyPlanItem[];
  describe?: (item: StudyPlanItem) => PlanItemDetails;
  periodActions?: (period: StudyPeriod, label: string) => ReactNode;
  periodEditor?: (period: StudyPeriod) => ReactNode;
  itemTitle?: (item: StudyPlanItem, label: string) => ReactNode;
  itemEditor?: (item: StudyPlanItem) => ReactNode;
  actions?: (item: StudyPlanItem, label: string) => ReactNode;
  drag?: ReturnType<typeof useStudyPlanDrag>;
}) {
  const ordered = orderStudyPlanItems(items);
  return <div className="study-plan-periods">
    {STUDY_PERIODS.map(({ id, label }) => {
      const planned = ordered.filter(({ period }) => period === id);
      if (!periodActions && !planned.length) return null;
      const isDropTarget = drag?.dropTarget === id;
      return <section className="study-plan-period" aria-label={label} key={id} {...drag?.periodProps(id)}>
        <div className="study-plan-period-heading">
          <div className="study-plan-period-title">
            <h3>{label}</h3>
            {planned.length > 0 && <span className="study-plan-period-count" aria-hidden="true">{planned.length}</span>}
          </div>
          {periodActions?.(id, label)}
        </div>
        {periodEditor?.(id)}
        {planned.length ? <ul className="study-plan-items">
          {planned.map((item) => {
            const detail = describe?.(item) ?? { label: item.target.label };
            const kind = item.target.type === 'task' ? '任务' : '练习';
            const priority = STUDY_PRIORITIES[studyPlanPriorityIndex(item)];
            return <li key={item.id} className="study-plan-item-slot" data-plan-item={item.id}
              data-dragging={drag?.draggingId === item.id || undefined}>
              <div className="study-plan-item" {...drag?.rowProps(item)}>
                <div className="study-plan-item-row">
                  {drag && <span aria-hidden="true" className="study-plan-drag-handle" title={drag.enabled ? '拖动调整时段' : undefined}>⠿</span>}
                  <div className="study-plan-item-description">
                    {itemTitle?.(item, detail.label) ?? <span className="study-plan-item-text">{detail.label}</span>}
                    {item.note && <p className="study-plan-note">{item.note}</p>}
                  </div>
                  <div className="study-plan-item-tail">
                    <div className="study-plan-item-meta">
                      {detail.status && <small className="study-plan-muted">{detail.status}</small>}
                      {item.completed && <small className="study-plan-completed-badge">安排已完成</small>}
                      {detail.goalLabel && <small className="study-plan-goal-badge">{detail.goalLabel}</small>}
                      <small className="study-plan-kind">{kind}</small>
                      <small className="study-plan-priority" data-priority={priority.id}>{priority.label}优先级</small>
                    </div>
                    {actions && <div className="study-plan-item-actions">{actions(item, detail.label)}</div>}
                  </div>
                </div>
                {itemEditor?.(item)}
              </div>
            </li>;
          })}
        </ul> : !isDropTarget && <p className="study-plan-muted study-plan-empty">暂无安排</p>}
        {isDropTarget && <div className="study-plan-drop-hint" aria-hidden="true">松开移至{label}</div>}
      </section>;
    })}
  </div>;
}
