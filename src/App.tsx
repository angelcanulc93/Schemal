import '@xyflow/react/dist/style.css';
import {
  addEdge,
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  reconnectEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type EdgeChange,
  type EdgeTypes,
  type NodeChange,
  type NodeTypes,
  type OnNodeDrag,
} from '@xyflow/react';
import {
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import { AnimatedFlowEdge } from './components/canvas/AnimatedFlowEdge';
import { FlowchartNode } from './components/canvas/FlowchartNode';
import { GroupNode } from './components/canvas/GroupNode';
import { TechNode } from './components/canvas/TechNode';
import { InspectorPanel } from './components/layout/InspectorPanel';
import { ModulePalette } from './components/layout/ModulePalette';
import { TopBar } from './components/layout/TopBar';
import type {
  AppEdge,
  AppNode,
  ArchProject,
  CatalogItem,
  EdgeWaypoint,
  FlowchartNodeData,
  FlowEdgeData,
  GroupNodeData,
  TechNodeData,
} from './types/architecture';
import { CanvasHud, type InteractionMode } from './components/canvas/CanvasHud';
import { LazyModal } from './components/modals/LazyModal';
import { IS_EMBED } from './config';
import { useFullscreen } from './hooks/useFullscreen';
import { useHistory } from './hooks/useHistory';
import { useProjects } from './hooks/useProjects';
import { useTheme } from './hooks/useTheme';
import { EdgeEditingContext } from './context/EdgeEditingContext';
import { computeFlowTrace } from './utils/flowTrace';
import { applyAutoLayout, type LayoutDirection } from './utils/layout';
import {
  DEFAULT_EDGE_DATA,
  createNodeFromCatalog,
  deselectAll,
  ensureParentsBeforeChildren,
  getAbsolutePosition,
  getNodeBoxSize,
  getSnapshotSignature,
  groupContains,
  sanitizeEdges,
  sanitizeNodes,
  type HistorySnapshot,
} from './utils/graph';

const CustomNodeModal = lazy(async () => ({
  default: (await import('./components/modals/CustomNodeModal')).CustomNodeModal,
}));
const ExportModal = lazy(async () => ({
  default: (await import('./components/modals/ExportModal')).ExportModal,
}));
const ProjectsModal = lazy(async () => ({
  default: (await import('./components/modals/ProjectsModal')).ProjectsModal,
}));
const ShareBlueprintModal = lazy(async () => ({
  default: (await import('./components/modals/ShareBlueprintModal')).ShareBlueprintModal,
}));

const nodeTypes: NodeTypes = {
  techNode: TechNode,
  groupNode: GroupNode,
  flowchartNode: FlowchartNode,
};

const edgeTypes: EdgeTypes = {
  animatedFlow: AnimatedFlowEdge,
};

function SchemalWorkspace() {
  const reactFlow = useReactFlow<AppNode, AppEdge>();
  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);

  const [nodes, setNodes, onNodesChange] = useNodesState<AppNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<AppEdge>([]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  const { theme, toggleTheme } = useTheme();

  const [notice, setNotice] = useState<string | null>(null);

  // Simulation & Focus
  const [isPlaying, setIsPlaying] = useState(true);
  const [speedMultiplier, setSpeedMultiplier] = useState(1);
  const [focusNodeId, setFocusNodeId] = useState<string | null>(null);

  // Modals & Layout panels
  const [projectsModalOpen, setProjectsModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [customNodeModalOpen, setCustomNodeModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const anyModalOpen =
    projectsModalOpen || exportModalOpen || customNodeModalOpen || shareModalOpen;

  const [leftSidebarOpen, setLeftSidebarOpen] = useState(!IS_EMBED);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(!IS_EMBED);
  const [interactionMode, setInteractionMode] = useState<InteractionMode>(
    IS_EMBED ? 'pan' : 'move'
  );
  const isCanvasLocked = interactionMode === 'pan';
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const edgesRef = useRef(edges);
  edgesRef.current = edges;
  const interactionModeRef = useRef(interactionMode);
  interactionModeRef.current = interactionMode;
  const leaveConnectMode = useCallback(() => {
    setInteractionMode((mode) => (mode === 'connect' ? 'move' : mode));
    setConnectSourceId(null);
  }, []);
  const { isFullscreen, toggleFullscreen } = useFullscreen({
    leftSidebarOpen,
    rightSidebarOpen,
    setLeftSidebarOpen,
    setRightSidebarOpen,
    anyModalOpen,
    onEnter: leaveConnectMode,
  });
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;
  const edgeDragSnapshotRef = useRef<HistorySnapshot | null>(null);
  const resizeStartSnapshotRef = useRef<HistorySnapshot | null>(null);

  const restoreSnapshot = useCallback(
    (snap: HistorySnapshot) => {
      const nextNodeId = snap.nodes.some((n) => n.id === selectedNodeId) ? selectedNodeId : null;
      const nextEdgeId = snap.edges.some((e) => e.id === selectedEdgeId) ? selectedEdgeId : null;
      setNodes(snap.nodes.map((n) => ({ ...n, selected: n.id === nextNodeId })));
      setEdges(snap.edges.map((e) => ({ ...e, selected: e.id === nextEdgeId })));
      setSelectedNodeId(nextNodeId);
      setSelectedEdgeId(nextEdgeId);
      setFocusNodeId((id) => (snap.nodes.some((n) => n.id === id) ? id : null));
      setConnectSourceId((id) => (snap.nodes.some((n) => n.id === id) ? id : null));
    },
    [selectedEdgeId, selectedNodeId, setEdges, setNodes]
  );
  const { canUndo, canRedo, pushHistory, recordEdit, undo, redo, resetHistory } = useHistory(
    nodesRef,
    edgesRef,
    restoreSnapshot
  );

  const handleProjectLoaded = useCallback(() => {
    resetHistory();
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setFocusNodeId(null);
    setConnectSourceId(null);
  }, [resetHistory]);
  const {
    projects,
    activeProjectMeta,
    saveStatus,
    renameProject,
    handleSelectTemplate,
    handleCreateBlank,
    handleSelectProject,
    handleDuplicateProject,
    handleDeleteProject,
    handleImportProject,
    handleImportBackup,
  } = useProjects({
    nodes,
    edges,
    nodesRef,
    edgesRef,
    setNodes,
    setEdges,
    onProjectLoaded: handleProjectLoaded,
    onNotice: setNotice,
  });

  const clearCanvasSelection = useCallback(() => {
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setNodes(deselectAll);
    setEdges(deselectAll);
  }, [setEdges, setNodes]);

  const selectSingleEdge = useCallback(
    (edgeId: string, openInspector = false) => {
      setSelectedEdgeId(edgeId);
      setSelectedNodeId(null);
      setNodes(deselectAll);
      setEdges((eds) =>
        eds.map((e) =>
          e.id === edgeId
            ? e.selected
              ? e
              : { ...e, selected: true }
            : e.selected
            ? { ...e, selected: false }
            : e
        )
      );
      if (openInspector && !isFullscreenRef.current) {
        setRightSidebarOpen(true);
      }
    },
    [setEdges, setNodes]
  );

  const handleChangeInteractionMode = useCallback(
    (mode: InteractionMode) => {
      setInteractionMode(mode);
      setConnectSourceId(null);
      if (mode === 'pan') {
        clearCanvasSelection();
      }
    },
    [clearCanvasSelection]
  );

  const handleSelectionChange = useCallback(
    ({ nodes: selNodes, edges: selEdges }: { nodes: Array<{ id: string }>; edges: Array<{ id: string }> }) => {
      if (interactionModeRef.current === 'pan') return;
      if (selNodes.length > 0) {
        setSelectedNodeId(selNodes[selNodes.length - 1].id);
        setSelectedEdgeId(null);
      } else if (selEdges.length > 0) {
        setSelectedEdgeId(selEdges[selEdges.length - 1].id);
        setSelectedNodeId(null);
      } else {
        setSelectedNodeId(null);
        setSelectedEdgeId(null);
      }
    },
    []
  );

  // En modo embed, reencuadrar cuando el iframe cambie de tamaño
  useEffect(() => {
    if (!IS_EMBED) return;
    let t: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (t) clearTimeout(t);
      t = setTimeout(() => reactFlow.fitView({ padding: 0.08 }), 150);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (t) clearTimeout(t);
    };
  }, [reactFlow]);

  const currentProject: ArchProject = useMemo(
    () => ({
      id: activeProjectMeta?.id ?? 'temp',
      name: activeProjectMeta?.name ?? 'Nueva Arquitectura',
      description: activeProjectMeta?.description ?? '',
      createdAt: activeProjectMeta?.createdAt ?? Date.now(),
      updatedAt: activeProjectMeta?.updatedAt ?? Date.now(),
      nodes,
      edges,
    }),
    [activeProjectMeta, nodes, edges]
  );

  // Merge live active project into ProjectsModal list so counts/name/backup/duplicate are never stale
  const projectsForModal = useMemo(() => {
    if (!projectsModalOpen || !activeProjectMeta) return projects;
    const liveProject: ArchProject = {
      ...currentProject,
      nodes: sanitizeNodes(nodes),
      edges: sanitizeEdges(edges),
    };
    const exists = projects.some((p) => p.id === activeProjectMeta.id);
    return exists
      ? projects.map((p) => (p.id === activeProjectMeta.id ? { ...liveProject, updatedAt: p.updatedAt } : p))
      : [liveProject, ...projects];
  }, [activeProjectMeta, currentProject, edges, nodes, projects, projectsModalOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (IS_EMBED || anyModalOpen) return;

      if (e.key === 'Escape' && interactionMode === 'connect') {
        if (connectSourceId) {
          setConnectSourceId(null);
        } else {
          setInteractionMode('move');
        }
        return;
      }

      if (e.key === 'Escape' && interactionMode === 'pan' && !isFullscreen) {
        setInteractionMode('move');
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'l' && !e.repeat) {
        handleChangeInteractionMode(interactionMode === 'pan' ? 'move' : 'pan');
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.repeat) {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !e.repeat) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    anyModalOpen,
    connectSourceId,
    handleChangeInteractionMode,
    redo,
    undo,
    interactionMode,
    isFullscreen,
  ]);

  // Connect nodes
  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target || connection.source === connection.target) {
        return;
      }
      const existing = edges.find(
        (e) =>
          e.source === connection.source &&
          e.target === connection.target &&
          (e.sourceHandle ?? null) === (connection.sourceHandle ?? null) &&
          (e.targetHandle ?? null) === (connection.targetHandle ?? null)
      );
      if (existing) {
        selectSingleEdge(existing.id, true);
        return;
      }

      pushHistory(nodes, edges);
      const newEdge: AppEdge = {
        ...connection,
        id: `e_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        type: 'animatedFlow',
        selected: true,
        data: {
          label: 'REST',
          ...DEFAULT_EDGE_DATA,
          returnColor: '#525252',
        },
      };
      setNodes(deselectAll);
      setEdges((eds) =>
        addEdge(
          newEdge,
          deselectAll(eds)
        )
      );
      setSelectedEdgeId(newEdge.id);
      setSelectedNodeId(null);
      if (!isFullscreenRef.current) {
        setRightSidebarOpen(true);
      }
    },
    [edges, nodes, pushHistory, selectSingleEdge, setEdges, setNodes]
  );

  const onReconnect = useCallback(
    (oldEdge: AppEdge, newConnection: Connection) => {
      if (!newConnection.source || !newConnection.target || newConnection.source === newConnection.target) {
        return;
      }
      const baseEdge = edgesRef.current.find((e) => e.id === oldEdge.id) ?? oldEdge;
      if (
        baseEdge.source === newConnection.source &&
        baseEdge.target === newConnection.target &&
        (baseEdge.sourceHandle ?? null) === newConnection.sourceHandle &&
        (baseEdge.targetHandle ?? null) === newConnection.targetHandle
      ) {
        return;
      }
      pushHistory(nodesRef.current, edgesRef.current);
      // Conservar el id: el generado por React Flow se repite entre conexiones paralelas
      // y además haría perder la selección.
      setEdges((eds) => reconnectEdge(baseEdge, newConnection, eds, { shouldReplaceId: false }));
    },
    [pushHistory, setEdges]
  );

  const edgeEditingValue = useMemo(
    () => ({
      beginEdgeHistory: () => {
        edgeDragSnapshotRef.current = {
          nodes: structuredClone(nodesRef.current),
          edges: structuredClone(edgesRef.current),
        };
      },
      previewWaypoints: (edgeId: string, waypoints: EdgeWaypoint[]) => {
        setEdges((eds) =>
          eds.map((e) =>
            e.id === edgeId
              ? {
                  ...e,
                  data: {
                    ...DEFAULT_EDGE_DATA,
                    ...e.data,
                    waypoints: waypoints.length > 0 ? waypoints : undefined,
                  },
                }
              : e
          )
        );
      },
      commitEdgeHistory: (changed: boolean) => {
        const snap = edgeDragSnapshotRef.current;
        edgeDragSnapshotRef.current = null;
        if (changed && snap) {
          pushHistory(snap.nodes, snap.edges);
        }
      },
      removeWaypoint: (edgeId: string, index: number) => {
        pushHistory(nodesRef.current, edgesRef.current);
        setEdges((eds) =>
          eds.map((e) => {
            if (e.id !== edgeId) return e;
            const current = e.data?.waypoints ?? [];
            const next = current.filter((_, i) => i !== index);
            return {
              ...e,
              data: {
                ...DEFAULT_EDGE_DATA,
                ...e.data,
                waypoints: next.length > 0 ? next : undefined,
              },
            };
          })
        );
      },
      selectEdge: (edgeId: string) => {
        if (interactionModeRef.current === 'pan') return;
        selectSingleEdge(edgeId, true);
      },
      canEditWaypoints: interactionMode === 'move',
    }),
    [interactionMode, pushHistory, selectSingleEdge, setEdges]
  );

  // Drop catalog item onto canvas (with smart group parenting)
  const addCatalogNodeAt = useCallback(
    (item: CatalogItem, flowPos: { x: number; y: number }) => {
      pushHistory(nodes, edges);
      let newNode: AppNode = {
        ...createNodeFromCatalog(item, flowPos),
        selected: true,
      };

      if (newNode.type !== 'groupNode') {
        const groups = nodes.filter((n) => n.type === 'groupNode');
        const hostGroup = groups.find((g) => groupContains(g, flowPos.x + 95, flowPos.y + 36));

        if (hostGroup) {
          newNode = {
            ...newNode,
            parentId: hostGroup.id,
            position: {
              x: Math.max(16, flowPos.x - hostGroup.position.x),
              y: Math.max(46, flowPos.y - hostGroup.position.y),
            },
          };
        }
      }

      setNodes((nds) => {
        const cleared = deselectAll(nds);
        return ensureParentsBeforeChildren(
          newNode.type === 'groupNode' ? [newNode, ...cleared] : [...cleared, newNode]
        );
      });
      setEdges(deselectAll);
      setSelectedNodeId(newNode.id);
      setSelectedEdgeId(null);
      if (!isFullscreenRef.current) {
        setRightSidebarOpen(true);
      }
    },
    [edges, nodes, pushHistory, setEdges, setNodes]
  );

  const onDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const raw = event.dataTransfer.getData('application/schemal-item');
      if (!raw) return;

      let item: CatalogItem;
      try {
        item = JSON.parse(raw) as CatalogItem;
      } catch {
        return;
      }
      if (!item || typeof item !== 'object' || !item.id) return;

      const pos = reactFlow.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      addCatalogNodeAt(item, { x: pos.x - 95, y: pos.y - 36 });
    },
    [addCatalogNodeAt, reactFlow]
  );

  const handleQuickAdd = useCallback(
    (item: CatalogItem) => {
      const wrapper = canvasWrapperRef.current;
      const rect = wrapper?.getBoundingClientRect();
      const center = reactFlow.screenToFlowPosition({
        x: rect ? rect.left + rect.width / 2 : window.innerWidth / 2,
        y: rect ? rect.top + rect.height / 2 : window.innerHeight / 2,
      });
      const jitter = (Math.random() - 0.5) * 60;
      addCatalogNodeAt(item, { x: center.x - 100 + jitter, y: center.y - 40 + jitter });
    },
    [addCatalogNodeAt, reactFlow]
  );

  // Smart drag into/out of GroupNode on drag stop
  const dragStartSnapshotRef = useRef<HistorySnapshot | null>(null);

  const onNodeDragStart: OnNodeDrag<AppNode> = useCallback(() => {
    dragStartSnapshotRef.current = {
      nodes: structuredClone(nodesRef.current),
      edges: structuredClone(edgesRef.current),
    };
  }, []);

  const onNodeDragStop: OnNodeDrag<AppNode> = useCallback(
    (_event, draggedNode, draggedNodes) => {
      const startSnap = dragStartSnapshotRef.current;
      dragStartSnapshotRef.current = null;
      const moved = draggedNodes.length > 0 ? draggedNodes : [draggedNode];
      const movedIds = new Set(moved.map((n) => n.id));

      const movedAny = Boolean(
        startSnap &&
          moved.some((dn) => {
            const orig = startSnap.nodes.find((n) => n.id === dn.id);
            return (
              orig &&
              (Math.round(orig.position.x) !== Math.round(dn.position.x) ||
                Math.round(orig.position.y) !== Math.round(dn.position.y))
            );
          })
      );

      // Con selección múltiple, cada nodo entra o sale de su zona por separado
      const groups = nodes.filter((n) => n.type === 'groupNode');
      const reparented = new Map<string, Pick<AppNode, 'parentId' | 'position'>>();
      for (const dn of moved) {
        if (dn.type === 'groupNode' || (dn.parentId && movedIds.has(dn.parentId))) continue;
        const absPos = getAbsolutePosition(dn, nodes);
        const size = getNodeBoxSize(dn);
        const host = groups.find((g) =>
          groupContains(g, absPos.x + size.width / 2, absPos.y + size.height / 2)
        );
        if (host && dn.parentId !== host.id) {
          reparented.set(dn.id, {
            parentId: host.id,
            position: {
              x: Math.max(12, absPos.x - host.position.x),
              y: Math.max(44, absPos.y - host.position.y),
            },
          });
        } else if (!host && dn.parentId) {
          reparented.set(dn.id, { parentId: undefined, position: absPos });
        }
      }

      if (startSnap && (movedAny || reparented.size > 0)) {
        pushHistory(startSnap.nodes, startSnap.edges);
      }
      if (reparented.size > 0) {
        setNodes((nds) =>
          ensureParentsBeforeChildren(
            nds.map((n) => {
              const change = reparented.get(n.id);
              return change ? ({ ...n, ...change, extent: undefined } as AppNode) : n;
            })
          )
        );
      }
    },
    [nodes, pushHistory, setNodes]
  );

  // Intercept keyboard removals (Delete/Backspace) and GroupNode resizes so Undo captures 1 step cleanly
  const handleNodesChange = useCallback(
    (changes: NodeChange<AppNode>[]) => {
      const isResizeStart = changes.some((c) => c.type === 'dimensions' && c.resizing === true);
      const isResizeEnd = changes.some((c) => c.type === 'dimensions' && c.resizing === false);

      if (isResizeStart && !resizeStartSnapshotRef.current) {
        resizeStartSnapshotRef.current = {
          nodes: structuredClone(nodesRef.current),
          edges: structuredClone(edgesRef.current),
        };
      }

      if (isResizeEnd && resizeStartSnapshotRef.current) {
        const snap = resizeStartSnapshotRef.current;
        resizeStartSnapshotRef.current = null;
        if (
          getSnapshotSignature(snap.nodes, snap.edges) !==
          getSnapshotSignature(nodesRef.current, edgesRef.current)
        ) {
          pushHistory(snap.nodes, snap.edges);
        }
      }

      // Mover con las flechas no pasa por onNodeDragStart: agrupar la ráfaga en un paso de Undo
      const isKeyboardMove =
        !dragStartSnapshotRef.current &&
        changes.some((c) => c.type === 'position' && c.dragging === false);
      if (isKeyboardMove) {
        recordEdit('keyboard-move');
      }

      const removedIds = changes.filter((c) => c.type === 'remove').map((c) => c.id);
      if (removedIds.length > 0) {
        pushHistory(nodes, edges);
        const removedSet = new Set(removedIds);
        const hasRemovedGroup = nodes.some((n) => removedSet.has(n.id) && n.type === 'groupNode');
        if (hasRemovedGroup) {
          // Detach children before removing parent group
          setNodes((nds) =>
            nds.map((n) =>
              n.parentId && removedSet.has(n.parentId)
                ? {
                    ...n,
                    parentId: undefined,
                    extent: undefined,
                    position: getAbsolutePosition(n, nds),
                  }
                : n
            )
          );
        }
        if (selectedNodeId && removedSet.has(selectedNodeId)) {
          setSelectedNodeId(null);
        }
        if (focusNodeId && removedSet.has(focusNodeId)) {
          setFocusNodeId(null);
        }
        if (connectSourceId && removedSet.has(connectSourceId)) {
          setConnectSourceId(null);
        }
      }
      onNodesChange(changes);
    },
    [
      connectSourceId,
      edges,
      focusNodeId,
      nodes,
      onNodesChange,
      pushHistory,
      recordEdit,
      selectedNodeId,
      setNodes,
    ]
  );

  // React Flow borra también los hijos de una zona eliminada con el teclado. Igual que el botón
  // "Eliminar Zona (conserva nodos)", borrar solo lo que el usuario seleccionó.
  const handleBeforeDelete = useCallback(
    async ({ nodes: delNodes, edges: delEdges }: { nodes: AppNode[]; edges: AppEdge[] }) => {
      const keptNodes = delNodes.filter((n) => n.selected);
      const ids = new Set(keptNodes.map((n) => n.id));
      return {
        nodes: keptNodes,
        edges: delEdges.filter((e) => e.selected || ids.has(e.source) || ids.has(e.target)),
      };
    },
    []
  );

  const handleEdgesChange = useCallback(
    (changes: EdgeChange<AppEdge>[]) => {
      const removedIds = changes.filter((c) => c.type === 'remove').map((c) => c.id);
      if (removedIds.length > 0) {
        pushHistory(nodes, edges);
        const removedSet = new Set(removedIds);
        if (selectedEdgeId && removedSet.has(selectedEdgeId)) {
          setSelectedEdgeId(null);
        }
      }
      onEdgesChange(changes);
    },
    [edges, nodes, onEdgesChange, pushHistory, selectedEdgeId]
  );

  // Node & Edge property updates (discrete clicks push 1 undo step; continuous typing/sliding groups per field)
  const handleUpdateNodeData = useCallback(
    (
      id: string,
      patch: Partial<TechNodeData | GroupNodeData | FlowchartNodeData>,
      discrete = false
    ) => {
      recordEdit(discrete ? undefined : `node:${id}:${Object.keys(patch).sort().join(',')}`);
      setNodes((nds) =>
        nds.map((n) =>
          n.id === id ? ({ ...n, data: { ...n.data, ...patch } } as AppNode) : n
        )
      );
    },
    [recordEdit, setNodes]
  );

  const handleUpdateEdgeData = useCallback(
    (id: string, patch: Partial<FlowEdgeData>, discrete = false) => {
      recordEdit(discrete ? undefined : `edge:${id}:${Object.keys(patch).sort().join(',')}`);
      setEdges((eds) =>
        eds.map((e) =>
          e.id === id
            ? {
                ...e,
                data: {
                  ...DEFAULT_EDGE_DATA,
                  ...e.data,
                  ...patch,
                },
              }
            : e
        )
      );
    },
    [recordEdit, setEdges]
  );

  const handleDeleteNode = useCallback(
    (id: string) => {
      pushHistory(nodes, edges);
      const target = nodes.find((n) => n.id === id);
      if (target?.type === 'groupNode') {
        // Detach children safely instead of deleting them
        setNodes((nds) =>
          nds
            .filter((n) => n.id !== id)
            .map((n) =>
              n.parentId === id
                ? {
                    ...n,
                    parentId: undefined,
                    extent: undefined,
                    position: getAbsolutePosition(n, nds),
                  }
                : n
            )
        );
      } else {
        setNodes((nds) => nds.filter((n) => n.id !== id));
      }
      setEdges((eds) => eds.filter((e) => e.source !== id && e.target !== id));
      if (selectedNodeId === id) setSelectedNodeId(null);
      if (focusNodeId === id) setFocusNodeId(null);
      if (connectSourceId === id) setConnectSourceId(null);
    },
    [connectSourceId, edges, focusNodeId, nodes, pushHistory, selectedNodeId, setEdges, setNodes]
  );

  const handleDuplicateNode = useCallback(
    (id: string) => {
      const original = nodes.find((n) => n.id === id);
      if (!original) return;
      pushHistory(nodes, edges);
      const cloned = structuredClone(original);
      delete cloned.extent;
      const copy: AppNode = {
        ...cloned,
        id: `${original.id}_copy_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        position: { x: original.position.x + 36, y: original.position.y + 36 },
        selected: true,
        dragging: false,
      };
      setNodes((nds) =>
        ensureParentsBeforeChildren([
          ...deselectAll(nds),
          copy,
        ])
      );
      setEdges(deselectAll);
      setSelectedNodeId(copy.id);
      setSelectedEdgeId(null);
    },
    [edges, nodes, pushHistory, setEdges, setNodes]
  );

  const handleDeleteEdge = useCallback(
    (id: string) => {
      pushHistory(nodes, edges);
      setEdges((eds) => eds.filter((e) => e.id !== id));
      if (selectedEdgeId === id) setSelectedEdgeId(null);
    },
    [edges, nodes, pushHistory, selectedEdgeId, setEdges]
  );

  const handleAutoLayout = useCallback(
    (dir: LayoutDirection) => {
      if (nodes.length === 0) return;
      pushHistory(nodes, edges);
      const arranged = applyAutoLayout(nodes, edges, dir);
      const sourceHandle = dir === 'TB' ? 'bottom' : 'right';
      const targetHandle = dir === 'TB' ? 'top' : 'left';
      setNodes(arranged);
      setEdges((eds) =>
        eds.map((e) => ({
          ...e,
          sourceHandle,
          targetHandle,
          ...(e.data?.waypoints
            ? {
                data: {
                  ...e.data,
                  waypoints: undefined,
                },
              }
            : {}),
        }))
      );
      requestAnimationFrame(() => {
        reactFlow.fitView({ padding: 0.15, duration: 300 });
      });
    },
    [edges, nodes, pushHistory, reactFlow, setEdges, setNodes]
  );

  // Compute Flow Trace dimming and simulation runtime properties for display
  const trace = useMemo(
    () => computeFlowTrace(focusNodeId, edges),
    [focusNodeId, edges]
  );

  const displayNodes = useMemo(() => {
    return nodes.map((n) => {
      const isConnectSource = interactionMode === 'connect' && connectSourceId === n.id;
      const opacity = trace
        ? n.type === 'groupNode' || trace.nodeIds.has(n.id)
          ? 1
          : 0.22
        : 1;
      return {
        ...n,
        style: {
          ...n.style,
          opacity,
          ...(isConnectSource ? { outline: '2px solid #2563eb', outlineOffset: '2px', borderRadius: '6px' } : {}),
        },
      };
    });
  }, [connectSourceId, interactionMode, nodes, trace]);

  const displayEdges = useMemo(() => {
    return edges.map((e) => {
      const dimmed = trace ? !trace.edgeIds.has(e.id) : false;
      return {
        ...e,
        style: {
          ...e.style,
          opacity: dimmed ? 0.14 : 1,
        },
        data: {
          ...DEFAULT_EDGE_DATA,
          ...e.data,
          paused: !isPlaying,
          speedMultiplier,
        },
      } as AppEdge;
    });
  }, [edges, isPlaying, speedMultiplier, trace]);

  const getDiagramBounds = useCallback(() => {
    const base = reactFlow.getNodesBounds(reactFlow.getNodes());
    if (base.width <= 0 && base.height <= 0) return base;
    let minX = base.x;
    let minY = base.y;
    let maxX = base.x + base.width;
    let maxY = base.y + base.height;
    for (const edge of edgesRef.current) {
      for (const wp of edge.data?.waypoints ?? []) {
        if (Number.isFinite(wp.x) && Number.isFinite(wp.y)) {
          minX = Math.min(minX, wp.x - 24);
          minY = Math.min(minY, wp.y - 24);
          maxX = Math.max(maxX, wp.x + 24);
          maxY = Math.max(maxY, wp.y + 24);
        }
      }
    }
    return {
      x: minX,
      y: minY,
      width: Math.max(base.width, maxX - minX),
      height: Math.max(base.height, maxY - minY),
    };
  }, [reactFlow]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );
  const selectedEdge = useMemo(
    () => edges.find((e) => e.id === selectedEdgeId) ?? null,
    [edges, selectedEdgeId]
  );

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100">
      {IS_EMBED && (
        <a
          href={window.location.pathname + window.location.hash}
          target="_blank"
          rel="noopener"
          className="fixed right-3 top-3 z-50 rounded border border-neutral-300 dark:border-neutral-700 bg-white/95 dark:bg-neutral-900/95 px-2.5 py-1.5 text-xs font-medium text-neutral-800 dark:text-neutral-100 shadow-sm hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          Abrir en Schemal
        </a>
      )}
      {!isFullscreen && !IS_EMBED && (
        <TopBar
          projectName={activeProjectMeta?.name ?? 'Schemal'}
          onRenameProject={renameProject}
          saveStatus={saveStatus}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={undo}
          onRedo={redo}
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          speedMultiplier={speedMultiplier}
          onChangeSpeed={setSpeedMultiplier}
          focusNodeId={focusNodeId}
          onClearFocus={() => setFocusNodeId(null)}
          onAutoLayout={handleAutoLayout}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenProjects={() => setProjectsModalOpen(true)}
          onSelectTemplate={handleSelectTemplate}
          onOpenShare={() => setShareModalOpen(true)}
          onOpenExport={() => setExportModalOpen(true)}
          interactionMode={interactionMode}
          onChangeInteractionMode={handleChangeInteractionMode}
        />
      )}

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {leftSidebarOpen && (
          <ModulePalette
            onQuickAdd={handleQuickAdd}
            onOpenCustomModal={() => setCustomNodeModalOpen(true)}
            onCollapse={() => setLeftSidebarOpen(false)}
          />
        )}

        <main
          ref={canvasWrapperRef}
          data-canvas-locked={isCanvasLocked ? 'true' : 'false'}
          className="relative flex-1 h-full"
        >
          <CanvasHud
            projectName={activeProjectMeta?.name ?? 'Schemal'}
            leftSidebarOpen={leftSidebarOpen}
            rightSidebarOpen={rightSidebarOpen}
            hasSelection={Boolean(selectedNode || selectedEdge)}
            hasConnectSource={connectSourceId !== null}
            isFullscreen={isFullscreen}
            isPlaying={isPlaying}
            interactionMode={interactionMode}
            onOpenLeft={() => setLeftSidebarOpen(true)}
            onOpenRight={() => setRightSidebarOpen(true)}
            onTogglePlay={() => setIsPlaying((p) => !p)}
            onFitView={() => reactFlow.fitView({ padding: 0.1, duration: 280 })}
            onToggleFullscreen={toggleFullscreen}
            onChangeInteractionMode={handleChangeInteractionMode}
          />

          {notice && (
            <div
              role="alert"
              className="schemal-hud absolute bottom-4 left-1/2 z-30 flex max-w-[90%] -translate-x-1/2 items-center gap-2.5 rounded border border-rose-500 bg-white dark:bg-neutral-950 px-3 py-2 text-xs text-neutral-800 dark:text-neutral-100"
            >
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="shrink-0 rounded border border-neutral-200 dark:border-neutral-800 px-2 py-0.5 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                Cerrar
              </button>
            </div>
          )}

          <EdgeEditingContext.Provider value={edgeEditingValue}>
            <ReactFlow
              nodes={displayNodes}
              edges={displayEdges}
              onNodesChange={handleNodesChange}
              onEdgesChange={handleEdgesChange}
              onBeforeDelete={handleBeforeDelete}
              onSelectionChange={handleSelectionChange}
              onConnect={onConnect}
              onReconnect={onReconnect}
              edgesReconnectable={interactionMode === 'move'}
              onDrop={onDrop}
              onDragOver={onDragOver}
              onNodeDragStart={onNodeDragStart}
              onNodeDragStop={onNodeDragStop}
              nodesDraggable={interactionMode === 'move'}
              nodesConnectable={!isCanvasLocked}
              elementsSelectable={interactionMode === 'move'}
              elevateNodesOnSelect={false}
              connectionRadius={32}
              minZoom={0.15}
              maxZoom={2.5}
              onNodeClick={(_e, node) => {
                if (interactionMode === 'connect') {
                  if (!connectSourceId) {
                    setConnectSourceId(node.id);
                  } else if (connectSourceId === node.id) {
                    setConnectSourceId(null);
                  } else {
                    const srcNode = nodes.find((n) => n.id === connectSourceId);
                    const srcAbs = srcNode ? getAbsolutePosition(srcNode, nodes) : { x: 0, y: 0 };
                    const srcSize = srcNode ? getNodeBoxSize(srcNode) : { width: 200, height: 80 };
                    const tgtAbs = getAbsolutePosition(node, nodes);
                    const tgtSize = getNodeBoxSize(node);
                    const dx = tgtAbs.x + tgtSize.width / 2 - (srcAbs.x + srcSize.width / 2);
                    const dy = tgtAbs.y + tgtSize.height / 2 - (srcAbs.y + srcSize.height / 2);
                    const [sourceHandle, targetHandle] =
                      Math.abs(dx) >= Math.abs(dy)
                        ? dx >= 0
                          ? ['right', 'left']
                          : ['left', 'right']
                        : dy >= 0
                        ? ['bottom', 'top']
                        : ['top', 'bottom'];

                    onConnect({
                      source: connectSourceId,
                      sourceHandle,
                      target: node.id,
                      targetHandle,
                    });
                    setConnectSourceId(null);
                  }
                  return;
                }
                setSelectedNodeId(node.id);
                setSelectedEdgeId(null);
                if (!isFullscreen) setRightSidebarOpen(true);
              }}
              onEdgeClick={(_e, edge) => {
                if (isCanvasLocked) return;
                selectSingleEdge(edge.id, true);
              }}
              onPaneClick={() => {
                setConnectSourceId(null);
                clearCanvasSelection();
              }}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              connectionMode={ConnectionMode.Loose}
              colorMode={theme}
              fitView
              deleteKeyCode={isCanvasLocked || anyModalOpen ? null : ['Delete', 'Backspace']}
              snapToGrid
              snapGrid={[16, 16]}
              defaultEdgeOptions={{ type: 'animatedFlow' }}
              proOptions={{ hideAttribution: true }}
            >
            <Background
              variant={BackgroundVariant.Dots}
              gap={20}
              size={1.1}
              color={theme === 'dark' ? '#262626' : '#d4d4d4'}
            />
            <Controls
              showInteractive={false}
              className="!bg-white dark:!bg-neutral-950 !border !border-neutral-200 dark:!border-neutral-800 !rounded !shadow-none"
            />
            {!IS_EMBED && <MiniMap
              pannable
              zoomable
              className="!bg-white dark:!bg-neutral-950 !border !border-neutral-200 dark:!border-neutral-800 !rounded"
              nodeColor={(n) => String((n.data as { color?: string })?.color ?? '#2563eb')}
            />}
            </ReactFlow>
          </EdgeEditingContext.Provider>
        </main>

        {rightSidebarOpen && (selectedNode || selectedEdge) && (
          <InspectorPanel
            selectedNode={selectedNode}
            selectedEdge={selectedEdge}
            focusNodeId={focusNodeId}
            onUpdateNodeData={handleUpdateNodeData}
            onUpdateEdgeData={handleUpdateEdgeData}
            onDeleteNode={handleDeleteNode}
            onDuplicateNode={handleDuplicateNode}
            onDeleteEdge={handleDeleteEdge}
            onToggleFocusNode={setFocusNodeId}
            onCollapse={() => setRightSidebarOpen(false)}
          />
        )}
      </div>

      <LazyModal open={projectsModalOpen}>
        <ProjectsModal
          open={projectsModalOpen}
          onClose={() => setProjectsModalOpen(false)}
          projects={projectsForModal}
          activeProjectId={activeProjectMeta?.id ?? ''}
          onSelectProject={handleSelectProject}
          onCreateBlank={handleCreateBlank}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onImportProject={handleImportProject}
          onImportBackup={handleImportBackup}
        />
      </LazyModal>

      <LazyModal open={exportModalOpen}>
        <ExportModal
          open={exportModalOpen}
          onClose={() => setExportModalOpen(false)}
          project={currentProject}
          theme={theme}
          getWrapperElement={() => canvasWrapperRef.current}
          getViewportElement={() =>
            canvasWrapperRef.current?.querySelector<HTMLElement>('.react-flow__viewport') ?? null
          }
          getDiagramBounds={getDiagramBounds}
        />
      </LazyModal>

      <LazyModal open={shareModalOpen}>
        <ShareBlueprintModal
          open={shareModalOpen}
          onClose={() => setShareModalOpen(false)}
          project={currentProject}
          onBuildProject={handleImportProject}
        />
      </LazyModal>

      <LazyModal open={customNodeModalOpen}>
        <CustomNodeModal
          open={customNodeModalOpen}
          onClose={() => setCustomNodeModalOpen(false)}
          onCreate={handleQuickAdd}
        />
      </LazyModal>
    </div>
  );
}

export default function App() {
  return (
    <ReactFlowProvider>
      <SchemalWorkspace />
    </ReactFlowProvider>
  );
}
