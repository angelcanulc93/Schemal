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
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import {
  Lock,
  LockOpen,
  Maximize2,
  Minimize2,
  PanelLeftOpen,
  PanelRightOpen,
  Pause,
  Play,
  Scan,
} from 'lucide-react';
import { AnimatedFlowEdge } from './components/canvas/AnimatedFlowEdge';
import { FlowchartNode } from './components/canvas/FlowchartNode';
import { GroupNode } from './components/canvas/GroupNode';
import { TechNode } from './components/canvas/TechNode';
import { InspectorPanel } from './components/layout/InspectorPanel';
import { ModulePalette } from './components/layout/ModulePalette';
import { TopBar } from './components/layout/TopBar';
import { CustomNodeModal } from './components/modals/CustomNodeModal';
import { ExportModal } from './components/modals/ExportModal';
import { ProjectsModal } from './components/modals/ProjectsModal';
import { ShareBlueprintModal } from './components/modals/ShareBlueprintModal';
import {
  ARCHITECTURE_TEMPLATES,
  createBlankProject,
  createProjectFromTemplate,
  type ArchitectureTemplate,
} from './data/templates';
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
import { EdgeEditingContext } from './context/EdgeEditingContext';
import { decodeShareTokenToProject } from './utils/blueprint';
import { computeFlowTrace } from './utils/flowTrace';
import { applyAutoLayout, type LayoutDirection } from './utils/layout';
import {
  deleteProject as deleteDbProject,
  getLastActiveProjectId,
  listProjects,
  saveProject,
  setLastActiveProjectId,
} from './utils/persistence';

const nodeTypes: NodeTypes = {
  techNode: TechNode,
  groupNode: GroupNode,
  flowchartNode: FlowchartNode,
};

const edgeTypes: EdgeTypes = {
  animatedFlow: AnimatedFlowEdge,
};

interface HistorySnapshot {
  nodes: AppNode[];
  edges: AppEdge[];
}

const MAX_HISTORY = 50;

