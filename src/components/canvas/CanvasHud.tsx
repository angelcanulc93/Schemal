import {
  Lock,
  LockOpen,
  Maximize2,
  Minimize2,
  PanelLeftOpen,
  PanelRightOpen,
  Pause,
  Play,
  Scan,
} from 'lucide-react';
import { IS_EMBED } from '../../config';

export type InteractionMode = 'move' | 'connect' | 'pan';

interface CanvasHudProps {
  projectName: string;
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
  hasSelection: boolean;
  hasConnectSource: boolean;
  isFullscreen: boolean;
  isPlaying: boolean;
  interactionMode: InteractionMode;
  onOpenLeft: () => void;
  onOpenRight: () => void;
  onTogglePlay: () => void;
  onFitView: () => void;
  onToggleFullscreen: () => void;
  onChangeInteractionMode: (mode: InteractionMode) => void;
}

/** Controles flotantes sobre el lienzo: paneles ocultos, presentación y avisos de modo. */
export function CanvasHud({
  projectName,
  leftSidebarOpen,
  rightSidebarOpen,
  hasSelection,
  hasConnectSource,
  isFullscreen,
  isPlaying,
  interactionMode,
  onOpenLeft,
  onOpenRight,
  onTogglePlay,
  onFitView,
  onToggleFullscreen,
  onChangeInteractionMode,
}: CanvasHudProps) {
  const isCanvasLocked = interactionMode === 'pan';

  return (
    <>
      {/* Floating toggles when sidebars are hidden */}
      {!leftSidebarOpen && !IS_EMBED && (
        <button
          type="button"
          onClick={() => onOpenLeft()}
          className="schemal-hud absolute left-3 top-3 z-20 inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:border-blue-600 transition-colors"
        >
          <PanelLeftOpen className="h-3.5 w-3.5 text-neutral-500" />
          Módulos
        </button>
      )}

      {!rightSidebarOpen && !isFullscreen && hasSelection && (
        <button
          type="button"
          onClick={() => onOpenRight()}
          className="schemal-hud absolute right-3 top-3 z-20 inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:border-blue-600 transition-colors"
        >
          <PanelRightOpen className="h-3.5 w-3.5 text-neutral-500" />
          Inspector
        </button>
      )}

      {/* Fullscreen presentation HUD */}
      {isFullscreen && (
        <div className="schemal-hud absolute right-3 top-3 z-20 flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-1">
          <span className="hidden sm:inline px-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 max-w-[180px] truncate">
            {projectName}
          </span>
          <div className="hidden sm:block h-4 w-px bg-neutral-200 dark:bg-neutral-800" />
          <button
            type="button"
            onClick={onTogglePlay}
            title={isPlaying ? 'Pausar flujos' : 'Reanudar flujos'}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5 text-neutral-600 dark:text-neutral-300" />
            ) : (
              <Play className="h-3.5 w-3.5 text-neutral-400" />
            )}
          </button>
          <button
            type="button"
            onClick={onFitView}
            title="Encuadrar diagrama completo"
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <Scan className="h-3.5 w-3.5 text-neutral-500" />
            <span className="hidden md:inline">Encuadrar</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeInteractionMode(isCanvasLocked ? 'move' : 'pan')}
            title={
              isCanvasLocked
                ? 'Desbloquear edición del diagrama'
                : 'Bloquear los nodos y mover solo la vista'
            }
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors ${
              isCanvasLocked
                ? 'bg-blue-600 text-white'
                : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
            }`}
          >
            {isCanvasLocked ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5 text-neutral-500" />}
            <span className="hidden md:inline">{isCanvasLocked ? 'Bloqueado' : 'Bloquear'}</span>
          </button>
          {!rightSidebarOpen && hasSelection && (
            <button
              type="button"
              onClick={() => onOpenRight()}
              title="Mostrar inspector"
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <PanelRightOpen className="h-3.5 w-3.5 text-neutral-500" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleFullscreen}
            title="Salir de pantalla completa (Esc)"
            className="inline-flex items-center gap-1.5 rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            Salir
          </button>
        </div>
      )}

      {!isFullscreen && !IS_EMBED && (
        <button
          type="button"
          onClick={onToggleFullscreen}
          title="Ver en pantalla completa"
          className="schemal-hud absolute z-10 hidden sm:inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:border-blue-600 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          style={{ right: 16, bottom: 174 }}
        >
          <Maximize2 className="h-3.5 w-3.5" />
          Pantalla completa
        </button>
      )}

      {interactionMode === 'connect' && !isFullscreen && (
        <div className="schemal-hud absolute left-1/2 top-3 z-20 -translate-x-1/2 flex items-center gap-2.5 rounded border border-blue-600 bg-white dark:bg-neutral-950 px-3 py-1.5 text-xs text-neutral-800 dark:text-neutral-100">
          <span>
            {hasConnectSource
              ? 'Ahora haz clic en el nodo de destino'
              : 'Haz clic en el nodo de origen'}
          </span>
          <button
            type="button"
            onClick={() => onChangeInteractionMode('move')}
            className="rounded border border-neutral-200 dark:border-neutral-800 px-2 py-0.5 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            Listo
          </button>
        </div>
      )}

      {interactionMode === 'pan' && !isFullscreen && !IS_EMBED && (
        <div className="schemal-hud absolute left-1/2 top-3 z-20 -translate-x-1/2 flex items-center gap-2.5 rounded border border-blue-600 bg-white dark:bg-neutral-950 px-3 py-1.5 text-xs text-neutral-800 dark:text-neutral-100">
          <Lock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
          <span>Nodos bloqueados: al arrastrar solo se mueve la vista</span>
          <button
            type="button"
            onClick={() => onChangeInteractionMode('move')}
            className="inline-flex items-center gap-1 rounded border border-neutral-200 dark:border-neutral-800 px-2 py-0.5 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:border-blue-600 hover:text-blue-600 dark:hover:text-blue-400"
          >
            <LockOpen className="h-3 w-3" />
            Desbloquear
          </button>
        </div>
      )}
    </>
  );
}
