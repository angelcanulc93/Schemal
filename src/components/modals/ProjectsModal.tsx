import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Check, Copy, Download, FileUp, FolderOpen, Plus, Trash2, X } from 'lucide-react';
import type { ArchProject } from '../../types/architecture';
import { parseAnyJsonToProject } from '../../utils/blueprint';
import { triggerDownload } from '../../utils/download';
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
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setImportError(null);
      setConfirmDeleteId(null);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 shadow-sm overflow-hidden">
        <div className="flex shrink-0 items-center justify-between border-b border-neutral-200 dark:border-neutral-800 px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Proyectos
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Se guardan solo en este navegador. Descarga un respaldo si vas a cambiar de equipo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar proyectos"
            className="rounded p-1.5 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="h-4 w-4" />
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
              className="inline-flex items-center gap-1.5 rounded bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Diagrama en blanco
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <FileUp className="h-3.5 w-3.5 text-neutral-500" />
              Importar JSON
            </button>
            <button
              type="button"
              onClick={handleDownloadBackup}
              title="Descargar todos tus proyectos locales en un archivo JSON"
              className="inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <Download className="h-3.5 w-3.5 text-neutral-500" />
              Respaldar todos ({projects.length})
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
            <div className="rounded border border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
              {importError}
            </div>
          )}

          <div className="max-h-80 overflow-y-auto divide-y divide-neutral-200 dark:divide-neutral-800 rounded border border-neutral-200 dark:border-neutral-800">
            {projects.map((proj) => {
              const isActive = proj.id === activeProjectId;
              return (
                <div
                  key={proj.id}
                  className={`flex items-center justify-between gap-3 px-3.5 py-3 transition-colors ${
                    isActive
                      ? 'bg-blue-600/5'
                      : 'bg-white dark:bg-neutral-950 hover:bg-neutral-50 dark:hover:bg-neutral-900/60'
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
                        isActive ? 'text-blue-600 dark:text-blue-400' : 'text-neutral-400'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                          {proj.name.trim() || 'Sin título'}
                        </span>
                        {isActive && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                        {proj.nodes.length} nodos y {proj.edges.length} conexiones, guardado el{' '}
                        {new Date(proj.updatedAt).toLocaleString('es-MX', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </div>
                    </div>
                  </button>

                  {confirmDeleteId === proj.id ? (
                    <div role="alertdialog" aria-label="Confirmar eliminación" className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] text-neutral-600 dark:text-neutral-300">
                        ¿Eliminar? No se puede deshacer
                      </span>
                      <button
                        type="button"
                        autoFocus
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded border border-neutral-200 dark:border-neutral-800 px-2 py-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          void onDeleteProject(proj.id);
                        }}
                        className="rounded bg-rose-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-rose-700"
                      >
                        Eliminar
                      </button>
                    </div>
                  ) : (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Duplicar proyecto"
                      aria-label="Duplicar proyecto"
                      onClick={() => {
                        void onDuplicateProject(proj);
                      }}
                      className="rounded p-1.5 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-700 dark:hover:text-neutral-200"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {projects.length > 1 && (
                      <button
                        type="button"
                        title="Eliminar proyecto"
                        aria-label="Eliminar proyecto"
                        onClick={() => {
                          setConfirmDeleteId(proj.id);
                        }}
                        className="rounded p-1.5 text-neutral-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
