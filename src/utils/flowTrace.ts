import type { AppEdge, AppNode } from '../types/architecture';

export interface FlowTraceResult {
  nodeIds: Set<string>;
  edgeIds: Set<string>;
}

/**
 * Finds all upstream and downstream nodes and edges connected to the root node.
 * Useful in complex architectures to isolate an end-to-end request/data flow.
 */
export function computeFlowTrace(
  rootNodeId: string | null,
  _nodes: AppNode[],
  edges: AppEdge[]
): FlowTraceResult | null {
  if (!rootNodeId) return null;

  const nodeIds = new Set<string>([rootNodeId]);
  const edgeIds = new Set<string>();

  // Traverse downstream (source -> target) and upstream (target -> source)
  const traverse = (startId: string, mode: 'downstream' | 'upstream') => {
    const visited = new Set<string>([startId]);
    const queue: string[] = [startId];

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const edge of edges) {
        const direction = edge.data?.direction ?? 'forward';
        const isBidirectional = direction === 'bidirectional';

        const matchesDownstream =
          mode === 'downstream' &&
          ((edge.source === current && direction !== 'backward') ||
            (edge.target === current && (direction === 'backward' || isBidirectional)));

        const matchesUpstream =
          mode === 'upstream' &&
          ((edge.target === current && direction !== 'backward') ||
            (edge.source === current && (direction === 'backward' || isBidirectional)));

        if (matchesDownstream || matchesUpstream) {
          edgeIds.add(edge.id);
          const neighbor = edge.source === current ? edge.target : edge.source;
          nodeIds.add(neighbor);
          if (!visited.has(neighbor)) {
            visited.add(neighbor);
            queue.push(neighbor);
          }
        }
      }
    }
  };

  traverse(rootNodeId, 'downstream');
  traverse(rootNodeId, 'upstream');

  return { nodeIds, edgeIds };
}