function createNodeFromCatalog(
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

function getAbsolutePosition(node: AppNode, allNodes: AppNode[]): { x: number; y: number } {
  if (!node.parentId) return node.position;
  const parent = allNodes.find((n) => n.id === node.parentId);
  if (!parent) return node.position;
  return {
    x: parent.position.x + node.position.x,
    y: parent.position.y + node.position.y,
  };
}

function SchemalWorkspace() {
  const reactFlow = useReactFlow<AppNode, AppEdge>();
  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);

  const [projects, setProjects] = useState<ArchProject[]>([]);
  const [activeProjectMeta, setActiveProjectMeta] = useState<Omit<ArchProject, 'nodes' | 'edges'> | null>(
    null
  );
  const [nodes, setNodes, onNodesChange] = useNodesState<AppNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<AppEdge>([]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');

  // Simulation & Focus
  const [isPlaying, setIsPlaying] = useState(true);
  const [speedMultiplier, setSpeedMultiplier] = useState(1);
  const [focusNodeId, setFocusNodeId] = useState<string | null>(null);

  // Modals & Layout panels
  const [projectsModalOpen, setProjectsModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [customNodeModalOpen, setCustomNodeModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const [leftSidebarOpen, setLeftSidebarOpen] = useState(true);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [interactionMode, setInteractionMode] = useState<'move' | 'connect' | 'pan'>('move');
  const isCanvasLocked = interactionMode === 'pan';
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const preFullscreenPanelsRef = useRef<{ left: boolean; right: boolean }>({
    left: true,
    right: true,
  });

  // Bounded Undo / Redo stacks (deduplicated structural snapshots)
  const [past, setPast] = useState<HistorySnapshot[]>([]);
  const [future, setFuture] = useState<HistorySnapshot[]>([]);
  const isHydratingRef = useRef(true);
  const lastTextHistoryAtRef = useRef<number>(0);

  const getSnapshotSignature = useCallback(
    (snapNodes: AppNode[], snapEdges: AppEdge[]) =>
      JSON.stringify({
        nodes: snapNodes.map((n) => ({
          id: n.id,
          type: n.type,
          x: Math.round(n.position.x),
          y: Math.round(n.position.y),
          parentId: n.parentId ?? null,
          w: n.style?.width ?? null,
          h: n.style?.height ?? null,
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
      }),
    []
  );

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
          { nodes: structuredClone(snapshotNodes), edges: structuredClone(snapshotEdges) },
        ];
      });
      setFuture([]);
    },
    [getSnapshotSignature]
  );

  // Theme sync with <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const enterFullscreen = useCallback(async () => {
    preFullscreenPanelsRef.current = {
      left: leftSidebarOpen,
      right: rightSidebarOpen,
    };
    setLeftSidebarOpen(false);
    setRightSidebarOpen(false);
    setIsFullscreen(true);
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch (err) {
      console.warn('No se pudo activar pantalla completa nativa; usando modo zen.', err);
    }
    requestAnimationFrame(() => {
      reactFlow.fitView({ padding: 0.1, duration: 280 });
    });
  }, [leftSidebarOpen, reactFlow, rightSidebarOpen]);

  const exitFullscreen = useCallback(async () => {
    setIsFullscreen(false);
    setLeftSidebarOpen(preFullscreenPanelsRef.current.left);
    setRightSidebarOpen(preFullscreenPanelsRef.current.right);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.warn('No se pudo salir de pantalla completa nativa.', err);
    }
    requestAnimationFrame(() => {
      reactFlow.fitView({ padding: 0.14, duration: 280 });
    });
  }, [reactFlow]);

  const handleToggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      void exitFullscreen();
    } else {
      void enterFullscreen();
    }
  }, [enterFullscreen, exitFullscreen, isFullscreen]);

  // Keep React state in sync when user exits native fullscreen via Esc
  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && isFullscreen) {
        setIsFullscreen(false);
        setLeftSidebarOpen(preFullscreenPanelsRef.current.left);
        setRightSidebarOpen(preFullscreenPanelsRef.current.right);
        requestAnimationFrame(() => {
          reactFlow.fitView({ padding: 0.14, duration: 240 });
        });
      }
    };
    const onEscZen = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen && !document.fullscreenElement) {
        void exitFullscreen();
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('keydown', onEscZen);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('keydown', onEscZen);
    };
  }, [exitFullscreen, isFullscreen, reactFlow]);

  const loadProjectIntoCanvas = useCallback(
    (proj: ArchProject) => {
      isHydratingRef.current = true;
      setActiveProjectMeta({
        id: proj.id,
        name: proj.name,
        description: proj.description,
        createdAt: proj.createdAt,
        updatedAt: proj.updatedAt,
      });
      setNodes(proj.nodes);
      setEdges(proj.edges);
      setPast([]);
      setFuture([]);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setFocusNodeId(null);
      setLastActiveProjectId(proj.id).catch((err) => {
        console.warn('No se pudo guardar el último proyecto activo en IndexedDB.', err);
      });
      requestAnimationFrame(() => {
        reactFlow.fitView({ padding: 0.16, duration: 280 });
        isHydratingRef.current = false;
      });
    },
    [reactFlow, setEdges, setNodes]
  );

  // Initial load from shared URL hash or IndexedDB
  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const hash = window.location.hash;
        if (hash.startsWith('#share=')) {
          try {
            const token = hash.slice('#share='.length);
            const sharedProject = decodeShareTokenToProject(token);
            await saveProject(sharedProject);
            const updated = await listProjects();
            if (cancelled) return;
            setProjects(updated);
            loadProjectIntoCanvas(sharedProject);
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
            return;
          } catch (err) {
            console.warn('Token de enlace compartido inválido; cargando proyectos locales.', err);
          }
        }

        const stored = await listProjects();
        if (cancelled) return;

        if (stored.length > 0) {
          setProjects(stored);
          const lastId = await getLastActiveProjectId();
          const target = stored.find((p) => p.id === lastId) ?? stored[0];
          loadProjectIntoCanvas(target);
        } else {
          // Seed initial project with Intermediate template so user sees live flows immediately
          const initial = createProjectFromTemplate(ARCHITECTURE_TEMPLATES[1]);
          await saveProject(initial);
          if (cancelled) return;
          setProjects([initial]);
          loadProjectIntoCanvas(initial);
        }
      } catch (err) {
        console.warn('Error al inicializar IndexedDB; cargando plantilla por defecto.', err);
        const fallback = createProjectFromTemplate(ARCHITECTURE_TEMPLATES[0]);
        setProjects([fallback]);
        loadProjectIntoCanvas(fallback);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [loadProjectIntoCanvas]);

  // Debounced auto-save to IndexedDB
  useEffect(() => {
    if (!activeProjectMeta || isHydratingRef.current) return;
    setSaveStatus('saving');

    const timer = setTimeout(async () => {
      const fullProject: ArchProject = {
        ...activeProjectMeta,
        updatedAt: Date.now(),
        nodes,
        edges,
      };
      try {
        await saveProject(fullProject);
        const updatedList = await listProjects();
        setProjects(updatedList);
      } finally {
        setSaveStatus('saved');
      }
    }, 750);

    return () => clearTimeout(timer);
  }, [activeProjectMeta, nodes, edges]);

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

  // Undo / Redo handlers (reconciles selection and ignores no-op duplicates)
  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    lastTextHistoryAtRef.current = 0;
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [{ nodes: structuredClone(nodes), edges: structuredClone(edges) }, ...f]);
    setNodes(previous.nodes);
    setEdges(previous.edges);
    if (selectedNodeId && !previous.nodes.some((n) => n.id === selectedNodeId)) {
      setSelectedNodeId(null);
    }
    if (selectedEdgeId && !previous.edges.some((e) => e.id === selectedEdgeId)) {
      setSelectedEdgeId(null);
    }
  }, [edges, nodes, past, selectedEdgeId, selectedNodeId, setEdges, setNodes]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    lastTextHistoryAtRef.current = 0;
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, { nodes: structuredClone(nodes), edges: structuredClone(edges) }]);
    setNodes(next.nodes);
    setEdges(next.edges);
    if (selectedNodeId && !next.nodes.some((n) => n.id === selectedNodeId)) {
      setSelectedNodeId(null);
    }
    if (selectedEdgeId && !next.edges.some((e) => e.id === selectedEdgeId)) {
      setSelectedEdgeId(null);
    }
  }, [edges, future, nodes, selectedEdgeId, selectedNodeId, setEdges, setNodes]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'l' && !e.repeat) {
        setInteractionMode((prev) => {
          const next = prev === 'pan' ? 'move' : 'pan';
          if (next === 'pan') {
            setConnectSourceId(null);
            setSelectedNodeId(null);
            setSelectedEdgeId(null);
          }
          return next;
        });
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.repeat) {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !e.repeat) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [connectSourceId, handleRedo, handleUndo, interactionMode, isFullscreen]);

  // Connect nodes
  const onConnect = useCallback(
    (connection: Connection) => {
      pushHistory(nodes, edges);
      const newEdge: AppEdge = {
        ...connection,
        id: `e_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        type: 'animatedFlow',
        data: {
          label: 'REST',
          direction: 'forward',
          speed: 'normal',
          color: '#2563eb',
          returnColor: '#525252',
          pathType: 'smoothstep',
        },
      };
      setEdges((eds) => addEdge(newEdge, eds));
      setSelectedEdgeId(newEdge.id);
      setSelectedNodeId(null);
    },
    [edges, nodes, pushHistory, setEdges]
  );

  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const edgesRef = useRef(edges);
  edgesRef.current = edges;
  const edgeDragSnapshotRef = useRef<HistorySnapshot | null>(null);

  const onReconnect = useCallback(
    (oldEdge: AppEdge, newConnection: Connection) => {
      pushHistory(nodesRef.current, edgesRef.current);
      setEdges((eds) => reconnectEdge(oldEdge, newConnection, eds));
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
                    direction: 'forward',
                    speed: 'normal',
                    color: '#2563eb',
                    pathType: 'smoothstep',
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
                direction: 'forward',
                speed: 'normal',
                color: '#2563eb',
                pathType: 'smoothstep',
                ...e.data,
                waypoints: next.length > 0 ? next : undefined,
              },
            };
          })
        );
      },
    }),
    [pushHistory, setEdges]
  );

  // Drop catalog item onto canvas (with smart group parenting)
  const addCatalogNodeAt = useCallback(
    (item: CatalogItem, flowPos: { x: number; y: number }) => {
      pushHistory(nodes, edges);
      let newNode = createNodeFromCatalog(item, flowPos);

      if (newNode.type !== 'groupNode') {
        const groups = nodes.filter((n) => n.type === 'groupNode');
        const hostGroup = groups.find((g) => {
          const w = Number((g.style?.width as number | undefined) ?? g.measured?.width ?? 420);
          const h = Number((g.style?.height as number | undefined) ?? g.measured?.height ?? 280);
          return (
            flowPos.x >= g.position.x &&
            flowPos.x <= g.position.x + w &&
            flowPos.y >= g.position.y &&
            flowPos.y <= g.position.y + h
          );
        });

        if (hostGroup) {
          newNode = {
            ...newNode,
            parentId: hostGroup.id,
            extent: 'parent',
            position: {
              x: Math.max(16, flowPos.x - hostGroup.position.x),
              y: Math.max(46, flowPos.y - hostGroup.position.y),
            },
          };
        }
      }

      setNodes((nds) =>
        newNode.type === 'groupNode' ? [newNode, ...nds] : [...nds, newNode]
      );
      setSelectedNodeId(newNode.id);
      setSelectedEdgeId(null);
    },
    [edges, nodes, pushHistory, setNodes]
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

      const item = JSON.parse(raw) as CatalogItem;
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
      nodes: structuredClone(nodes),
      edges: structuredClone(edges),
    };
  }, [edges, nodes]);

  const onNodeDragStop: OnNodeDrag<AppNode> = useCallback(
    (_event, draggedNode) => {
      const startSnap = dragStartSnapshotRef.current;
      dragStartSnapshotRef.current = null;

      if (draggedNode.type === 'groupNode') {
        if (startSnap) {
          const orig = startSnap.nodes.find((n) => n.id === draggedNode.id);
          if (
            orig &&
            (Math.round(orig.position.x) !== Math.round(draggedNode.position.x) ||
              Math.round(orig.position.y) !== Math.round(draggedNode.position.y))
          ) {
            pushHistory(startSnap.nodes, startSnap.edges);
          }
        }
        return;
      }

      const groups = nodes.filter((n) => n.type === 'groupNode');
      const absPos = getAbsolutePosition(draggedNode, nodes);
      const centerX = absPos.x + 100;
      const centerY = absPos.y + 40;

      const targetGroup = groups.find((g) => {
        const w = Number((g.style?.width as number | undefined) ?? g.measured?.width ?? 420);
        const h = Number((g.style?.height as number | undefined) ?? g.measured?.height ?? 280);
        return (
          centerX >= g.position.x &&
          centerX <= g.position.x + w &&
          centerY >= g.position.y &&
          centerY <= g.position.y + h
        );
      });

      const willAttach = Boolean(targetGroup && draggedNode.parentId !== targetGroup.id);
      const willDetach = Boolean(!targetGroup && draggedNode.parentId);

      if (startSnap) {
        const orig = startSnap.nodes.find((n) => n.id === draggedNode.id);
        const moved =
          orig &&
          (Math.round(orig.position.x) !== Math.round(draggedNode.position.x) ||
            Math.round(orig.position.y) !== Math.round(draggedNode.position.y));
        if (moved || willAttach || willDetach) {
          pushHistory(startSnap.nodes, startSnap.edges);
        }
      }

      if (willAttach && targetGroup) {
        setNodes((currentNodes) =>
          currentNodes.map((n) =>
            n.id === draggedNode.id
              ? {
                  ...n,
                  parentId: targetGroup.id,
                  extent: 'parent',
                  position: {
                    x: Math.max(12, absPos.x - targetGroup.position.x),
                    y: Math.max(44, absPos.y - targetGroup.position.y),
                  },
                }
              : n
          )
        );
      } else if (willDetach) {
        setNodes((currentNodes) =>
          currentNodes.map((n) =>
            n.id === draggedNode.id
              ? {
                  ...n,
                  parentId: undefined,
                  extent: undefined,
                  position: absPos,
                }
              : n
          )
        );
      }
    },
    [nodes, pushHistory, setNodes]
  );

  // Intercept keyboard removals (Delete/Backspace) so Undo captures 1 step cleanly
  const handleNodesChange = useCallback(
    (changes: NodeChange<AppNode>[]) => {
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
      }
      onNodesChange(changes);
    },
    [edges, nodes, onNodesChange, pushHistory, selectedNodeId, setNodes]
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

  // Node & Edge property updates (discrete clicks push 1 undo step; typing groups within 650ms)
  const handleUpdateNodeData = useCallback(
    (
      id: string,
      patch: Partial<TechNodeData | GroupNodeData | FlowchartNodeData>,
      discrete = false
    ) => {
      const now = Date.now();
      if (discrete || now - lastTextHistoryAtRef.current > 650) {
        pushHistory(nodes, edges);
        lastTextHistoryAtRef.current = discrete ? 0 : now;
      }
      setNodes((nds) =>
        nds.map((n) =>
          n.id === id ? ({ ...n, data: { ...n.data, ...patch } } as AppNode) : n
        )
      );
    },
    [edges, nodes, pushHistory, setNodes]
  );

  const handleUpdateEdgeData = useCallback(
    (id: string, patch: Partial<FlowEdgeData>, discrete = false) => {
      const now = Date.now();
      if (discrete || now - lastTextHistoryAtRef.current > 650) {
        pushHistory(nodes, edges);
        lastTextHistoryAtRef.current = discrete ? 0 : now;
      }
      setEdges((eds) =>
        eds.map((e) =>
          e.id === id
            ? {
                ...e,
                data: {
                  direction: 'forward',
                  speed: 'normal',
                  color: '#2563eb',
                  pathType: 'smoothstep',
                  ...e.data,
                  ...patch,
                },
              }
            : e
        )
      );
    },
    [edges, nodes, pushHistory, setEdges]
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
    },
    [edges, focusNodeId, nodes, pushHistory, selectedNodeId, setEdges, setNodes]
  );

  const handleDuplicateNode = useCallback(
    (id: string) => {
      const original = nodes.find((n) => n.id === id);
      if (!original) return;
      pushHistory(nodes, edges);
      const copy: AppNode = {
        ...structuredClone(original),
        id: `${original.id}_copy_${Date.now().toString(36)}`,
        position: { x: original.position.x + 36, y: original.position.y + 36 },
        selected: false,
      };
      setNodes((nds) => [...nds, copy]);
      setSelectedNodeId(copy.id);
    },
    [edges, nodes, pushHistory, setNodes]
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
      setNodes(arranged);
      requestAnimationFrame(() => {
        reactFlow.fitView({ padding: 0.15, duration: 300 });
      });
    },
    [edges, nodes, pushHistory, reactFlow, setNodes]
  );

  // Project Management
  const handleSelectTemplate = useCallback(
    async (template: ArchitectureTemplate) => {
      const newProj = createProjectFromTemplate(template);
      await saveProject(newProj);
      const list = await listProjects();
      setProjects(list);
      loadProjectIntoCanvas(newProj);
    },
    [loadProjectIntoCanvas]
  );

  const handleCreateBlank = useCallback(async () => {
    const newProj = createBlankProject(`Arquitectura ${projects.length + 1}`);
    await saveProject(newProj);
    const list = await listProjects();
    setProjects(list);
    loadProjectIntoCanvas(newProj);
  }, [loadProjectIntoCanvas, projects.length]);

  const handleSelectProject = useCallback(
    (id: string) => {
      const found = projects.find((p) => p.id === id);
      if (found) loadProjectIntoCanvas(found);
    },
    [loadProjectIntoCanvas, projects]
  );

  const handleDuplicateProject = useCallback(
    async (proj: ArchProject) => {
      const now = Date.now();
      const copy: ArchProject = {
        ...structuredClone(proj),
        id: `proj_${now}_${Math.random().toString(36).slice(2, 6)}`,
        name: `${proj.name} (Copia)`,
        createdAt: now,
        updatedAt: now,
      };
      await saveProject(copy);
      setProjects(await listProjects());
      loadProjectIntoCanvas(copy);
    },
    [loadProjectIntoCanvas]
  );

  const handleDeleteProject = useCallback(
    async (id: string) => {
      await deleteDbProject(id);
      const remaining = await listProjects();
      setProjects(remaining);
      if (activeProjectMeta?.id === id && remaining.length > 0) {
        loadProjectIntoCanvas(remaining[0]);
      }
    },
    [activeProjectMeta?.id, loadProjectIntoCanvas]
  );

  const handleImportProject = useCallback(
    async (proj: ArchProject) => {
      await saveProject(proj);
      setProjects(await listProjects());
      loadProjectIntoCanvas(proj);
    },
    [loadProjectIntoCanvas]
  );

  const handleImportBackup = useCallback(
    async (importedList: ArchProject[]) => {
      for (const proj of importedList) {
        await saveProject(proj);
      }
      setProjects(await listProjects());
      if (importedList.length > 0) {
        loadProjectIntoCanvas(importedList[0]);
      }
    },
    [loadProjectIntoCanvas]
  );

  // Compute Flow Trace dimming and simulation runtime properties for display
  const trace = useMemo(
    () => computeFlowTrace(focusNodeId, nodes, edges),
    [focusNodeId, nodes, edges]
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
          direction: 'forward',
          speed: 'normal',
          color: '#6366f1',
          pathType: 'smoothstep',
          ...e.data,
          paused: !isPlaying,
          speedMultiplier,
        },
      } as AppEdge;
    });
  }, [edges, isPlaying, speedMultiplier, trace]);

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
      {!isFullscreen && (
        <TopBar
          projectName={activeProjectMeta?.name ?? 'Schemal'}
          onRenameProject={(name) =>
            setActiveProjectMeta((prev) => (prev ? { ...prev, name } : prev))
          }
          saveStatus={saveStatus}
          canUndo={past.length > 0}
          canRedo={future.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          speedMultiplier={speedMultiplier}
          onChangeSpeed={setSpeedMultiplier}
          focusNodeId={focusNodeId}
          onClearFocus={() => setFocusNodeId(null)}
          onAutoLayout={handleAutoLayout}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onOpenProjects={() => setProjectsModalOpen(true)}
          onSelectTemplate={handleSelectTemplate}
          onOpenShare={() => setShareModalOpen(true)}
          onOpenExport={() => setExportModalOpen(true)}
          interactionMode={interactionMode}
          onChangeInteractionMode={(mode) => {
            setInteractionMode(mode);
            setConnectSourceId(null);
            if (mode === 'pan') {
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
            }
          }}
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
          {/* Floating toggles when sidebars are hidden */}
          {!leftSidebarOpen && (
            <button
              type="button"
              onClick={() => setLeftSidebarOpen(true)}
              className="schemal-hud absolute left-3 top-3 z-20 inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:border-blue-600 transition-colors"
            >
              <PanelLeftOpen className="h-3.5 w-3.5 text-neutral-500" />
              Módulos
            </button>
          )}

          {!rightSidebarOpen && !isFullscreen && (selectedNode || selectedEdge) && (
            <button
              type="button"
              onClick={() => setRightSidebarOpen(true)}
              className="schemal-hud absolute right-3 top-3 z-20 inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:border-blue-600 transition-colors"
            >
              <PanelRightOpen className="h-3.5 w-3.5 text-neutral-500" />
              Inspector
            </button>
          )}

          {/* Fullscreen presentation HUD */}
          {isFullscreen && (
            <div className="schemal-hud absolute right-3 top-3 z-20 flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-1">
              <span className="hidden sm:inline px-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 max-w-[180px] truncate">
                {activeProjectMeta?.name ?? 'Schemal'}
              </span>
              <div className="hidden sm:block h-4 w-px bg-neutral-200 dark:bg-neutral-800" />
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                title={isPlaying ? 'Pausar flujos' : 'Reanudar flujos'}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5 text-neutral-600 dark:text-neutral-300" />
                ) : (
                  <Play className="h-3.5 w-3.5 text-neutral-400" />
                )}
              </button>
              <button
                type="button"
                onClick={() => reactFlow.fitView({ padding: 0.1, duration: 280 })}
                title="Encuadrar diagrama completo"
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <Scan className="h-3.5 w-3.5 text-neutral-500" />
                <span className="hidden md:inline">Encuadrar</span>
              </button>
              <button
                type="button"
                onClick={() => setInteractionMode((prev) => (prev === 'pan' ? 'move' : 'pan'))}
                title={
                  isCanvasLocked
                    ? 'Desbloquear edición del diagrama'
                    : 'Bloquear elementos para desplazarse libremente'
                }
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors ${
                  isCanvasLocked
                    ? 'bg-blue-600 text-white'
                    : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                {isCanvasLocked ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5 text-neutral-500" />}
                <span className="hidden md:inline">{isCanvasLocked ? 'Bloqueado' : 'Bloquear'}</span>
              </button>
              {!rightSidebarOpen && (selectedNode || selectedEdge) && (
                <button
                  type="button"
                  onClick={() => setRightSidebarOpen(true)}
                  title="Mostrar Inspector"
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <PanelRightOpen className="h-3.5 w-3.5 text-neutral-500" />
                </button>
              )}
              <button
                type="button"
                onClick={handleToggleFullscreen}
                title="Salir de Pantalla Completa (Esc)"
                className="inline-flex items-center gap-1.5 rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                Salir
              </button>
            </div>
          )}

          {!isFullscreen && (
            <button
              type="button"
              onClick={handleToggleFullscreen}
              title="Ver en Pantalla Completa"
              className="schemal-hud absolute bottom-4 right-4 z-10 hidden sm:inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:border-blue-600 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
              style={{ right: 16, bottom: 168 }}
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Pantalla completa
            </button>
          )}

          {interactionMode === 'connect' && !isFullscreen && (
            <div className="schemal-hud absolute left-1/2 top-3 z-20 -translate-x-1/2 flex items-center gap-2.5 rounded border border-blue-600 bg-white dark:bg-neutral-950 px-3 py-1.5 text-xs text-neutral-800 dark:text-neutral-100">
              <span>
                {connectSourceId
                  ? 'Ahora haz clic en el nodo destino para unirlos'
                  : 'Modo Conectar: haz clic en el nodo origen'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setInteractionMode('move');
                  setConnectSourceId(null);
                }}
                className="rounded border border-neutral-200 dark:border-neutral-800 px-2 py-0.5 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                Listo
              </button>
            </div>
          )}

          {interactionMode === 'pan' && !isFullscreen && (
            <div className="schemal-hud absolute left-1/2 top-3 z-20 -translate-x-1/2 flex items-center gap-2.5 rounded border border-blue-600 bg-white dark:bg-neutral-950 px-3 py-1.5 text-xs text-neutral-800 dark:text-neutral-100">
              <Lock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>Pantalla bloqueada: arrastra libremente sin mover elementos</span>
              <button
                type="button"
                onClick={() => setInteractionMode('move')}
                className="inline-flex items-center gap-1 rounded border border-neutral-200 dark:border-neutral-800 px-2 py-0.5 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:border-blue-600 hover:text-blue-600 dark:hover:text-blue-400"
              >
                <LockOpen className="h-3 w-3" />
                Desbloquear
              </button>
            </div>
          )}

          <EdgeEditingContext.Provider value={edgeEditingValue}>
            <ReactFlow
              nodes={displayNodes}
              edges={displayEdges}
              onNodesChange={handleNodesChange}
              onEdgesChange={handleEdgesChange}
              onConnect={onConnect}
              onReconnect={onReconnect}
              edgesReconnectable={interactionMode === 'move'}
              onDrop={onDrop}
            onDragOver={onDragOver}
            onNodeDragStart={onNodeDragStart}
            onNodeDragStop={onNodeDragStop}
            nodesDraggable={interactionMode === 'move'}
            nodesConnectable={!isCanvasLocked}
            elementsSelectable={!isCanvasLocked}
            elevateNodesOnSelect={false}
            connectionRadius={32}
            onNodeClick={(_e, node) => {
              if (interactionMode === 'connect') {
                if (!connectSourceId) {
                  setConnectSourceId(node.id);
                } else if (connectSourceId === node.id) {
                  setConnectSourceId(null);
                } else {
                  const srcNode = nodes.find((n) => n.id === connectSourceId);
                  const srcAbs = srcNode ? getAbsolutePosition(srcNode, nodes) : { x: 0, y: 0 };
                  const tgtAbs = getAbsolutePosition(node, nodes);
                  const dx = tgtAbs.x - srcAbs.x;
                  const dy = tgtAbs.y - srcAbs.y;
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
                  if (!isFullscreen) setRightSidebarOpen(true);
                }
                return;
              }
              setSelectedNodeId(node.id);
              setSelectedEdgeId(null);
              if (!isFullscreen) setRightSidebarOpen(true);
            }}
            onEdgeClick={(_e, edge) => {
              setSelectedEdgeId(edge.id);
              setSelectedNodeId(null);
              if (!isFullscreen) setRightSidebarOpen(true);
            }}
            onPaneClick={() => {
              setConnectSourceId(null);
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
            }}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            connectionMode={ConnectionMode.Loose}
            colorMode={theme}
            fitView
            deleteKeyCode={isCanvasLocked ? null : ['Delete', 'Backspace']}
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
            <MiniMap
              pannable
              zoomable
              className="!bg-white dark:!bg-neutral-950 !border !border-neutral-200 dark:!border-neutral-800 !rounded"
              nodeColor={(n) => String((n.data as { color?: string })?.color ?? '#2563eb')}
            />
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

      <ProjectsModal
        open={projectsModalOpen}
        onClose={() => setProjectsModalOpen(false)}
        projects={projects}
        activeProjectId={activeProjectMeta?.id ?? ''}
        onSelectProject={handleSelectProject}
        onCreateBlank={handleCreateBlank}
        onDuplicateProject={handleDuplicateProject}
        onDeleteProject={handleDeleteProject}
        onImportProject={handleImportProject}
        onImportBackup={handleImportBackup}
      />

      <ExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        project={currentProject}
        theme={theme}
        getWrapperElement={() => canvasWrapperRef.current}
        getViewportElement={() =>
          canvasWrapperRef.current?.querySelector<HTMLElement>('.react-flow__viewport') ?? null
        }
        getDiagramBounds={() => reactFlow.getNodesBounds(reactFlow.getNodes())}
      />

      <ShareBlueprintModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        project={currentProject}
        onBuildProject={handleImportProject}
      />

      <CustomNodeModal
        open={customNodeModalOpen}
        onClose={() => setCustomNodeModalOpen(false)}
        onCreate={handleQuickAdd}
      />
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
