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
    });
  }
  return dbPromise;
}

export async function listProjects(): Promise<ArchProject[]> {
  const db = await getDB();
  const all = await db.getAllFromIndex('projects', 'by-updated');
  return all.reverse();
}

export async function getProject(id: string): Promise<ArchProject | undefined> {
  const db = await getDB();
  return db.get('projects', id);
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
    nodes: candidate.nodes as AppNode[],
    edges: candidate.edges as AppEdge[],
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
      nodes: candidate.nodes as AppNode[],
      edges: candidate.edges as AppEdge[],
    });
  });

  if (valid.length === 0) {
    throw new Error('El respaldo JSON no contiene proyectos válidos de Schemal.');
  }
  return valid;
}
