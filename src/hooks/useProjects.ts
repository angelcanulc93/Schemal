import { useReactFlow } from '@xyflow/react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import { IS_EMBED } from '../config';
import {
  ARCHITECTURE_TEMPLATES,
  createBlankProject,
  createProjectFromTemplate,
  type ArchitectureTemplate,
} from '../data/templates';
import type { AppEdge, AppNode, ArchProject } from '../types/architecture';
import { decodeShareTokenToProject } from '../utils/blueprint';
import { getProjectSignature, sanitizeEdges, sanitizeNodes } from '../utils/graph';
import {
  deleteProject as deleteDbProject,
  getLastActiveProjectId,
  listProjects,
  saveProject,
  setLastActiveProjectId,
} from '../utils/persistence';

const INVALID_LINK_MESSAGE =
  'El enlace compartido está incompleto o dañado. Pide que te lo envíen de nuevo.';

interface UseProjectsOptions {
  nodes: AppNode[];
  edges: AppEdge[];
  nodesRef: MutableRefObject<AppNode[]>;
  edgesRef: MutableRefObject<AppEdge[]>;
  setNodes: Dispatch<SetStateAction<AppNode[]>>;
  setEdges: Dispatch<SetStateAction<AppEdge[]>>;
  /** Debe ser estable: la carga inicial depende de ella. */
  onProjectLoaded: () => void;
  onNotice: (message: string) => void;
}

/** Proyectos guardados: carga inicial, enlaces compartidos, autoguardado y operaciones de la lista. */
export function useProjects({
  nodes,
  edges,
  nodesRef,
  edgesRef,
  setNodes,
  setEdges,
  onProjectLoaded,
  onNotice,
}: UseProjectsOptions) {
  const reactFlow = useReactFlow<AppNode, AppEdge>();
  const [projects, setProjects] = useState<ArchProject[]>([]);
  const [activeProjectMeta, setActiveProjectMeta] = useState<Omit<
    ArchProject,
    'nodes' | 'edges'
  > | null>(null);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');

  const activeProjectMetaRef = useRef(activeProjectMeta);
  activeProjectMetaRef.current = activeProjectMeta;
  const isHydratingRef = useRef(true);
  const lastSavedSignatureRef = useRef('');
  const fitFrameRef = useRef(0);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
  }, [edgesRef, nodesRef]);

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
      onProjectLoaded();
      if (!IS_EMBED) {
        setLastActiveProjectId(proj.id).catch((err) => {
          console.warn('No se pudo guardar el último proyecto activo en IndexedDB.', err);
        });
      }
      // Encuadrar cuando React Flow haya medido todos los nodos nuevos: antes, fitView
      // calcula con los que ya tenga y puede dejar la vista sobre uno solo.
      cancelAnimationFrame(fitFrameRef.current);
      let framesLeft = 60;
      const fitWhenMeasured = () => {
        const current = reactFlow.getNodes();
        const ready =
          current.length === cleanNodes.length &&
          cleanNodes.every((n) => {
            const rendered = reactFlow.getInternalNode(n.id);
            return Boolean(rendered?.measured.width && rendered.internals.handleBounds);
          });
        if (!ready && framesLeft-- > 0) {
          fitFrameRef.current = requestAnimationFrame(fitWhenMeasured);
          return;
        }
        void reactFlow.fitView(IS_EMBED ? { padding: 0.08 } : { padding: 0.16, duration: 280 });
      };
      fitFrameRef.current = requestAnimationFrame(() => {
        isHydratingRef.current = false;
        fitWhenMeasured();
      });
    },
    [cancelPendingSave, onProjectLoaded, reactFlow, setEdges, setNodes]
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
      sharedProject = await decodeShareTokenToProject(token);
    } catch (err) {
      console.warn('Token de enlace compartido inválido; cargando proyectos locales.', err);
      // Quitarlo de la URL para que el aviso no reaparezca en cada recarga
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      onNotice(INVALID_LINK_MESSAGE);
      return false;
    }

    await storeProjects([sharedProject]);
    loadProjectIntoCanvas(sharedProject);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    return true;
  }, [loadProjectIntoCanvas, onNotice, storeProjects]);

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
            proj = await decodeShareTokenToProject(hash.slice('#share='.length));
          } catch (err) {
            console.warn('Token de enlace compartido inválido en modo embed.', err);
            onNotice(INVALID_LINK_MESSAGE);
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
  }, [loadProjectIntoCanvas, onNotice, tryLoadShareHash]);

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
  }, [activeProjectMeta, edges, edgesRef, nodes, nodesRef]);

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

  const renameProject = useCallback((name: string) => {
    setActiveProjectMeta((prev) => (prev ? { ...prev, name } : prev));
  }, []);

  return {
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
  };
}
