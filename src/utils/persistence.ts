import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { AppEdge, AppNode, ArchProject } from '../types/architecture';

interface SchemalDB extends DBSchema {
  projects: {
    key: string;
    value: ArchProject;
    indexes: { 'by-updated': number };
  };
  meta: {
    key: string;
    value: { key: string; value: string };
  };
}

const DB_NAME = 'schemal-db';
const DB_VERSION = 1;
const LAST_PROJECT_KEY = 'lastActiveProjectId';

let dbPromise: Promise<IDBPDatabase<SchemalDB>> | null = null;

function getDB(): Promise<IDBPDatabase<SchemalDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SchemalDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('projects')) {
          const store = db.createObjectStore('projects', { keyPath: 'id' });
          store.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    }).catch((err) => {
      // No dejar en caché un fallo puntual: el siguiente guardado debe poder reintentar.
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

export async function listProjects(): Promise<ArchProject[]> {
  const db = await getDB();
  const all = await db.getAllFromIndex('projects', 'by-updated');
  return all.reverse();
}

export async function saveProject(project: ArchProject): Promise<void> {
  const db = await getDB();
  await db.put('projects', {
    ...project,
    updatedAt: Date.now(),
  });
}

export async function deleteProject(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('projects', id);
}

export async function getLastActiveProjectId(): Promise<string | null> {
  const db = await getDB();
  const entry = await db.get('meta', LAST_PROJECT_KEY);
  return entry?.value ?? null;
}

export async function setLastActiveProjectId(id: string): Promise<void> {
  const db = await getDB();
  await db.put('meta', { key: LAST_PROJECT_KEY, value: id });
}

export function serializeProjectJson(project: ArchProject): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      app: 'Schemal',
      project,
    },
    null,
    2
  );
}

const NODE_TYPES = new Set<unknown>(['techNode', 'groupNode', 'flowchartNode']);

/**
 * Descarta nodos y conexiones corruptos de un JSON externo: uno solo sin posición
 * rompería el lienzo y además quedaría guardado en IndexedDB.
 */
function normalizeGraph(rawNodes: unknown[], rawEdges: unknown[]): { nodes: AppNode[]; edges: AppEdge[] } {
  const ids = new Set<string>();
  const valid = (rawNodes as Array<AppNode | null>).filter((n): n is AppNode => {
    const ok =
      typeof n?.id === 'string' &&
      !ids.has(n.id) &&
      NODE_TYPES.has(n.type) &&
      Number.isFinite(n.position?.x) &&
      Number.isFinite(n.position?.y) &&
      Boolean(n.data) &&
      typeof n.data === 'object';
    if (ok) ids.add(n.id);
    return ok;
  });
  if (rawNodes.length > 0 && valid.length === 0) {
    throw new Error('El archivo no contiene nodos válidos de Schemal.');
  }

  const groupIds = new Set(valid.filter((n) => n.type === 'groupNode').map((n) => n.id));
  const nodes = valid.map((n) =>
    n.parentId && !groupIds.has(n.parentId) ? { ...n, parentId: undefined } : n
  );

  const edgeIds = new Set<string>();
  const edges = (rawEdges as Array<AppEdge | null>).filter((e): e is AppEdge => {
    const ok =
      typeof e?.id === 'string' && !edgeIds.has(e.id) && ids.has(e.source) && ids.has(e.target);
    if (ok) edgeIds.add(e.id);
    return ok;
  });

  return { nodes, edges };
}

export function parseProjectJson(raw: string): ArchProject {
  const parsed = JSON.parse(raw) as unknown;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Archivo JSON inválido.');
  }

  const candidate =
    'project' in parsed && parsed.project && typeof parsed.project === 'object'
      ? (parsed.project as Partial<ArchProject>)
      : (parsed as Partial<ArchProject>);

  if (!Array.isArray(candidate.nodes) || !Array.isArray(candidate.edges)) {
    throw new Error('El archivo no contiene nodos ni conexiones válidos de Schemal.');
  }

  const now = Date.now();
  return {
    id: `proj_${now}_${Math.random().toString(36).slice(2, 7)}`,
    name: typeof candidate.name === 'string' && candidate.name.trim() ? candidate.name.trim() : 'Proyecto Importado',
    description: typeof candidate.description === 'string' ? candidate.description : '',
    createdAt: typeof candidate.createdAt === 'number' ? candidate.createdAt : now,
    updatedAt: now,
    ...normalizeGraph(candidate.nodes, candidate.edges),
  };
}

/**
 * Serializes all local projects into a portable multi-project JSON backup.
 */
export function serializeProjectsBackupJson(projects: ArchProject[]): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      app: 'SchemalBackup',
      exportedAt: Date.now(),
      projects,
    },
    null,
    2
  );
}

/**
 * Parses a multi-project SchemalBackup JSON, returning normalized projects or null if single-project JSON.
 */
export function tryParseProjectsBackupJson(raw: string): ArchProject[] | null {
  const parsed = JSON.parse(raw) as unknown;
  if (!parsed || typeof parsed !== 'object' || !('projects' in parsed)) {
    return null;
  }
  const container = parsed as { projects?: unknown };
  if (!Array.isArray(container.projects)) {
    return null;
  }

  const now = Date.now();
  const valid: ArchProject[] = [];
  container.projects.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const candidate = item as Partial<ArchProject>;
    if (!Array.isArray(candidate.nodes) || !Array.isArray(candidate.edges)) return;
    valid.push({
      id: `proj_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      name:
        typeof candidate.name === 'string' && candidate.name.trim()
          ? candidate.name.trim()
          : `Proyecto Respaldo ${idx + 1}`,
      description: typeof candidate.description === 'string' ? candidate.description : '',
      createdAt: typeof candidate.createdAt === 'number' ? candidate.createdAt : now,
      updatedAt: now,
      ...normalizeGraph(candidate.nodes, candidate.edges),
    });
  });

  if (valid.length === 0) {
    throw new Error('El respaldo JSON no contiene proyectos válidos de Schemal.');
  }
  return valid;
}
