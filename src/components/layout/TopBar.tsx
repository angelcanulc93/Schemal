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
  saveStatus: 'saved' | 'saving' | 'error';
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
      className="relative z-30 flex shrink-0 items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3 py-2 overflow-x-auto"
    >
      {/* Left: Brand + Project Name + Save State */}
      <div className="flex items-center gap-2 min-w-0 flex-1 max-w-[260px]">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900">
          <Workflow className="h-3.5 w-3.5" />
        </div>
        <span className="hidden xl:inline shrink-0 text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
          Schemal
        </span>

        <span className="hidden xl:inline shrink-0 text-neutral-300 dark:text-neutral-700">/</span>

        <input
          type="text"
          value={projectName}
          onChange={(e) => onRenameProject(e.target.value)}
          aria-label="Nombre del proyecto"
          className="min-w-[80px] w-full truncate rounded border border-transparent bg-transparent px-1.5 py-1 text-xs font-medium text-neutral-800 dark:text-neutral-100 hover:border-neutral-200 dark:hover:border-neutral-800 focus:border-blue-600 focus:bg-white dark:focus:bg-neutral-900 focus:outline-none"
        />

        {saveStatus === 'error' ? (
          <span
            role="alert"
            title="El navegador no pudo guardar los cambios. Exporta el diagrama en JSON para no perderlo."
            className="shrink-0 text-[11px] font-medium text-rose-600 dark:text-rose-400"
          >
            Sin guardar
          </span>
        ) : (
          <span className="hidden 2xl:inline shrink-0 text-[11px] font-mono text-neutral-400 dark:text-neutral-500">
            {saveStatus === 'saving' ? 'Guardando...' : 'Guardado'}
          </span>
        )}
      </div>

      {/* Center: Canvas controls */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onOpenProjects}
          className="inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
        >
          <FolderOpen className="h-3.5 w-3.5 text-neutral-500 dark:text-neutral-400" />
          <span className="hidden lg:inline">Proyectos</span>
        </button>

        {/* Templates menu */}
        <div className="relative">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={templatesOpen}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const menuWidth = 320;
              setTemplatesAnchor({
                top: rect.bottom + 6,
                left: Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8)),
              });
              setTemplatesOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <LayoutTemplate className="h-3.5 w-3.5 text-neutral-500 dark:text-neutral-400" />
            <span className="hidden lg:inline">Plantillas</span>
            <ChevronDown className="h-3 w-3 text-neutral-400" />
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
                className="fixed z-50 w-80 overflow-y-auto rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-1 shadow-sm">
                <div className="px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider text-neutral-400 border-b border-neutral-200 dark:border-neutral-800">
                  Cargar arquitectura base
                </div>
                <div className="divide-y divide-neutral-100 dark:divide-neutral-900">
                  {ARCHITECTURE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        onSelectTemplate(tpl);
                        setTemplatesOpen(false);
                      }}
                      className="flex w-full flex-col gap-0.5 px-2.5 py-2 text-left hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
                          {tpl.name}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-neutral-500 dark:text-neutral-400">
                          {tpl.level}
                        </span>
                      </div>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400 line-clamp-2">
                        {tpl.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="mx-0.5 h-4 w-px bg-neutral-200 dark:bg-neutral-800" />

        {/* Move vs Connect vs Lock/Pan mode */}
        <div className="flex items-center rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 p-0.5">
          <button
            type="button"
            onClick={() => onChangeInteractionMode('move')}
            title="Modo Mover y Seleccionar"
            className={`inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium transition-colors ${
              interactionMode === 'move'
                ? 'bg-blue-600 text-white'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
            }`}
          >
            <MousePointer2 className="h-3 w-3" />
            <span className="hidden md:inline">Mover</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeInteractionMode('connect')}
            title="Modo Conectar (clic en nodo origen y luego en nodo destino)"
            className={`inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium transition-colors ${
              interactionMode === 'connect'
                ? 'bg-blue-600 text-white'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
            }`}
          >
            <Spline className="h-3 w-3" />
            <span className="hidden md:inline">Conectar</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeInteractionMode(interactionMode === 'pan' ? 'move' : 'pan')}
            title="Bloquear pantalla para desplazarse libremente sin mover elementos (tecla L)"
            className={`inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium transition-colors ${
              interactionMode === 'pan'
                ? 'bg-blue-600 text-white'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
            }`}
          >
            <Lock className="h-3 w-3" />
            <span className="hidden lg:inline">Bloquear</span>
          </button>
        </div>

        <div className="mx-0.5 h-4 w-px bg-neutral-200 dark:bg-neutral-800" />

        {/* Undo / Redo */}
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Deshacer (Ctrl+Z)"
          className="rounded p-1.5 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 disabled:pointer-events-none"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Rehacer (Ctrl+Y)"
          className="rounded p-1.5 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 disabled:pointer-events-none"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>

        <div className="mx-0.5 h-4 w-px bg-neutral-200 dark:bg-neutral-800" />

        {/* Auto Layout */}
        <button
          type="button"
          onClick={() => onAutoLayout('LR')}
          title="Auto-ordenar Horizontal (Izquierda a Derecha)"
          className="inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Ordenar LR</span>
        </button>
        <button
          type="button"
          onClick={() => onAutoLayout('TB')}
          title="Auto-ordenar Vertical (Arriba a Abajo)"
          className="inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          <ArrowDownUp className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Ordenar TB</span>
        </button>

        <div className="mx-0.5 h-4 w-px bg-neutral-200 dark:bg-neutral-800" />

        {/* Simulation Playback */}
        <div className="flex items-center rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 p-0.5">
          <button
            type="button"
            onClick={onTogglePlay}
            title={isPlaying ? 'Pausar flujos animados' : 'Reanudar flujos animados'}
            className="inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition-colors"
          >
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            <span className="hidden xl:inline">{isPlaying ? 'Simulando' : 'Pausado'}</span>
          </button>
          {[0.5, 1, 2].map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => onChangeSpeed(spd)}
              className={`rounded-sm px-1.5 py-1 font-mono text-[10px] transition-colors ${
                speedMultiplier === spd
                  ? 'bg-blue-600 text-white'
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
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
            className="inline-flex items-center gap-1 rounded border border-blue-600 px-2 py-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-600/10"
          >
            <Crosshair className="h-3 w-3" />
            Quitar Trazo
          </button>
        )}
      </div>

      {/* Right: Theme + Share + Export */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
          className="rounded border border-neutral-200 dark:border-neutral-800 p-1.5 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
        >
          {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={onOpenShare}
          title="Analizar archivos de proyecto, JSON o compartir enlace"
          className="inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
        >
          <Share2 className="h-3.5 w-3.5 text-neutral-500 dark:text-neutral-400" />
          <span className="hidden xl:inline">JSON / Compartir</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          className="inline-flex items-center gap-1.5 rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors"
        >
          <Download className="h-3.5 w-3.5" />
          Exportar
        </button>
      </div>
    </header>
  );
}
