import { createContext, useContext } from 'react';
import type { EdgeWaypoint } from '../types/architecture';

export interface EdgeEditingContextValue {
  previewWaypoints: (edgeId: string, waypoints: EdgeWaypoint[]) => void;
  beginEdgeHistory: () => void;
  commitEdgeHistory: (changed: boolean) => void;
  removeWaypoint: (edgeId: string, index: number) => void;
  selectEdge: (edgeId: string) => void;
  canEditWaypoints: boolean;
}

const noop = () => {};

export const EdgeEditingContext = createContext<EdgeEditingContextValue>({
  previewWaypoints: noop,
  beginEdgeHistory: noop,
  commitEdgeHistory: noop,
  removeWaypoint: noop,
  selectEdge: noop,
  canEditWaypoints: true,
});

export function useEdgeEditing(): EdgeEditingContextValue {
  return useContext(EdgeEditingContext);
}
