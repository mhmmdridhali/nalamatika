'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseSortableListOptions<T> {
  groupId: string;
  items: readonly T[];
  getId: (item: T) => string;
  disabled?: boolean;
  onCommitOrder: (reorderedItems: T[], orderedIds: string[]) => Promise<void> | void;
}

const DRAG_THRESHOLD_PX = 6;

/**
 * Hook pengurutan Drag-and-Drop berbasis Pointer Events + Keyboard (ArrowUp/ArrowDown)
 * dengan ambang batas seret minimal 6px dan helper pindah baris ↑/↓.
 */
export function useSortableList<T>({
  groupId,
  items,
  getId,
  disabled = false,
  onCommitOrder,
}: UseSortableListOptions<T>) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [pendingDragId, setPendingDragId] = useState<string | null>(null);
  const dragStateRef = useRef<{
    activeId: string;
    overId: string | null;
    startY: number;
    activated: boolean;
  } | null>(null);

  const itemsRef = useRef(items);
  const getIdRef = useRef(getId);
  const onCommitRef = useRef(onCommitOrder);

  useEffect(() => {
    itemsRef.current = items;
    getIdRef.current = getId;
    onCommitRef.current = onCommitOrder;
  });

  const commitMove = useCallback((sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    const list = [...itemsRef.current];
    const fromIdx = list.findIndex((item) => getIdRef.current(item) === sourceId);
    const toIdx = list.findIndex((item) => getIdRef.current(item) === targetId);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;

    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved!);
    const orderedIds = list.map((item) => getIdRef.current(item));
    void onCommitRef.current(list, orderedIds);
  }, []);

  const moveItem = useCallback(
    (id: string, direction: 'up' | 'down') => {
      if (disabled) return;
      const list = [...itemsRef.current];
      const idx = list.findIndex((item) => getIdRef.current(item) === id);
      if (idx === -1) return;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= list.length) return;
      const targetId = getIdRef.current(list[swapIdx]!);
      commitMove(id, targetId);
    },
    [disabled, commitMove],
  );

  useEffect(() => {
    if (!pendingDragId) return;

    function resolveHoveredId(clientY: number): string | null {
      const nodes = Array.from(
        document.querySelectorAll<HTMLElement>(`[data-sortable-group="${groupId}"]`),
      );
      if (nodes.length === 0) return null;

      let closestId: string | null = null;
      let closestDist = Number.POSITIVE_INFINITY;

      for (const el of nodes) {
        const rect = el.getBoundingClientRect();
        if (rect.height === 0) continue;
        const midY = rect.top + rect.height / 2;
        const dist = Math.abs(clientY - midY);
        if (dist < closestDist) {
          closestDist = dist;
          closestId = el.dataset.sortableId ?? null;
        }
      }
      return closestId;
    }

    function handlePointerMove(event: PointerEvent) {
      const state = dragStateRef.current;
      if (!state) return;

      if (!state.activated) {
        if (Math.abs(event.clientY - state.startY) < DRAG_THRESHOLD_PX) {
          return;
        }
        state.activated = true;
        setDraggingId(state.activeId);
        setOverId(state.activeId);
      }

      const hovered = resolveHoveredId(event.clientY);
      if (hovered) {
        state.overId = hovered;
        setOverId(hovered);
      }
    }

    function finishDrag() {
      const current = dragStateRef.current;
      dragStateRef.current = null;
      setPendingDragId(null);
      setDraggingId(null);
      setOverId(null);
      if (
        current?.activated &&
        current.activeId &&
        current.overId &&
        current.activeId !== current.overId
      ) {
        commitMove(current.activeId, current.overId);
      }
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
    };
  }, [pendingDragId, groupId, commitMove]);

  function getHandleProps(id: string, label: string) {
    return {
      type: 'button' as const,
      disabled,
      'aria-label': `Seret atau tekan panah atas/bawah untuk mengurutkan ${label}`,
      onPointerDown: (event: React.PointerEvent) => {
        if (disabled) return;
        event.preventDefault();
        event.stopPropagation();
        dragStateRef.current = {
          activeId: id,
          overId: id,
          startY: event.clientY,
          activated: false,
        };
        setPendingDragId(id);
      },
      onKeyDown: (event: React.KeyboardEvent) => {
        if (disabled) return;
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        moveItem(id, event.key === 'ArrowUp' ? 'up' : 'down');
      },
    };
  }

  return {
    draggingId,
    overId,
    moveItem,
    getHandleProps,
  };
}
