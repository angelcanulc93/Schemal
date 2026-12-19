import type { Rect } from '@xyflow/react';
import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileJson,
  Film,
  Image,
  Loader2,
  Maximize2,
  Scan,
  X,
} from 'lucide-react';
import type { ArchProject } from '../../types/architecture';
import {
  exportAnimatedGif,
  exportStaticDiagram,
  generateMermaidCode,
  type ExportCaptureMode,
} from '../../utils/exportDiagram';
import { copyText, slugifyFilename, triggerDownload } from '../../utils/download';
import { serializeProjectJson } from '../../utils/persistence';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  project: ArchProject;
  theme: 'dark' | 'light';
  getWrapperElement: () => HTMLElement | null;
  getViewportElement: () => HTMLElement | null;
  getDiagramBounds: () => Rect;
}

export function ExportModal({
  open,
  onClose,
  project,
  theme,
  getWrapperElement,
  getViewportElement,
  getDiagramBounds,
}: ExportModalProps) {
  const [busyFormat, setBusyFormat] = useState<string | null>(null);
  const [gifProgress, setGifProgress] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showMermaid, setShowMermaid] = useState(false);
  const [copiedMermaid, setCopiedMermaid] = useState(false);
  const [exportTheme, setExportTheme] = useState<'theme' | 'dark' | 'light'>('theme');
  const [captureMode, setCaptureMode] = useState<ExportCaptureMode>('full');

  const mermaidCode = useMemo(
    () => (open ? generateMermaidCode(project.nodes, project.edges) : ''),
    [open, project.nodes, project.edges]
  );

  useEffect(() => {
    if (!open) {
      setErrorMsg(null);
      setSuccessMsg(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && busyFormat === null) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busyFormat, onClose, open]);

  if (!open) return null;

  const slug = slugifyFilename(project.name, 'schemal-diagram');

  const captureTheme = exportTheme === 'theme' ? theme : exportTheme;
  const bgColor = captureTheme === 'dark' ? '#0a0a0a' : '#fafafa';

  const validateReady = () => {
    if (project.nodes.length === 0) {
      setErrorMsg('El diagrama está vacío; agrega al menos un componente antes de exportar.');
      return null;
    }
    const wrapperElement = getWrapperElement();
    const viewportElement = getViewportElement();
    if (!wrapperElement || !viewportElement) {
      setErrorMsg('No se encontró el lienzo para exportar.');
      return null;
    }
    return {
      wrapperElement,
      viewportElement,
      bounds: getDiagramBounds(),
    };
  };

  const showSavedFeedback = (label: string) => {
    setSuccessMsg(label);
    setTimeout(() => {
      setSuccessMsg((prev) => (prev === label ? null : prev));
    }, 5000);
  };

  const handleStaticExport = async (format: 'png' | 'jpeg' | 'svg') => {
    const targets = validateReady();
    if (!targets) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyFormat(format);
    try {
      const ext = format === 'jpeg' ? 'jpg' : format;
      const filename = `${slug}.${ext}`;
      await exportStaticDiagram({
        ...targets,
        captureMode,
        format,
        backgroundColor: bgColor,
        theme: captureTheme,
        filename,
      });
      showSavedFeedback(`Descargado: ${filename}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al exportar la imagen.');
    } finally {
      setBusyFormat(null);
    }
  };

  const handleGifExport = async () => {
    const targets = validateReady();
    if (!targets) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyFormat('gif');
    setGifProgress(0);
    try {
      const filename = `${slug}.gif`;
      await exportAnimatedGif({
        ...targets,
        captureMode,
        nodes: project.nodes,
        edges: project.edges,
        backgroundColor: bgColor,
        theme: captureTheme,
        filename,
        onProgress: setGifProgress,
      });
      showSavedFeedback(`Descargado: ${filename}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al generar el GIF animado.');
    } finally {
      setBusyFormat(null);
    }
  };

  const handleJsonExport = () => {
    setErrorMsg(null);
    try {
      const raw = serializeProjectJson(project);
      const filename = `${slug}.schemal.json`;
      const blob = new Blob([raw], { type: 'application/json;charset=utf-8' });
      triggerDownload(blob, filename);
      showSavedFeedback(`Descargado: ${filename}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al exportar el JSON del diagrama.');
    }
  };

  const handleCopyMermaid = async () => {
    setErrorMsg(null);
    if (await copyText(mermaidCode)) {
      setCopiedMermaid(true);
      setTimeout(() => setCopiedMermaid(false), 1800);
    } else {
      setErrorMsg('No se pudo copiar al portapapeles en este navegador.');
    }
  };

  const handleDownloadMermaid = () => {
    setErrorMsg(null);
    try {
      const filename = `${slug}.mmd`;
      const blob = new Blob([mermaidCode], { type: 'text/plain;charset=utf-8' });
      triggerDownload(blob, filename);
      showSavedFeedback(`Descargado: ${filename}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al descargar el archivo Mermaid.');
    }
  };

  const formats = [
    { id: 'png', label: 'PNG', hint: 'Imagen en alta resolución', icon: Image, run: () => handleStaticExport('png') },
    { id: 'jpeg', label: 'JPG', hint: 'Imagen más ligera', icon: Image, run: () => handleStaticExport('jpeg') },
    { id: 'svg', label: 'SVG', hint: 'Se puede ampliar sin perder calidad', icon: Code2, run: () => handleStaticExport('svg') },
    { id: 'gif', label: 'GIF', hint: 'Con los flujos en movimiento', icon: Film, run: handleGifExport },
    { id: 'json', label: 'JSON', hint: 'Para volver a editarlo en Schemal', icon: FileJson, run: handleJsonExport },
    { id: 'mermaid', label: 'Mermaid', hint: 'Código para Markdown o GitHub', icon: Code2, run: () => setShowMermaid((v) => !v) },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && busyFormat === null) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 shadow-sm overflow-hidden">
        <div className="flex shrink-0 items-center justify-between border-b border-neutral-200 dark:border-neutral-800 px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Exportar
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Elige un formato para descargar el diagrama.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1.5 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-neutral-200 dark:divide-neutral-800 overflow-y-auto">
          {/* Options */}
          <div className="px-5 py-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Área de captura
              </span>
              <div className="flex items-center gap-1 rounded border border-neutral-200 dark:border-neutral-800 p-0.5">
                <button
                  type="button"
                  onClick={() => setCaptureMode('full')}
                  className={`inline-flex items-center gap-1 rounded-sm px-2.5 py-1 text-[11px] font-medium ${
                    captureMode === 'full'
                      ? 'bg-blue-600 text-white'
                      : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  <Maximize2 className="h-3 w-3" />
                  Diagrama completo
                </button>
                <button
                  type="button"
                  onClick={() => setCaptureMode('viewport')}
                  className={`inline-flex items-center gap-1 rounded-sm px-2.5 py-1 text-[11px] font-medium ${
                    captureMode === 'viewport'
                      ? 'bg-blue-600 text-white'
                      : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  <Scan className="h-3 w-3" />
                  Vista actual
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Tema
              </span>
              <div className="flex items-center gap-1 rounded border border-neutral-200 dark:border-neutral-800 p-0.5">
                {(
                  [
                    { id: 'theme', label: 'Actual' },
                    { id: 'dark', label: 'Oscuro' },
                    { id: 'light', label: 'Claro' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setExportTheme(opt.id)}
                    className={`rounded-sm px-2.5 py-1 text-[11px] font-medium ${
                      exportTheme === opt.id
                        ? 'bg-blue-600 text-white'
                        : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Export Grid */}
          <div className="p-5 space-y-3.5">
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800 rounded border border-neutral-200 dark:border-neutral-800">
              {formats.map((fmt) => {
                const Icon = fmt.icon;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    disabled={busyFormat !== null}
                    onClick={fmt.run}
                    aria-expanded={fmt.id === 'mermaid' ? showMermaid : undefined}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-xs hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors disabled:opacity-50"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-neutral-500 dark:text-neutral-400" />
                    <span className="w-16 shrink-0 font-medium text-neutral-900 dark:text-neutral-100">
                      {fmt.label}
                    </span>
                    <span className="min-w-0 flex-1 text-neutral-500 dark:text-neutral-400">{fmt.hint}</span>
                    {busyFormat === fmt.id && (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-blue-600" />
                    )}
                  </button>
                );
              })}
            </div>

            {busyFormat === 'gif' && (
              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-neutral-700 dark:text-neutral-200">
                  <span>Generando GIF</span>
                  <span className="tabular-nums">{gifProgress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                  <div
                    className="h-full bg-blue-600 transition-all duration-150"
                    style={{ width: `${gifProgress}%` }}
                  />
                </div>
              </div>
            )}

            {showMermaid && (
              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-950 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-neutral-400">Código Mermaid</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopyMermaid}
                      className="inline-flex items-center gap-1 rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-[11px] text-neutral-200 hover:bg-neutral-800"
                    >
                      {copiedMermaid ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copiar
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadMermaid}
                      className="inline-flex items-center gap-1 rounded bg-blue-600 px-2 py-1 text-[11px] text-white hover:bg-blue-700"
                    >
                      <Download className="h-3 w-3" />
                      .mmd
                    </button>
                  </div>
                </div>
                <pre className="max-h-44 overflow-auto font-mono text-[11px] text-neutral-200 leading-relaxed">
                  {mermaidCode}
                </pre>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
              >
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate text-[11px]">{successMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div className="rounded border border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                {errorMsg}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
