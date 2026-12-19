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

// ?embed=1 → vista de solo lectura en memoria (iframes del portafolio y capturas).
const IS_EMBED = new URLSearchParams(window.location.search).get('embed') === '1';

const DEFAULT_EDGE_DATA: FlowEdgeData = {
  direction: 'forward',
  speed: 'normal',
  color: '#2563eb',
  pathType: 'smoothstep',
};

/** Quita la selección conservando la referencia si no había nada seleccionado. */
function deselectAll<T extends { selected?: boolean }>(items: T[]): T[] {
  return items.some((i) => i.selected)
    ? items.map((i) => (i.selected ? { ...i, selected: false } : i))
    : items;
}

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

function getNodeBoxSize(node: AppNode): { width: number; height: number } {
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

function groupContains(group: AppNode, x: number, y: number): boolean {
  const { width, height } = getNodeBoxSize(group);
  return (
    x >= group.position.x &&
    x <= group.position.x + width &&
    y >= group.position.y &&
    y <= group.position.y + height
  );
}

function ensureParentsBeforeChildren(nds: AppNode[]): AppNode[] {
  const groups = nds.filter((n) => n.type === 'groupNode');
  const others = nds.filter((n) => n.type !== 'groupNode');
  return [...groups, ...others];
}

function sanitizeNodes(nds: AppNode[]): AppNode[] {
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

function sanitizeEdges(eds: AppEdge[]): AppEdge[] {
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

function getInitialTheme(): 'dark' | 'light' {
  try {
    const saved = window.localStorage.getItem('schemal-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch (err) {
    console.warn('No se pudo leer la preferencia de tema en localStorage.', err);
  }
  return 'dark';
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

  const [theme, setTheme] = useState<'dark' | 'light'>(getInitialTheme);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');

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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [interactionMode, setInteractionMode] = useState<'move' | 'connect' | 'pan'>(
    IS_EMBED ? 'pan' : 'move'
  );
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
  const lastTextHistoryKeyRef = useRef<string>('');
  const lastSavedSignatureRef = useRef<string>('');
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const edgesRef = useRef(edges);
  edgesRef.current = edges;
  const activeProjectMetaRef = useRef(activeProjectMeta);
  activeProjectMetaRef.current = activeProjectMeta;
  const interactionModeRef = useRef(interactionMode);
  interactionModeRef.current = interactionMode;
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;
  const edgeDragSnapshotRef = useRef<HistorySnapshot | null>(null);
  const resizeStartSnapshotRef = useRef<HistorySnapshot | null>(null);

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
    (mode: 'move' | 'connect' | 'pan') => {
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

  const getSnapshotSignature = useCallback(
    (snapNodes: AppNode[], snapEdges: AppEdge[]) =>
      JSON.stringify({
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
      }),
    []
  );

  const getProjectSignature = useCallback(
    (
      meta: Pick<ArchProject, 'id' | 'name' | 'description'>,
      snapNodes: AppNode[],
      snapEdges: AppEdge[]
    ) =>
      JSON.stringify({
        id: meta.id,
        name: meta.name,
        description: meta.description,
        graph: getSnapshotSignature(snapNodes, snapEdges),
      }),
    [getSnapshotSignature]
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
          {
            nodes: sanitizeNodes(structuredClone(snapshotNodes)),
            edges: sanitizeEdges(structuredClone(snapshotEdges)),
          },
        ];
      });
      setFuture([]);
    },
    [getSnapshotSignature]
  );

  const cancelPendingSave = useCallback(() => {
    if (autoSaveTimerRef.current !== null) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    setSaveStatus('saved');
  }, []);

  const flushCurrentProject = useCallback(async () => {
    if (autoSaveTimerRef.current !== null) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    const meta = activeProjectMetaRef.current;
    if (IS_EMBED || !meta || isHydratingRef.current) return;

    const cleanNodes = sanitizeNodes(nodesRef.current);
    const cleanEdges = sanitizeEdges(edgesRef.current);
    const sig = getProjectSignature(meta, cleanNodes, cleanEdges);
    if (sig === lastSavedSignatureRef.current) {
      setSaveStatus('saved');
      return;
    }

    const fullProject: ArchProject = {
      ...meta,
      updatedAt: Date.now(),
      nodes: cleanNodes,
      edges: cleanEdges,
    };

    try {
      await saveProject(fullProject);
      lastSavedSignatureRef.current = sig;
      setProjects(await listProjects());
      setSaveStatus('saved');
    } catch (err) {
      console.warn('No se pudo guardar el proyecto en IndexedDB.', err);
      setSaveStatus('error');
    }
  }, [getProjectSignature]);

  // Theme sync with <html> + localStorage persistence
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('schemal-theme', theme);
    } catch (err) {
      console.warn('No se pudo guardar la preferencia de tema en localStorage.', err);
    }
  }, [theme]);

  const enterFullscreen = useCallback(async () => {
    preFullscreenPanelsRef.current = {
      left: leftSidebarOpen,
      right: rightSidebarOpen,
    };
    setLeftSidebarOpen(false);
    setRightSidebarOpen(false);
    if (interactionModeRef.current === 'connect') {
      setInteractionMode('move');
      setConnectSourceId(null);
    }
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
      if (e.key === 'Escape' && isFullscreen && !document.fullscreenElement && !anyModalOpen) {
        void exitFullscreen();
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('keydown', onEscZen);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('keydown', onEscZen);
    };
  }, [anyModalOpen, exitFullscreen, isFullscreen, reactFlow]);

  const loadProjectIntoCanvas = useCallback(
    (proj: ArchProject) => {
      cancelPendingSave();
      isHydratingRef.current = true;
      const cleanNodes = sanitizeNodes(proj.nodes);
      const cleanEdges = sanitizeEdges(proj.edges);
      const meta = {
        id: proj.id,
        name: proj.name,
        description: proj.description,
        createdAt: proj.createdAt,
        updatedAt: proj.updatedAt,
      };
      activeProjectMetaRef.current = meta;
      lastSavedSignatureRef.current = getProjectSignature(meta, cleanNodes, cleanEdges);
      setActiveProjectMeta(meta);
      setNodes(cleanNodes);
      setEdges(cleanEdges);
      setPast([]);
      setFuture([]);
      lastTextHistoryAtRef.current = 0;
      lastTextHistoryKeyRef.current = '';
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setFocusNodeId(null);
      setConnectSourceId(null);
      if (!IS_EMBED) {
        setLastActiveProjectId(proj.id).catch((err) => {
          console.warn('No se pudo guardar el último proyecto activo en IndexedDB.', err);
        });
      }
      requestAnimationFrame(() => {
        reactFlow.fitView({ padding: 0.16, duration: 280 });
        isHydratingRef.current = false;
      });
      if (IS_EMBED) {
        // En iframes los nodos se miden después del primer frame: reencuadrar al terminar.
        setTimeout(() => reactFlow.fitView({ padding: 0.08 }), 450);
      }
    },
    [cancelPendingSave, getProjectSignature, reactFlow, setEdges, setNodes]
  );

  // Guarda y refresca la lista; si IndexedDB falla, los proyectos siguen en memoria.
  const storeProjects = useCallback(async (toStore: ArchProject[]) => {
    try {
      for (const proj of toStore) {
        await saveProject(proj);
      }
      setProjects(await listProjects());
    } catch (err) {
      console.warn('No se pudo guardar en IndexedDB; cargando en memoria.', err);
      const ids = new Set(toStore.map((p) => p.id));
      setProjects((prev) => [...toStore, ...prev.filter((p) => !ids.has(p.id))]);
    }
  }, []);

  const tryLoadShareHash = useCallback(async (): Promise<boolean> => {
    const hash = window.location.hash;
    if (!hash.startsWith('#share=')) return false;

    let sharedProject: ArchProject;
    try {
      const token = hash.slice('#share='.length);
      sharedProject = decodeShareTokenToProject(token);
    } catch (err) {
      console.warn('Token de enlace compartido inválido; cargando proyectos locales.', err);
      return false;
    }

    await storeProjects([sharedProject]);
    loadProjectIntoCanvas(sharedProject);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    return true;
  }, [loadProjectIntoCanvas, storeProjects]);

  // Initial load from shared URL hash or IndexedDB
  useEffect(() => {
    let cancelled = false;
    async function init() {
      // Modo embed (?embed=1): solo memoria, sin IndexedDB. Pensado para iframes y capturas.
      if (IS_EMBED) {
        let proj: ArchProject | null = null;
        const hash = window.location.hash;
        if (hash.startsWith('#share=')) {
          try {
            proj = decodeShareTokenToProject(hash.slice('#share='.length));
          } catch (err) {
            console.warn('Token de enlace compartido inválido en modo embed.', err);
          }
        }
        proj ??= createProjectFromTemplate(ARCHITECTURE_TEMPLATES[1]);
        if (cancelled) return;
        setProjects([proj]);
        loadProjectIntoCanvas(proj);
        return;
      }
      try {
        const loadedShare = await tryLoadShareHash();
        if (loadedShare || cancelled) return;

        const stored = await listProjects();
        if (cancelled) return;

        if (stored.length > 0) {
          setProjects(stored);
          const lastId = await getLastActiveProjectId();
          if (cancelled) return;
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
        if (cancelled) return;
        const fallback = createProjectFromTemplate(ARCHITECTURE_TEMPLATES[0]);
        setProjects([fallback]);
        loadProjectIntoCanvas(fallback);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [loadProjectIntoCanvas, tryLoadShareHash]);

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

  // Support pasting a #share= link into an already-open tab
  useEffect(() => {
    if (IS_EMBED) return;
    const onHashChange = () => {
      if (window.location.hash.startsWith('#share=')) {
        void (async () => {
          await flushCurrentProject();
          await tryLoadShareHash();
        })();
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [flushCurrentProject, tryLoadShareHash]);

  // Debounced auto-save to IndexedDB (skips no-op selection/measurement updates)
  useEffect(() => {
    if (IS_EMBED || !activeProjectMeta || isHydratingRef.current) return;

    const sig = getProjectSignature(activeProjectMeta, nodes, edges);
    if (sig === lastSavedSignatureRef.current) {
      setSaveStatus('saved');
      return;
    }

    setSaveStatus('saving');
    if (autoSaveTimerRef.current !== null) {
      clearTimeout(autoSaveTimerRef.current);
    }

    const targetId = activeProjectMeta.id;
    autoSaveTimerRef.current = setTimeout(() => {
      autoSaveTimerRef.current = null;
      const meta = activeProjectMetaRef.current;
      if (!meta || meta.id !== targetId) return;

      const cleanNodes = sanitizeNodes(nodesRef.current);
      const cleanEdges = sanitizeEdges(edgesRef.current);
      const latestSig = getProjectSignature(meta, cleanNodes, cleanEdges);
      const fullProject: ArchProject = {
        ...meta,
        updatedAt: Date.now(),
        nodes: cleanNodes,
        edges: cleanEdges,
      };

      void (async () => {
        let status: 'saved' | 'error' = 'saved';
        try {
          await saveProject(fullProject);
          lastSavedSignatureRef.current = latestSig;
          setProjects(await listProjects());
        } catch (err) {
          console.warn('Error al guardar cambios en IndexedDB.', err);
          status = 'error';
        }
        // Si hay otro guardado programado, es ese el que debe informar el estado.
        if (activeProjectMetaRef.current?.id === targetId && autoSaveTimerRef.current === null) {
          setSaveStatus(status);
        }
      })();
    }, 750);

    return () => {
      if (autoSaveTimerRef.current !== null) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [activeProjectMeta, edges, getProjectSignature, nodes]);

  // Flush unsaved edits when hiding/closing the browser tab
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushCurrentProject();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [flushCurrentProject]);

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

  // Undo / Redo handlers (reconciles selection and ignores no-op duplicates)
  const restoreSnapshot = useCallback(
    (snap: HistorySnapshot) => {
      lastTextHistoryAtRef.current = 0;
      lastTextHistoryKeyRef.current = '';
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

  const takeSnapshot = useCallback(
    (): HistorySnapshot => ({
      nodes: sanitizeNodes(structuredClone(nodesRef.current)),
      edges: sanitizeEdges(structuredClone(edgesRef.current)),
    }),
    []
  );

  const handleUndo = useCallback(() => {
    const previous = past[past.length - 1];
    if (!previous) return;
    const current = takeSnapshot();
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [current, ...f]);
    restoreSnapshot(previous);
  }, [past, restoreSnapshot, takeSnapshot]);

  const handleRedo = useCallback(() => {
    const next = future[0];
    if (!next) return;
    const current = takeSnapshot();
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, current]);
    restoreSnapshot(next);
  }, [future, restoreSnapshot, takeSnapshot]);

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
  }, [
    anyModalOpen,
    connectSourceId,
    handleChangeInteractionMode,
    handleRedo,
    handleUndo,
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
        const now = Date.now();
        if (
          lastTextHistoryKeyRef.current !== 'keyboard-move' ||
          now - lastTextHistoryAtRef.current > 650
        ) {
          pushHistory(nodesRef.current, edgesRef.current);
        }
        lastTextHistoryAtRef.current = now;
        lastTextHistoryKeyRef.current = 'keyboard-move';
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
      getSnapshotSignature,
      nodes,
      onNodesChange,
      pushHistory,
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
      const now = Date.now();
      const fieldKey = `node:${id}:${Object.keys(patch).sort().join(',')}`;
      if (
        discrete ||
        lastTextHistoryKeyRef.current !== fieldKey ||
        now - lastTextHistoryAtRef.current > 650
      ) {
        pushHistory(nodes, edges);
      }
      lastTextHistoryAtRef.current = discrete ? 0 : now;
      lastTextHistoryKeyRef.current = discrete ? '' : fieldKey;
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
      const fieldKey = `edge:${id}:${Object.keys(patch).sort().join(',')}`;
      if (
        discrete ||
        lastTextHistoryKeyRef.current !== fieldKey ||
        now - lastTextHistoryAtRef.current > 650
      ) {
        pushHistory(nodes, edges);
      }
      lastTextHistoryAtRef.current = discrete ? 0 : now;
      lastTextHistoryKeyRef.current = discrete ? '' : fieldKey;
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

  // Project Management
  const handleSelectTemplate = useCallback(
    async (template: ArchitectureTemplate) => {
      await flushCurrentProject();
      const newProj = createProjectFromTemplate(template);
      await storeProjects([newProj]);
      loadProjectIntoCanvas(newProj);
    },
    [flushCurrentProject, loadProjectIntoCanvas, storeProjects]
  );

  const handleCreateBlank = useCallback(async () => {
    await flushCurrentProject();
    const newProj = createBlankProject(`Arquitectura ${projects.length + 1}`);
    await storeProjects([newProj]);
    loadProjectIntoCanvas(newProj);
  }, [flushCurrentProject, loadProjectIntoCanvas, projects.length, storeProjects]);

  const handleSelectProject = useCallback(
    async (id: string) => {
      if (id === activeProjectMetaRef.current?.id) return;
      await flushCurrentProject();
      try {
        const latest = await listProjects();
        setProjects(latest);
        const found = latest.find((p) => p.id === id);
        if (found) {
          loadProjectIntoCanvas(found);
          return;
        }
      } catch (err) {
        console.warn('No se pudo leer la lista de proyectos desde IndexedDB.', err);
      }
      const fallback = projects.find((p) => p.id === id);
      if (fallback) loadProjectIntoCanvas(fallback);
    },
    [flushCurrentProject, loadProjectIntoCanvas, projects]
  );

  const handleDuplicateProject = useCallback(
    async (proj: ArchProject) => {
      await flushCurrentProject();
      const now = Date.now();
      const copy: ArchProject = {
        ...structuredClone(proj),
        id: `proj_${now}_${Math.random().toString(36).slice(2, 6)}`,
        name: `${proj.name.trim() || 'Sin título'} (Copia)`,
        createdAt: now,
        updatedAt: now,
        nodes: sanitizeNodes(proj.nodes),
        edges: sanitizeEdges(proj.edges),
      };
      await storeProjects([copy]);
      loadProjectIntoCanvas(copy);
    },
    [flushCurrentProject, loadProjectIntoCanvas, storeProjects]
  );

  const handleDeleteProject = useCallback(
    async (id: string) => {
      const isDeletingActive = activeProjectMetaRef.current?.id === id;
      if (isDeletingActive) {
        cancelPendingSave();
      }
      let remaining: ArchProject[];
      try {
        await deleteDbProject(id);
        remaining = await listProjects();
      } catch (err) {
        console.warn('No se pudo eliminar el proyecto de IndexedDB.', err);
        remaining = projects.filter((p) => p.id !== id);
      }

      if (remaining.length === 0) {
        const fallback = createBlankProject('Arquitectura 1');
        try {
          await saveProject(fallback);
          remaining = await listProjects();
        } catch {
          remaining = [fallback];
        }
        setProjects(remaining);
        loadProjectIntoCanvas(remaining[0]);
        return;
      }

      setProjects(remaining);
      if (isDeletingActive) {
        loadProjectIntoCanvas(remaining[0]);
      }
    },
    [cancelPendingSave, loadProjectIntoCanvas, projects]
  );

  const handleImportProject = useCallback(
    async (proj: ArchProject) => {
      await flushCurrentProject();
      const cleanProj: ArchProject = {
        ...proj,
        nodes: sanitizeNodes(proj.nodes),
        edges: sanitizeEdges(proj.edges),
      };
      await storeProjects([cleanProj]);
      loadProjectIntoCanvas(cleanProj);
    },
    [flushCurrentProject, loadProjectIntoCanvas, storeProjects]
  );

  const handleImportBackup = useCallback(
    async (importedList: ArchProject[]) => {
      if (importedList.length === 0) return;
      await flushCurrentProject();
      const cleanedList = importedList.map((proj) => ({
        ...proj,
        nodes: sanitizeNodes(proj.nodes),
        edges: sanitizeEdges(proj.edges),
      }));
      await storeProjects(cleanedList);
      loadProjectIntoCanvas(cleanedList[0]);
    },
    [flushCurrentProject, loadProjectIntoCanvas, storeProjects]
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
          Abrir en Schemal ↗
        </a>
      )}
      {!isFullscreen && !IS_EMBED && (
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
          {/* Floating toggles when sidebars are hidden */}
          {!leftSidebarOpen && !IS_EMBED && (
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
                onClick={() => handleChangeInteractionMode(isCanvasLocked ? 'move' : 'pan')}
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

          {!isFullscreen && !IS_EMBED && (
            <button
              type="button"
              onClick={handleToggleFullscreen}
              title="Ver en Pantalla Completa"
              className="schemal-hud absolute z-10 hidden sm:inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:border-blue-600 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
              style={{ right: 16, bottom: 174 }}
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

          {interactionMode === 'pan' && !isFullscreen && !IS_EMBED && (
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
