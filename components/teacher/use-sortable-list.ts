'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseSortableListOptions<T> {
  groupId: string;
  items: readonly T[];
  getId: (item: T) => string;
  disabled?: boolean;
  onCommitOrder: (reorderedItems: T[], orderedIds: string[]) => Promise<void> | void;
}

/**
 * Hook pengurutan Drag-and-Drop berbasis Pointer Events + Keyboard (ArrowUp/ArrowDown)
 * agar berjalan mulus di mouse desktop, sentuh tablet, dan pembaca layar tanpa dependensi tambahan.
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
  const dragStateRef = useRef<{ activeId: string; overId: string | null } | null>(null);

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

  useEffect(() => {
    if (!draggingId) return;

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
      const hovered = resolveHoveredId(event.clientY);
      if (hovered && dragStateRef.current) {
        dragStateRef.current.overId = hovered;
        setOverId(hovered);
      }
    }

    function finishDrag() {
      const current = dragStateRef.current;
      dragStateRef.current = null;
      setDraggingId(null);
      setOverId(null);
      if (current?.activeId && current.overId && current.activeId !== current.overId) {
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
  }, [draggingId, groupId, commitMove]);

  function getHandleProps(id: string, label: string) {
    return {
      type: 'button' as const,
      disabled,
      'aria-label': `Seret atau tekan panah atas/bawah untuk mengurutkan ${label}`,
      onPointerDown: (event: React.PointerEvent) => {
        if (disabled) return;
        event.preventDefault();
        event.stopPropagation();
        dragStateRef.current = { activeId: id, overId: id };
        setDraggingId(id);
        setOverId(id);
      },
      onKeyDown: (event: React.KeyboardEvent) => {
        if (disabled) return;
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        const list = [...itemsRef.current];
        const idx = list.findIndex((item) => getIdRef.current(item) === id);
        if (idx === -1) return;
        const swapIdx = event.key === 'ArrowUp' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= list.length) return;
        const targetId = getIdRef.current(list[swapIdx]!);
        commitMove(id, targetId);
      },
    };
  }

  return {
    draggingId,
    overId,
    getHandleProps,
  };
}
