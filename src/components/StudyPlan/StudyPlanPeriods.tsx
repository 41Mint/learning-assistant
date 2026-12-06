import type { ReactNode } from 'react';
import { STUDY_PERIODS, STUDY_PRIORITIES } from '../../utils/studyPlan';
import type { StudyPeriod, StudyPlanItem } from '../../utils/studyPlan';
import type useStudyPlanDrag from './useStudyPlanDrag';

interface PlanItemDetails {
  label: string;
  status?: string;
}

function priorityIndex(item: StudyPlanItem) {
  return STUDY_PRIORITIES.findIndex(({ id }) => id === (item.priority ?? 'normal'));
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
  return <div className="study-plan-periods">
    {STUDY_PERIODS.map(({ id, label }) => {
      const planned = items.filter(({ period }) => period === id).sort((first, second) => priorityIndex(first) - priorityIndex(second));
      if (!periodActions && !planned.length) return null;
      return <section className="study-plan-period" aria-label={label} key={id} {...drag?.periodProps(id)}>
        <div className="study-plan-period-heading">
          <h3>{label}</h3>
          {periodActions?.(id, label)}
        </div>
        {periodEditor?.(id)}
        {planned.length ? <ul className="study-plan-items">
          {planned.map((item) => {
            const detail = describe?.(item) ?? { label: item.target.label };
            const kind = item.target.type === 'task' ? '任务' : '练习';
            const priority = STUDY_PRIORITIES[priorityIndex(item)];
            return <li key={item.id} className="study-plan-item" data-plan-item={item.id} {...drag?.rowProps(item)}>
              <div className="study-plan-item-row">
                {drag && <span aria-hidden="true" className="study-plan-drag-handle" title={drag.enabled ? '拖动调整时段' : undefined}>⠿</span>}
                <div className="study-plan-item-description">
                  {itemTitle?.(item, detail.label) ?? <span>{detail.label}</span>}
                  <div className="study-plan-item-meta">
                    <small className="study-plan-muted">{kind}{detail.status && ` · ${detail.status}`}</small>
                    <small className="study-plan-priority" data-priority={priority.id}>{priority.label}优先级</small>
                  </div>
                  {item.note && <p className="study-plan-note">{item.note}</p>}
                </div>
                {actions && <div className="study-plan-item-actions">{actions(item, detail.label)}</div>}
              </div>
              {itemEditor?.(item)}
            </li>;
          })}
        </ul> : <p className="study-plan-muted">暂无安排</p>}
      </section>;
    })}
  </div>;
}
