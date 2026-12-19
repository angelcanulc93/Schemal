import type {
  AppEdge,
  AppNode,
  ArchProject,
  CatalogItem,
  FlowEdgeData,
} from '../types/architecture';

export interface HistorySnapshot {
  nodes: AppNode[];
  edges: AppEdge[];
}

export const DEFAULT_EDGE_DATA: FlowEdgeData = {
  direction: 'forward',
  speed: 'normal',
  color: '#2563eb',
  pathType: 'smoothstep',
};

/** Quita la selección conservando la referencia si no había nada seleccionado. */
export function deselectAll<T extends { selected?: boolean }>(items: T[]): T[] {
  return items.some((i) => i.selected)
    ? items.map((i) => (i.selected ? { ...i, selected: false } : i))
    : items;
}

export function createNodeFromCatalog(
  item: CatalogItem,
  position: { x: number; y: number }
): AppNode {
  const uid = `${item.id}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;

  if (item.nodeType === 'groupNode') {
    return {
      id: uid,
      type: 'groupNode',
      position,
      style: { width: 420, height: 280 },
      zIndex: -1,
      data: {
        label: item.defaultLabel,
        subtitle: item.defaultSubtitle,
        color: item.color,
        category: item.category,
      },
    };
  }

  if (item.nodeType === 'flowchartNode') {
    return {
      id: uid,
      type: 'flowchartNode',
      position,
      data: {
        label: item.defaultLabel,
        subtitle: item.defaultSubtitle,
        techName: item.techName,
        shape: item.flowchartShape ?? 'process',
        category: item.category,
        color: item.color,
      },
    };
  }

  return {
    id: uid,
    type: 'techNode',
    position,
    data: {
      label: item.defaultLabel,
      subtitle: item.defaultSubtitle,
      techName: item.techName,
      category: item.category,
      iconKind: item.iconKind,
      iconKey: item.iconKey,
      color: item.color,
      health: 'healthy',
      port: item.defaultPort,
      notes: '',
    },
  };
}

export function getNodeBoxSize(node: AppNode): { width: number; height: number } {
  const defaultW = node.type === 'groupNode' ? 420 : 200;
  const defaultH = node.type === 'groupNode' ? 280 : 80;
  const rawW = node.width ?? (node.style?.width as number | undefined) ?? node.measured?.width;
  const rawH = node.height ?? (node.style?.height as number | undefined) ?? node.measured?.height;
  const width = Number(rawW);
  const height = Number(rawH);
  return {
    width: Number.isFinite(width) && width > 0 ? width : defaultW,
    height: Number.isFinite(height) && height > 0 ? height : defaultH,
  };
}

export function groupContains(group: AppNode, x: number, y: number): boolean {
  const { width, height } = getNodeBoxSize(group);
  return (
    x >= group.position.x &&
    x <= group.position.x + width &&
    y >= group.position.y &&
    y <= group.position.y + height
  );
}

export function ensureParentsBeforeChildren(nds: AppNode[]): AppNode[] {
  const groups = nds.filter((n) => n.type === 'groupNode');
  const others = nds.filter((n) => n.type !== 'groupNode');
  return [...groups, ...others];
}

export function sanitizeNodes(nds: AppNode[]): AppNode[] {
  return ensureParentsBeforeChildren(
    nds.map((n) => {
      const cleaned = { ...n, selected: false, dragging: false };
      if ('extent' in cleaned) {
        delete cleaned.extent;
      }
      return cleaned as AppNode;
    })
  );
}

export function sanitizeEdges(eds: AppEdge[]): AppEdge[] {
  return eds.map((e) => {
    const cleanData = e.data ? { ...e.data } : undefined;
    if (cleanData) {
      delete (cleanData as Record<string, unknown>).paused;
      delete (cleanData as Record<string, unknown>).speedMultiplier;
    }
    const cleanStyle = e.style ? { ...e.style } : undefined;
    if (cleanStyle && 'opacity' in cleanStyle) {
      delete cleanStyle.opacity;
    }
    return {
      ...e,
      selected: false,
      ...(cleanStyle && Object.keys(cleanStyle).length > 0 ? { style: cleanStyle } : { style: undefined }),
      ...(cleanData ? { data: cleanData } : {}),
    } as AppEdge;
  });
}

export function getAbsolutePosition(node: AppNode, allNodes: AppNode[]): { x: number; y: number } {
  if (!node.parentId) return node.position;
  const parent = allNodes.find((n) => n.id === node.parentId);
  if (!parent) return node.position;
  return {
    x: parent.position.x + node.position.x,
    y: parent.position.y + node.position.y,
  };
}

/** Huella del grafo: ignora selección y medidas para detectar solo cambios reales. */
export function getSnapshotSignature(snapNodes: AppNode[], snapEdges: AppEdge[]): string {
  return JSON.stringify({
    nodes: snapNodes.map((n) => ({
      id: n.id,
      type: n.type,
      x: Math.round(n.position.x),
      y: Math.round(n.position.y),
      parentId: n.parentId ?? null,
      w: n.width ?? n.style?.width ?? null,
      h: n.height ?? n.style?.height ?? null,
      data: n.data,
    })),
    edges: snapEdges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sh: e.sourceHandle ?? null,
      th: e.targetHandle ?? null,
      data: e.data,
    })),
  });
}

export function getProjectSignature(
  meta: Pick<ArchProject, 'id' | 'name' | 'description'>,
  snapNodes: AppNode[],
  snapEdges: AppEdge[]
): string {
  return JSON.stringify({
    id: meta.id,
    name: meta.name,
    description: meta.description,
    graph: getSnapshotSignature(snapNodes, snapEdges),
  });
}
