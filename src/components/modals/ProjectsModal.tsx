import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Check, Copy, Download, FileUp, FolderOpen, Plus, Trash2, X } from 'lucide-react';
import type { ArchProject } from '../../types/architecture';
import { parseAnyJsonToProject } from '../../utils/blueprint';
import { triggerDownload } from '../../utils/exportDiagram';
import {
  serializeProjectsBackupJson,
  tryParseProjectsBackupJson,
} from '../../utils/persistence';

interface ProjectsModalProps {
  open: boolean;
  onClose: () => void;
  projects: ArchProject[];
  activeProjectId: string;
  onSelectProject: (id: string) => void | Promise<void>;
  onCreateBlank: () => void | Promise<void>;
  onDuplicateProject: (project: ArchProject) => void | Promise<void>;
  onDeleteProject: (id: string) => void | Promise<void>;
  onImportProject: (project: ArchProject) => void | Promise<void>;
  onImportBackup: (projects: ArchProject[]) => void | Promise<void>;
}

export function ProjectsModal({
  open,
  onClose,
  projects,
  activeProjectId,
  onSelectProject,
  onCreateBlank,
  onDuplicateProject,
  onDeleteProject,
  onImportProject,
  onImportBackup,
}: ProjectsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setImportError(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  if (!open) return null;

  const handleDownloadBackup = () => {
    setImportError(null);
    try {
      const json = serializeProjectsBackupJson(projects);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      triggerDownload(blob, `schemal-respaldo-${new Date().toISOString().slice(0, 10)}.json`);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'No se pudo generar el respaldo JSON.');
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const backupList = tryParseProjectsBackupJson(text);
      if (backupList) {
        await onImportBackup(backupList);
      } else {
        const parsed = parseAnyJsonToProject(text);
        await onImportProject(parsed);
      }
      onClose();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'No se pudo importar el archivo.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="projects-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-md border border-line bg-panel shadow-md overflow-hidden">
        <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h3 id="projects-modal-title" className="text-sm font-semibold text-ink">
              Proyectos guardados
            </h3>
            <p className="text-xs text-ink-muted">
              Tus diagramas se guardan en este navegador. También puedes importar o respaldar archivos JSON.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar proyectos"
            className="inline-flex min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded p-1.5 text-ink-muted hover:bg-elevated hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void onCreateBlank();
                onClose();
              }}
              className="inline-flex min-h-[38px] sm:min-h-0 items-center gap-1.5 rounded bg-accent px-3 py-2 text-xs font-medium text-accent-fg hover:bg-accent-hover"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Crear diagrama en blanco
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[38px] sm:min-h-0 items-center gap-1.5 rounded border border-line bg-elevated px-3 py-2 text-xs font-medium text-ink hover:border-accent"
            >
              <FileUp className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
              Importar archivo JSON
            </button>
            <button
              type="button"
              onClick={handleDownloadBackup}
              title="Descargar todos tus proyectos locales en un archivo JSON"
              className="inline-flex min-h-[38px] sm:min-h-0 items-center gap-1.5 rounded border border-line bg-elevated px-3 py-2 text-xs font-medium text-ink hover:border-accent"
            >
              <Download className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
              Descargar respaldo ({projects.length})
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {importError && (
            <div role="alert" className="rounded border border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
              {importError}
            </div>
          )}

          {projects.length === 0 ? (
            <div className="rounded border border-line bg-canvas p-6 text-center text-xs text-ink-muted">
              No hay proyectos guardados. Crea un diagrama en blanco o importa un archivo JSON.
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto divide-y divide-line rounded border border-line">
              {projects.map((proj) => {
                const isActive = proj.id === activeProjectId;
                return (
                  <div
                    key={proj.id}
                    className={`flex items-center justify-between gap-3 px-3.5 py-3 transition-colors ${
                      isActive
                        ? 'bg-accent-soft'
                        : 'bg-panel hover:bg-elevated/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        void onSelectProject(proj.id);
                        onClose();
                      }}
                      className="flex flex-1 items-center gap-3 text-left min-w-0"
                    >
                      <FolderOpen
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-accent-text' : 'text-ink-muted'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-semibold text-ink">
                            {proj.name.trim() || 'Sin título'}
                          </span>
                          {isActive && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-accent-text" aria-label="Proyecto activo" />
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] tabular-nums text-ink-muted">
                          <span>
                            {proj.nodes.length} {proj.nodes.length === 1 ? 'nodo' : 'nodos'}
                          </span>
                          <span>
                            {proj.edges.length} {proj.edges.length === 1 ? 'flujo' : 'flujos'}
                          </span>
                          <span>
                            {new Date(proj.updatedAt).toLocaleString('es-MX', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}
                          </span>
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title="Duplicar proyecto"
                        aria-label="Duplicar proyecto"
                        onClick={() => {
                          void onDuplicateProject(proj);
                        }}
                        className="inline-flex min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded p-1.5 text-ink-muted hover:bg-elevated hover:text-ink"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      {projects.length > 1 && (
                        <button
                          type="button"
                          title="Eliminar proyecto"
                          aria-label="Eliminar proyecto"
                          onClick={() => {
                            void onDeleteProject(proj.id);
                          }}
                          className="inline-flex min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded p-1.5 text-ink-muted hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
