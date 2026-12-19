import { useCallback, useRef, useState, type MutableRefObject } from 'react';
import type { AppEdge, AppNode } from '../types/architecture';
import {
  getSnapshotSignature,
  sanitizeEdges,
  sanitizeNodes,
  type HistorySnapshot,
} from '../utils/graph';

const MAX_HISTORY = 50;
const GROUP_WINDOW_MS = 650;

/** Pilas de deshacer/rehacer, acotadas y sin estados repetidos. */
export function useHistory(
  nodesRef: MutableRefObject<AppNode[]>,
  edgesRef: MutableRefObject<AppEdge[]>,
  onRestore: (snapshot: HistorySnapshot) => void
) {
  const [past, setPast] = useState<HistorySnapshot[]>([]);
  const [future, setFuture] = useState<HistorySnapshot[]>([]);
  const lastEditRef = useRef({ key: '', at: 0 });

  const pushHistory = useCallback(
    (snapshotNodes: AppNode[], snapshotEdges: AppEdge[]) => {
      const sig = getSnapshotSignature(snapshotNodes, snapshotEdges);
      setPast((prev) => {
        const last = prev[prev.length - 1];
        if (last && getSnapshotSignature(last.nodes, last.edges) === sig) {
          return prev;
        }
        return [
          ...prev.slice(-(MAX_HISTORY - 1)),
          {
            nodes: sanitizeNodes(structuredClone(snapshotNodes)),
            edges: sanitizeEdges(structuredClone(snapshotEdges)),
          },
        ];
      });
      setFuture([]);
    },
    []
  );

  /**
   * Guarda el estado previo a una edición. Con `groupKey`, las ediciones seguidas del mismo
   * campo (teclear, deslizar, mover con flechas) cuentan como un solo paso.
   */
  const recordEdit = useCallback(
    (groupKey?: string) => {
      const now = Date.now();
      const last = lastEditRef.current;
      if (!groupKey || last.key !== groupKey || now - last.at > GROUP_WINDOW_MS) {
        pushHistory(nodesRef.current, edgesRef.current);
      }
      lastEditRef.current = { key: groupKey ?? '', at: now };
    },
    [edgesRef, nodesRef, pushHistory]
  );

  const takeSnapshot = useCallback(
    (): HistorySnapshot => ({
      nodes: sanitizeNodes(structuredClone(nodesRef.current)),
      edges: sanitizeEdges(structuredClone(edgesRef.current)),
    }),
    [edgesRef, nodesRef]
  );

  const undo = useCallback(() => {
    const previous = past[past.length - 1];
    if (!previous) return;
    const current = takeSnapshot();
    lastEditRef.current = { key: '', at: 0 };
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [current, ...f]);
    onRestore(previous);
  }, [onRestore, past, takeSnapshot]);

  const redo = useCallback(() => {
    const next = future[0];
    if (!next) return;
    const current = takeSnapshot();
    lastEditRef.current = { key: '', at: 0 };
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, current]);
    onRestore(next);
  }, [future, onRestore, takeSnapshot]);

  const resetHistory = useCallback(() => {
    setPast([]);
    setFuture([]);
    lastEditRef.current = { key: '', at: 0 };
  }, []);

  return {
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    pushHistory,
    recordEdit,
    undo,
    redo,
    resetHistory,
  };
}
