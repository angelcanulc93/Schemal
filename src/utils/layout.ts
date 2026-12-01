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

  // Layout top-level nodes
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

  for (const node of topLevelNodes) {
    const width =
      node.type === 'groupNode'
        ? Number((node.style?.width as number | undefined) ?? node.measured?.width ?? 440)
        : NODE_WIDTH;
    const height =
      node.type === 'groupNode'
        ? Number((node.style?.height as number | undefined) ?? node.measured?.height ?? 280)
        : NODE_HEIGHT;
    g.setNode(node.id, { width, height });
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
    if (!pos) return node;
    const width =
      node.type === 'groupNode'
        ? Number((node.style?.width as number | undefined) ?? node.measured?.width ?? 440)
        : NODE_WIDTH;
    const height =
      node.type === 'groupNode'
        ? Number((node.style?.height as number | undefined) ?? node.measured?.height ?? 280)
        : NODE_HEIGHT;

    return {
      ...node,
      position: {
        x: Math.round(pos.x - width / 2),
        y: Math.round(pos.y - height / 2),
      },
    };
  });

  // Also arrange children inside each group cleanly
  const childrenByParent = new Map<string, AppNode[]>();
  for (const child of childNodes) {
    if (!child.parentId) continue;
    const list = childrenByParent.get(child.parentId) ?? [];
    list.push(child);
    childrenByParent.set(child.parentId, list);
  }

  const layoutedChildren: AppNode[] = [];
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
      childGraph.setNode(child.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
    }
    for (const edge of edges) {
      if (childSet.has(edge.source) && childSet.has(edge.target)) {
        childGraph.setEdge(edge.source, edge.target);
      }
    }
    dagre.layout(childGraph);

    for (const child of children) {
      const pos = childGraph.node(child.id);
      layoutedChildren.push({
        ...child,
        position: pos
          ? {
              x: Math.round(pos.x - NODE_WIDTH / 2),
              y: Math.round(pos.y - NODE_HEIGHT / 2),
            }
          : child.position,
      });
    }

    // Ensure parent container is big enough to wrap arranged children
    const parentIdx = layoutedTop.findIndex((p) => p.id === parentId);
    if (parentIdx >= 0) {
      const parentChildren = layoutedChildren.filter((c) => c.parentId === parentId);
      const maxX = Math.max(...parentChildren.map((c) => c.position.x + NODE_WIDTH), 360);
      const maxY = Math.max(...parentChildren.map((c) => c.position.y + NODE_HEIGHT), 220);
      const parentNode = layoutedTop[parentIdx];
      layoutedTop[parentIdx] = {
        ...parentNode,
        style: {
          ...parentNode.style,
          width: Math.max(Number(parentNode.style?.width ?? 0), maxX + 32),
          height: Math.max(Number(parentNode.style?.height ?? 0), maxY + 32),
        },
      };
    }
  }

  return [...layoutedTop, ...layoutedChildren];
}
