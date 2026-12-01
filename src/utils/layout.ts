import dagre from '@dagrejs/dagre';
import type { AppEdge, AppNode } from '../types/architecture';

export type LayoutDirection = 'LR' | 'TB';

const NODE_WIDTH = 210;
const NODE_HEIGHT = 86;

/**
 * Automatically arranges top-level nodes (and children within groups) using Dagre.
 */
export function applyAutoLayout(
  nodes: AppNode[],
  edges: AppEdge[],
  direction: LayoutDirection = 'LR'
): AppNode[] {
  const topLevelNodes = nodes.filter((n) => !n.parentId);
  const childNodes = nodes.filter((n) => Boolean(n.parentId));

  const getLeafDimensions = (node: AppNode) => ({
    width: Math.max(72, Math.round(node.measured?.width ?? NODE_WIDTH)),
    height: Math.max(56, Math.round(node.measured?.height ?? NODE_HEIGHT)),
  });

  // 1. Arrange children inside each group first so groups have accurate sizes before top-level layout
  const childrenByParent = new Map<string, AppNode[]>();
  for (const child of childNodes) {
    if (!child.parentId) continue;
    const list = childrenByParent.get(child.parentId) ?? [];
    list.push(child);
    childrenByParent.set(child.parentId, list);
  }

  const layoutedChildren: AppNode[] = [];
  const computedGroupSizes = new Map<string, { width: number; height: number }>();

  for (const [parentId, children] of childrenByParent.entries()) {
    const childGraph = new dagre.graphlib.Graph();
    childGraph.setDefaultEdgeLabel(() => ({}));
    childGraph.setGraph({
      rankdir: direction,
      nodesep: 36,
      ranksep: 60,
      marginx: 28,
      marginy: 54,
    });

    const childSet = new Set(children.map((c) => c.id));
    for (const child of children) {
      childGraph.setNode(child.id, getLeafDimensions(child));
    }
    for (const edge of edges) {
      if (childSet.has(edge.source) && childSet.has(edge.target)) {
        childGraph.setEdge(edge.source, edge.target);
      }
    }
    dagre.layout(childGraph);

    let maxX = 280;
    let maxY = 170;
    for (const child of children) {
      const dims = getLeafDimensions(child);
      const pos = childGraph.node(child.id);
      const nextPos = pos
        ? {
            x: Math.round(pos.x - dims.width / 2),
            y: Math.round(pos.y - dims.height / 2),
          }
        : child.position;
      maxX = Math.max(maxX, nextPos.x + dims.width);
      maxY = Math.max(maxY, nextPos.y + dims.height);
      layoutedChildren.push({
        ...child,
        position: nextPos,
      });
    }

    computedGroupSizes.set(parentId, {
      width: Math.ceil(maxX + 28),
      height: Math.ceil(maxY + 28),
    });
  }

  // 2. Layout top-level nodes using computed group sizes so zones never overlap neighbors
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: direction,
    nodesep: 55,
    ranksep: 95,
    marginx: 40,
    marginy: 40,
  });

  const topLevelIds = new Set(topLevelNodes.map((n) => n.id));
  const getTopDimensions = (node: AppNode) => {
    if (node.type === 'groupNode') {
      const computed = computedGroupSizes.get(node.id);
      if (computed) return computed;
      return {
        width: Number(node.width ?? (node.style?.width as number | undefined) ?? node.measured?.width ?? 440),
        height: Number(node.height ?? (node.style?.height as number | undefined) ?? node.measured?.height ?? 280),
      };
    }
    return getLeafDimensions(node);
  };

  for (const node of topLevelNodes) {
    g.setNode(node.id, getTopDimensions(node));
  }

  // Resolve parent node if edge connects inside a group
  const resolveTopLevel = (nodeId: string): string => {
    const found = nodes.find((n) => n.id === nodeId);
    return found?.parentId && topLevelIds.has(found.parentId) ? found.parentId : nodeId;
  };

  for (const edge of edges) {
    const src = resolveTopLevel(edge.source);
    const tgt = resolveTopLevel(edge.target);
    if (src !== tgt && topLevelIds.has(src) && topLevelIds.has(tgt)) {
      g.setEdge(src, tgt);
    }
  }

  dagre.layout(g);

  const layoutedTop = topLevelNodes.map((node) => {
    const pos = g.node(node.id);
    const dims = getTopDimensions(node);
    const nextPos = pos
      ? {
          x: Math.round(pos.x - dims.width / 2),
          y: Math.round(pos.y - dims.height / 2),
        }
      : node.position;

    if (node.type === 'groupNode' && computedGroupSizes.has(node.id)) {
      return {
        ...node,
        position: nextPos,
        width: dims.width,
        height: dims.height,
        style: {
          ...node.style,
          width: dims.width,
          height: dims.height,
        },
      };
    }

    return {
      ...node,
      position: nextPos,
    };
  });

  return [...layoutedTop, ...layoutedChildren];
}
