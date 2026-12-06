import { useEffect, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import type { StudyPeriod, StudyPlanItem } from '../../utils/studyPlan';

const PLAN_DRAG_TYPE = 'application/x-learning-assistant-study-plan';

interface DragMotionHandle {
  markMoved: () => void;
  cancel: () => void;
}

function startPlanDragMotion(
  card: HTMLElement,
  event: Pick<DragEvent, 'clientX' | 'clientY'>,
  transfer: DataTransfer,
  onEnd: () => void,
): DragMotionHandle | undefined {
  const slot = card.parentElement;
  if (!slot) return;
  const bounds = card.getBoundingClientRect();
  const offsetX = event.clientX - bounds.left;
  const offsetY = event.clientY - bounds.top;
  const image = document.createElement('canvas');
  image.width = image.height = 1;
  image.className = 'study-plan-drag-image';
  document.body.append(image);
  transfer.setDragImage(image, 0, 0);

  slot.style.minHeight = `${bounds.height}px`;
  card.style.width = `${bounds.width}px`;
  card.style.height = `${bounds.height}px`;
  card.style.translate = `${bounds.left}px ${bounds.top}px`;
  card.dataset.dragMotion = 'moving';
  card.setAttribute('popover', 'manual');
  card.showPopover();

  let animation: Animation | undefined;
  let frame = 0;
  let moved = false;
  let x = event.clientX;
  let y = event.clientY;
  const position = () => {
    frame = 0;
    card.style.translate = `${x - offsetX}px ${y - offsetY}px`;
  };
  const move = (dragEvent: globalThis.DragEvent) => {
    if (!dragEvent.clientX && !dragEvent.clientY) return;
    x = dragEvent.clientX;
    y = dragEvent.clientY;
    if (!frame) frame = window.requestAnimationFrame(position);
  };
  const removeListeners = () => {
    document.removeEventListener('dragover', move, true);
    document.removeEventListener('dragend', finish, true);
    if (frame) {
      window.cancelAnimationFrame(frame);
      frame = 0;
    }
    image.remove();
  };
  const clear = () => {
    removeListeners();
    animation?.cancel();
    if (card.matches(':popover-open')) card.hidePopover();
    card.removeAttribute('popover');
    delete card.dataset.dragMotion;
    card.style.removeProperty('width');
    card.style.removeProperty('height');
    card.style.removeProperty('translate');
    slot.style.removeProperty('min-height');
  };
  const finish = () => {
    removeListeners();
    onEnd();
    if (moved || !slot.getClientRects().length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      clear();
      return;
    }
    position();
    card.dataset.dragMotion = 'returning';
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      const target = slot.getBoundingClientRect();
      animation = card.animate([
        { translate: card.style.translate },
        { translate: `${target.left}px ${target.top}px` },
      ], { duration: 170, easing: 'cubic-bezier(.2,.75,.3,1)', fill: 'forwards' });
      animation.onfinish = clear;
    });
  };
  document.addEventListener('dragover', move, true);
  document.addEventListener('dragend', finish, true);
  return {
    markMoved: () => { moved = true; },
    cancel: clear,
  };
}

export default function useStudyPlanDrag(enabled: boolean, onMove: (item: StudyPlanItem, period: StudyPeriod) => boolean | void) {
  const item = useRef<StudyPlanItem>(undefined);
  const motion = useRef<DragMotionHandle>(undefined);
  const [draggingId, setDraggingId] = useState<string>();
  const [destination, setDestination] = useState<StudyPeriod>();

  const stop = () => {
    item.current = undefined;
    setDraggingId(undefined);
    setDestination(undefined);
  };

  useEffect(() => () => {
    motion.current?.cancel();
    motion.current = undefined;
  }, []);

  const accept = (event: DragEvent<HTMLElement>, period: StudyPeriod) => {
    const source = item.current;
    if (!enabled || !source || source.period === period || !event.dataTransfer.types.includes(PLAN_DRAG_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    return source;
  };

  return {
    enabled,
    draggingId,
    dropTarget: destination,
    rowProps: (source: StudyPlanItem) => ({
      draggable: enabled,
      onDragStart: (event: DragEvent<HTMLDivElement>) => {
        if (!enabled || event.target !== event.currentTarget) return;
        event.dataTransfer.setData(PLAN_DRAG_TYPE, source.id);
        event.dataTransfer.effectAllowed = 'move';
        item.current = source;
        setDraggingId(source.id);
        motion.current?.cancel();
        motion.current = startPlanDragMotion(event.currentTarget, event, event.dataTransfer, () => {
          motion.current = undefined;
          stop();
        });
      },
      onDragEnd: () => {
        if (!motion.current) stop();
      },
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
        if (id === source.id) {
          const moved = onMove(source, period);
          if (moved !== false) {
            motion.current?.markMoved();
            motion.current?.cancel();
            motion.current = undefined;
          }
        }
        stop();
      },
    }),
  };
}
