import { useRef, useState } from 'react';
import type { DragEvent } from 'react';
import type { StudyPeriod, StudyPlanItem } from '../../utils/studyPlan';

const PLAN_DRAG_TYPE = 'application/x-learning-assistant-study-plan';

export default function useStudyPlanDrag(enabled: boolean, onMove: (item: StudyPlanItem, period: StudyPeriod) => void) {
  const item = useRef<StudyPlanItem>(undefined);
  const [draggingId, setDraggingId] = useState<string>();
  const [destination, setDestination] = useState<StudyPeriod>();

  const stop = () => {
    item.current = undefined;
    setDraggingId(undefined);
    setDestination(undefined);
  };
  const accept = (event: DragEvent<HTMLElement>, period: StudyPeriod) => {
    const source = item.current;
    if (!enabled || !source || source.period === period || !event.dataTransfer.types.includes(PLAN_DRAG_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    return source;
  };

  return {
    enabled,
    rowProps: (source: StudyPlanItem) => ({
      draggable: enabled,
      'data-dragging': draggingId === source.id || undefined,
      onDragStart: (event: DragEvent<HTMLLIElement>) => {
        if (!enabled || event.target !== event.currentTarget) return;
        event.dataTransfer.setData(PLAN_DRAG_TYPE, source.id);
        event.dataTransfer.effectAllowed = 'move';
        item.current = source;
        setDraggingId(source.id);
      },
      onDragEnd: stop,
    }),
    periodProps: (period: StudyPeriod) => ({
      'data-drop-target': destination === period || undefined,
      onDragOver: (event: DragEvent<HTMLElement>) => {
        if (accept(event, period)) setDestination(period);
      },
      onDragLeave: (event: DragEvent<HTMLElement>) => {
        if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) {
          setDestination((current) => current === period ? undefined : current);
        }
      },
      onDrop: (event: DragEvent<HTMLElement>) => {
        const source = accept(event, period);
        if (!source) return;
        const id = event.dataTransfer.getData(PLAN_DRAG_TYPE);
        stop();
        if (id === source.id) onMove(source, period);
      },
    }),
  };
}
