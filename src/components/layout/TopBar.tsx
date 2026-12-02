import { useEffect, useState } from 'react';
import {
  ArrowDownUp,
  ArrowLeftRight,
  ChevronDown,
  Crosshair,
  Download,
  FolderOpen,
  LayoutTemplate,
  Lock,
  Moon,
  MousePointer2,
  Pause,
  Play,
  Redo2,
  Share2,
  Spline,
  Sun,
  Undo2,
  Workflow,
} from 'lucide-react';
import { ARCHITECTURE_TEMPLATES, type ArchitectureTemplate } from '../../data/templates';
import type { LayoutDirection } from '../../utils/layout';

interface TopBarProps {
  projectName: string;
  onRenameProject: (name: string) => void;
  saveStatus: 'saved' | 'saving';
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  speedMultiplier: number;
  onChangeSpeed: (speed: number) => void;
  focusNodeId: string | null;
  onClearFocus: () => void;
  onAutoLayout: (dir: LayoutDirection) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenProjects: () => void;
  onSelectTemplate: (template: ArchitectureTemplate) => void;
  onOpenShare: () => void;
  onOpenExport: () => void;
  interactionMode: 'move' | 'connect' | 'pan';
  onChangeInteractionMode: (mode: 'move' | 'connect' | 'pan') => void;
}

