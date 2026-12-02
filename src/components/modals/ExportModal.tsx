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
      ? '#111317'
      : fitBackground === 'light'
      ? '#f2f4f7'
      : theme === 'dark'
      ? '#111317'
      : '#f2f4f7';

  const validateReady = () => {
    if (project.nodes.length === 0) {
      setErrorMsg('El lienzo está vacío. Agrega al menos un componente antes de exportar.');
      return null;
    }
    const wrapperElement = getWrapperElement();
    const viewportElement = getViewportElement();
    if (!wrapperElement || !viewportElement) {
      setErrorMsg('No se encontró el lienzo activo. Recarga la página e intenta de nuevo.');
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
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && busyFormat === null) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-md border border-line bg-panel shadow-md overflow-hidden">
        <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h3 id="export-modal-title" className="text-sm font-semibold text-ink">
              Exportar diagrama
            </h3>
            <p className="text-xs text-ink-muted">
              Descarga imágenes, un GIF con flujos en movimiento, respaldo JSON o código Mermaid.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar exportación"
            className="inline-flex min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded p-1.5 text-ink-muted hover:bg-elevated hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="divide-y divide-line overflow-y-auto">
          {/* Options */}
          <div className="px-5 py-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink">
                Área de captura
              </span>
              <div className="flex items-center gap-1 rounded border border-line bg-canvas p-0.5">
                <button
                  type="button"
                  onClick={() => setCaptureMode('full')}
                  className={`inline-flex items-center gap-1 rounded-sm px-2.5 py-1 text-[11px] font-medium ${
                    captureMode === 'full'
                      ? 'bg-accent text-accent-fg'
                      : 'text-ink-muted hover:bg-elevated hover:text-ink'
                  }`}
                >
                  <Maximize2 className="h-3 w-3" aria-hidden="true" />
                  Diagrama completo
                </button>
                <button
                  type="button"
                  onClick={() => setCaptureMode('viewport')}
                  className={`inline-flex items-center gap-1 rounded-sm px-2.5 py-1 text-[11px] font-medium ${
                    captureMode === 'viewport'
                      ? 'bg-accent text-accent-fg'
                      : 'text-ink-muted hover:bg-elevated hover:text-ink'
                  }`}
                >
                  <Scan className="h-3 w-3" aria-hidden="true" />
                  Vista actual
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink">
                Fondo de exportación
              </span>
              <div className="flex items-center gap-1 rounded border border-line bg-canvas p-0.5">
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
                        ? 'bg-accent text-accent-fg'
                        : 'text-ink-muted hover:bg-elevated hover:text-ink'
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
                className="flex flex-col items-start gap-1.5 rounded border border-line bg-elevated p-3.5 text-left hover:border-accent transition-colors disabled:opacity-50"
              >
                <div className="flex w-full items-center justify-between">
                  <Image className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  {busyFormat === 'png' && <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-text" />}
                </div>
                <div className="text-xs font-semibold text-ink">PNG</div>
                <div className="text-[11px] text-ink-muted">Alta resolución</div>
              </button>

              <button
                type="button"
                disabled={busyFormat !== null}
                onClick={() => handleStaticExport('jpeg')}
                className="flex flex-col items-start gap-1.5 rounded border border-line bg-elevated p-3.5 text-left hover:border-accent transition-colors disabled:opacity-50"
              >
                <div className="flex w-full items-center justify-between">
                  <Image className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  {busyFormat === 'jpeg' && <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-text" />}
                </div>
                <div className="text-xs font-semibold text-ink">JPG</div>
                <div className="text-[11px] text-ink-muted">Ligero para documentos</div>
              </button>

              <button
                type="button"
                disabled={busyFormat !== null}
                onClick={() => handleStaticExport('svg')}
                className="flex flex-col items-start gap-1.5 rounded border border-line bg-elevated p-3.5 text-left hover:border-accent transition-colors disabled:opacity-50"
              >
                <div className="flex w-full items-center justify-between">
                  <Code2 className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  {busyFormat === 'svg' && <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-text" />}
                </div>
                <div className="text-xs font-semibold text-ink">SVG</div>
                <div className="text-[11px] text-ink-muted">Vector escalable</div>
              </button>

              <button
                type="button"
                disabled={busyFormat !== null}
                onClick={handleGifExport}
                className="flex flex-col items-start gap-1.5 rounded border border-accent bg-accent-soft p-3.5 text-left hover:bg-accent/20 transition-colors disabled:opacity-60"
              >
                <div className="flex w-full items-center justify-between">
                  <Film className="h-4 w-4 text-accent-text" aria-hidden="true" />
                  {busyFormat === 'gif' && <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-text" />}
                </div>
                <div className="text-xs font-semibold text-ink">GIF animado</div>
                <div className="text-[11px] text-accent-text">
                  Con flujos en movimiento
                </div>
              </button>

              <button
                type="button"
                disabled={busyFormat !== null}
                onClick={handleJsonExport}
                className="flex flex-col items-start gap-1.5 rounded border border-line bg-elevated p-3.5 text-left hover:border-accent transition-colors"
              >
                <FileJson className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                <div className="text-xs font-semibold text-ink">JSON de Schemal</div>
                <div className="text-[11px] text-ink-muted">Respaldo editable</div>
              </button>

              <button
                type="button"
                onClick={() => setShowMermaid((v) => !v)}
                className={`flex flex-col items-start gap-1.5 rounded border p-3.5 text-left transition-colors ${
                  showMermaid
                    ? 'border-accent bg-accent-soft'
                    : 'border-line bg-elevated hover:border-accent'
                }`}
              >
                <Code2 className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                <div className="text-xs font-semibold text-ink">Mermaid</div>
                <div className="text-[11px] text-ink-muted">Markdown y GitHub</div>
              </button>
            </div>

            {busyFormat === 'gif' && (
              <div className="rounded border border-line bg-canvas p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-ink">
                  <span>Generando cuadros del GIF...</span>
                  <span className="font-mono tabular-nums">{gifProgress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
                  <div
                    className="h-full bg-accent transition-all duration-150"
                    style={{ width: `${gifProgress}%` }}
                  />
                </div>
              </div>
            )}

            {showMermaid && (
              <div className="rounded border border-line bg-[#0d1015] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono text-slate-400">flowchart LR</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopyMermaid}
                      className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-800"
                    >
                      {copiedMermaid ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          Copiar
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadMermaid}
                      className="inline-flex items-center gap-1 rounded bg-accent px-2 py-1 text-[11px] text-accent-fg hover:bg-accent-hover"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      Descargar .mmd
                    </button>
                  </div>
                </div>
                <pre className="max-h-44 overflow-auto font-mono text-[11px] text-slate-200 leading-relaxed">
                  {mermaidCode}
                </pre>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
              >
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate font-mono text-[11px]">{successMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div role="alert" className="rounded border border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                {errorMsg}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
