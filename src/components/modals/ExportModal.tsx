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
  triggerDownload,
  type ExportCaptureMode,
} from '../../utils/exportDiagram';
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
  const [fitBackground, setFitBackground] = useState<'theme' | 'dark' | 'light'>('theme');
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

  const slug =
    project.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '') || 'schemal-diagram';

  const bgColor =
    fitBackground === 'dark'
      ? '#0a0a0a'
      : fitBackground === 'light'
      ? '#fafafa'
      : theme === 'dark'
      ? '#0a0a0a'
      : '#fafafa';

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
    try {
      await navigator.clipboard.writeText(mermaidCode);
      setCopiedMermaid(true);
      setTimeout(() => setCopiedMermaid(false), 1800);
    } catch (err) {
      console.warn('Fallo en navigator.clipboard; usando respaldo:', err);
      const area = document.createElement('textarea');
      area.value = mermaidCode;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(area);
      if (copied) {
        setCopiedMermaid(true);
        setTimeout(() => setCopiedMermaid(false), 1800);
      } else {
        setErrorMsg('No se pudo copiar al portapapeles en este navegador.');
      }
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
              Exportar Diagrama
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Imágenes estáticas, GIF animado con flujos, JSON editable o Mermaid.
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
                Fondo de exportación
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
                    onClick={() => setFitBackground(opt.id)}
                    className={`rounded-sm px-2.5 py-1 text-[11px] font-medium ${
                      fitBackground === opt.id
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
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                disabled={busyFormat !== null}
                onClick={() => handleStaticExport('png')}
                className="flex flex-col items-start gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 p-3.5 text-left hover:border-blue-600 transition-colors disabled:opacity-50"
              >
                <div className="flex w-full items-center justify-between">
                  <Image className="h-4 w-4 text-neutral-600 dark:text-neutral-300" />
                  {busyFormat === 'png' && <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />}
                </div>
                <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">PNG Alta Res</div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Sin recortes</div>
              </button>

              <button
                type="button"
                disabled={busyFormat !== null}
                onClick={() => handleStaticExport('jpeg')}
                className="flex flex-col items-start gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 p-3.5 text-left hover:border-blue-600 transition-colors disabled:opacity-50"
              >
                <div className="flex w-full items-center justify-between">
                  <Image className="h-4 w-4 text-neutral-600 dark:text-neutral-300" />
                  {busyFormat === 'jpeg' && <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />}
                </div>
                <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">JPG</div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Compacto para docs</div>
              </button>

              <button
                type="button"
                disabled={busyFormat !== null}
                onClick={() => handleStaticExport('svg')}
                className="flex flex-col items-start gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 p-3.5 text-left hover:border-blue-600 transition-colors disabled:opacity-50"
              >
                <div className="flex w-full items-center justify-between">
                  <Code2 className="h-4 w-4 text-neutral-600 dark:text-neutral-300" />
                  {busyFormat === 'svg' && <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />}
                </div>
                <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">SVG Vectorial</div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Escalable sin pérdida</div>
              </button>

              <button
                type="button"
                disabled={busyFormat !== null}
                onClick={handleGifExport}
                className="flex flex-col items-start gap-1.5 rounded border border-blue-600 bg-blue-600/5 p-3.5 text-left hover:bg-blue-600/10 transition-colors disabled:opacity-60"
              >
                <div className="flex w-full items-center justify-between">
                  <Film className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  {busyFormat === 'gif' && <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />}
                </div>
                <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">GIF Animado</div>
                <div className="text-[11px] text-blue-600 dark:text-blue-400">
                  Con flujos y partículas
                </div>
              </button>

              <button
                type="button"
                disabled={busyFormat !== null}
                onClick={handleJsonExport}
                className="flex flex-col items-start gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 p-3.5 text-left hover:border-blue-600 transition-colors"
              >
                <FileJson className="h-4 w-4 text-neutral-600 dark:text-neutral-300" />
                <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">Archivo JSON</div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Respaldo editable</div>
              </button>

              <button
                type="button"
                onClick={() => setShowMermaid((v) => !v)}
                className={`flex flex-col items-start gap-1.5 rounded border p-3.5 text-left transition-colors ${
                  showMermaid
                    ? 'border-blue-600 bg-blue-600/5'
                    : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 hover:border-blue-600'
                }`}
              >
                <Code2 className="h-4 w-4 text-neutral-600 dark:text-neutral-300" />
                <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">Mermaid</div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Markdown / GitHub</div>
              </button>
            </div>

            {busyFormat === 'gif' && (
              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-neutral-700 dark:text-neutral-200">
                  <span>Renderizando cuadros de animación GIF...</span>
                  <span className="font-mono">{gifProgress}%</span>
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
                  <span className="text-[11px] font-mono text-neutral-400">flowchart LR</span>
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
                <span className="truncate font-mono text-[11px]">{successMsg}</span>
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