export function TopBar({
  projectName,
  onRenameProject,
  saveStatus,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  isPlaying,
  onTogglePlay,
  speedMultiplier,
  onChangeSpeed,
  focusNodeId,
  onClearFocus,
  onAutoLayout,
  theme,
  onToggleTheme,
  onOpenProjects,
  onSelectTemplate,
  onOpenShare,
  onOpenExport,
  interactionMode,
  onChangeInteractionMode,
}: TopBarProps) {
  const [templatesOpen, setTemplatesOpen] = useState(false);
  // El header usa overflow-x-auto, que también recorta en vertical: un menú `absolute`
  // quedaría oculto dentro de él. Se posiciona `fixed` a partir del botón.
  const [templatesAnchor, setTemplatesAnchor] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!templatesOpen) return;
    const close = () => setTemplatesOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
    };
  }, [templatesOpen]);

  return (
    <header
      onScroll={() => {
        if (templatesOpen) setTemplatesOpen(false);
      }}
      className="relative z-30 flex min-h-[52px] shrink-0 items-center justify-between gap-2 border-b border-line bg-panel px-3 py-2 overflow-x-auto"
    >
      {/* Left: Brand + Project Name + Save State */}
      <div className="flex shrink-0 items-center gap-2 xl:min-w-0 xl:flex-1 xl:max-w-[260px]">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-accent/40 bg-accent text-accent-fg">
          <Workflow className="h-3.5 w-3.5" aria-hidden="true" />
        </div>
        <span className="hidden xl:inline shrink-0 text-sm font-semibold tracking-tight text-ink">
          Schemal
        </span>

        <span className="hidden xl:inline shrink-0 text-line">/</span>

        <input
          type="text"
          value={projectName}
          onChange={(e) => onRenameProject(e.target.value)}
          aria-label="Nombre del proyecto"
          className="min-w-[84px] w-full truncate rounded border border-transparent bg-transparent px-1.5 py-1 text-xs font-medium text-ink hover:border-line focus:border-accent focus:bg-elevated focus:outline-none"
        />

        <span className="hidden 2xl:inline shrink-0 text-[11px] text-ink-muted">
          {saveStatus === 'saving' ? 'Guardando...' : 'Guardado'}
        </span>
      </div>

      {/* Center: Canvas controls */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onOpenProjects}
          title="Abrir proyectos guardados"
          aria-label="Proyectos guardados"
          className="inline-flex min-h-[36px] sm:min-h-0 items-center gap-1.5 rounded border border-line bg-elevated px-2.5 py-1.5 text-xs font-medium text-ink hover:border-accent transition-colors"
        >
          <FolderOpen className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
          <span className="hidden lg:inline">Proyectos</span>
        </button>

        {/* Templates menu */}
        <div className="relative">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={templatesOpen}
            aria-label="Plantillas de arquitectura"
            title="Cargar una plantilla de arquitectura"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const menuWidth = 320;
              setTemplatesAnchor({
                top: rect.bottom + 6,
                left: Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8)),
              });
              setTemplatesOpen((v) => !v);
            }}
            className="inline-flex min-h-[36px] sm:min-h-0 items-center gap-1.5 rounded border border-line bg-elevated px-2.5 py-1.5 text-xs font-medium text-ink hover:border-accent transition-colors"
          >
            <LayoutTemplate className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            <span className="hidden lg:inline">Plantillas</span>
            <ChevronDown className="h-3 w-3 text-ink-muted" aria-hidden="true" />
          </button>

          {templatesOpen && templatesAnchor && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setTemplatesOpen(false)}
              />
              <div
                role="menu"
                style={{ top: templatesAnchor.top, left: templatesAnchor.left, maxHeight: `calc(100vh - ${templatesAnchor.top + 16}px)` }}
                className="fixed z-50 w-80 max-w-[calc(100vw-16px)] overflow-y-auto rounded-md border border-line bg-panel p-1 shadow-md"
              >
                <div className="px-2.5 py-1.5 text-xs font-medium text-ink-muted border-b border-line">
                  Cargar arquitectura base
                </div>
                <div className="divide-y divide-line">
                  {ARCHITECTURE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSelectTemplate(tpl);
                        setTemplatesOpen(false);
                      }}
                      className="flex w-full flex-col gap-0.5 px-2.5 py-2 text-left hover:bg-elevated transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-ink">
                          {tpl.name}
                        </span>
                        <span className="shrink-0 text-[11px] text-ink-muted">
                          {tpl.level}
                        </span>
                      </div>
                      <span className="text-[11px] text-ink-muted line-clamp-2">
                        {tpl.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="mx-0.5 h-4 w-px bg-line" />

        {/* Move vs Connect vs Lock/Pan mode */}
        <div className="flex items-center rounded border border-line bg-canvas p-0.5">
          <button
            type="button"
            onClick={() => onChangeInteractionMode('move')}
            title="Mover y seleccionar"
            aria-label="Mover y seleccionar"
            aria-pressed={interactionMode === 'move'}
            className={`inline-flex min-h-[32px] sm:min-h-0 items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium transition-colors ${
              interactionMode === 'move'
                ? 'bg-accent text-accent-fg'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <MousePointer2 className="h-3.5 w-3.5 sm:h-3 sm:w-3" aria-hidden="true" />
            <span className="hidden md:inline">Mover</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeInteractionMode('connect')}
            title="Conectar nodos (clic en origen y luego en destino)"
            aria-label="Conectar nodos"
            aria-pressed={interactionMode === 'connect'}
            className={`inline-flex min-h-[32px] sm:min-h-0 items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium transition-colors ${
              interactionMode === 'connect'
                ? 'bg-accent text-accent-fg'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Spline className="h-3.5 w-3.5 sm:h-3 sm:w-3" aria-hidden="true" />
            <span className="hidden md:inline">Conectar</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeInteractionMode(interactionMode === 'pan' ? 'move' : 'pan')}
            title="Bloquear nodos para mover solo la vista (tecla L)"
            aria-label="Bloquear lienzo"
            aria-pressed={interactionMode === 'pan'}
            className={`inline-flex min-h-[32px] sm:min-h-0 items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium transition-colors ${
              interactionMode === 'pan'
                ? 'bg-accent text-accent-fg'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Lock className="h-3.5 w-3.5 sm:h-3 sm:w-3" aria-hidden="true" />
            <span className="hidden lg:inline">Bloquear</span>
          </button>
        </div>

        <div className="mx-0.5 h-4 w-px bg-line" />

        {/* Undo / Redo */}
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Deshacer (Ctrl+Z)"
          aria-label="Deshacer"
          className="inline-flex min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded p-1.5 text-ink-muted hover:bg-elevated hover:text-ink disabled:opacity-35 disabled:pointer-events-none"
        >
          <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Rehacer (Ctrl+Y)"
          aria-label="Rehacer"
          className="inline-flex min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded p-1.5 text-ink-muted hover:bg-elevated hover:text-ink disabled:opacity-35 disabled:pointer-events-none"
        >
          <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div className="mx-0.5 h-4 w-px bg-line" />

        {/* Auto Layout */}
        <button
          type="button"
          onClick={() => onAutoLayout('LR')}
          title="Ordenar de izquierda a derecha"
          aria-label="Ordenar de izquierda a derecha"
          className="inline-flex min-h-[36px] sm:min-h-0 items-center gap-1 rounded px-2 py-1.5 text-xs font-medium text-ink-muted hover:bg-elevated hover:text-ink"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden xl:inline">Horizontal</span>
        </button>
        <button
          type="button"
          onClick={() => onAutoLayout('TB')}
          title="Ordenar de arriba a abajo"
          aria-label="Ordenar de arriba a abajo"
          className="inline-flex min-h-[36px] sm:min-h-0 items-center gap-1 rounded px-2 py-1.5 text-xs font-medium text-ink-muted hover:bg-elevated hover:text-ink"
        >
          <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden xl:inline">Vertical</span>
        </button>

        <div className="mx-0.5 h-4 w-px bg-line" />

        {/* Simulation Playback */}
        <div className="flex items-center rounded border border-line bg-canvas p-0.5">
          <button
            type="button"
            onClick={onTogglePlay}
            title={isPlaying ? 'Pausar flujos animados' : 'Reanudar flujos animados'}
            aria-label={isPlaying ? 'Pausar flujos animados' : 'Reanudar flujos animados'}
            className="inline-flex min-h-[32px] sm:min-h-0 items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium text-ink hover:bg-elevated transition-colors"
          >
            {isPlaying ? <Pause className="h-3 w-3" aria-hidden="true" /> : <Play className="h-3 w-3" aria-hidden="true" />}
            <span className="hidden xl:inline">{isPlaying ? 'Simulando' : 'Pausado'}</span>
          </button>
          {[0.5, 1, 2].map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => onChangeSpeed(spd)}
              aria-label={`Velocidad ${spd}x`}
              aria-pressed={speedMultiplier === spd}
              className={`rounded-sm px-1.5 py-1 font-mono text-[10px] tabular-nums transition-colors ${
                speedMultiplier === spd
                  ? 'bg-accent text-accent-fg'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {spd}x
            </button>
          ))}
        </div>

        {focusNodeId && (
          <button
            type="button"
            onClick={onClearFocus}
            className="inline-flex items-center gap-1 rounded border border-accent px-2 py-1 text-[11px] font-medium text-accent-text hover:bg-accent-soft"
          >
            <Crosshair className="h-3 w-3" aria-hidden="true" />
            Quitar foco
          </button>
        )}
      </div>

      {/* Right: Theme + Share + Export */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
          aria-label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
          className="inline-flex min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded border border-line bg-elevated p-1.5 text-ink-muted hover:border-accent hover:text-ink transition-colors"
        >
          {theme === 'dark' ? <Sun className="h-3.5 w-3.5" aria-hidden="true" /> : <Moon className="h-3.5 w-3.5" aria-hidden="true" />}
        </button>

        <button
          type="button"
          onClick={onOpenShare}
          title="Analizar archivos de código, pegar JSON o compartir enlace"
          aria-label="Importar y compartir"
          className="inline-flex min-h-[36px] sm:min-h-0 items-center gap-1.5 rounded border border-line bg-elevated px-2.5 py-1.5 text-xs font-medium text-ink hover:border-accent transition-colors"
        >
          <Share2 className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
          <span className="hidden xl:inline">Importar y compartir</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          className="inline-flex min-h-[36px] sm:min-h-0 items-center gap-1.5 rounded bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg hover:bg-accent-hover transition-colors"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Exportar</span>
        </button>
      </div>
    </header>
  );
}
