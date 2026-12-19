import { useReactFlow } from '@xyflow/react';
import { useCallback, useEffect, useRef, useState } from 'react';

interface UseFullscreenOptions {
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
  setLeftSidebarOpen: (open: boolean) => void;
  setRightSidebarOpen: (open: boolean) => void;
  anyModalOpen: boolean;
  onEnter: () => void;
}

/** Modo presentación: oculta los paneles, usa la pantalla completa nativa y lo restaura al salir. */
export function useFullscreen({
  leftSidebarOpen,
  rightSidebarOpen,
  setLeftSidebarOpen,
  setRightSidebarOpen,
  anyModalOpen,
  onEnter,
}: UseFullscreenOptions) {
  const reactFlow = useReactFlow();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const preFullscreenPanelsRef = useRef({ left: true, right: true });

  const enterFullscreen = useCallback(async () => {
    preFullscreenPanelsRef.current = {
      left: leftSidebarOpen,
      right: rightSidebarOpen,
    };
    setLeftSidebarOpen(false);
    setRightSidebarOpen(false);
    onEnter();
    setIsFullscreen(true);
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch (err) {
      console.warn('No se pudo activar pantalla completa nativa; usando modo zen.', err);
    }
    requestAnimationFrame(() => {
      reactFlow.fitView({ padding: 0.1, duration: 280 });
    });
  }, [leftSidebarOpen, onEnter, reactFlow, rightSidebarOpen, setLeftSidebarOpen, setRightSidebarOpen]);

  const exitFullscreen = useCallback(async () => {
    setIsFullscreen(false);
    setLeftSidebarOpen(preFullscreenPanelsRef.current.left);
    setRightSidebarOpen(preFullscreenPanelsRef.current.right);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.warn('No se pudo salir de pantalla completa nativa.', err);
    }
    requestAnimationFrame(() => {
      reactFlow.fitView({ padding: 0.14, duration: 280 });
    });
  }, [reactFlow, setLeftSidebarOpen, setRightSidebarOpen]);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      void exitFullscreen();
    } else {
      void enterFullscreen();
    }
  }, [enterFullscreen, exitFullscreen, isFullscreen]);

  // Keep React state in sync when user exits native fullscreen via Esc
  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && isFullscreen) {
        setIsFullscreen(false);
        setLeftSidebarOpen(preFullscreenPanelsRef.current.left);
        setRightSidebarOpen(preFullscreenPanelsRef.current.right);
        requestAnimationFrame(() => {
          reactFlow.fitView({ padding: 0.14, duration: 240 });
        });
      }
    };
    const onEscZen = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen && !document.fullscreenElement && !anyModalOpen) {
        void exitFullscreen();
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('keydown', onEscZen);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('keydown', onEscZen);
    };
  }, [
    anyModalOpen,
    exitFullscreen,
    isFullscreen,
    reactFlow,
    setLeftSidebarOpen,
    setRightSidebarOpen,
  ]);

  return { isFullscreen, toggleFullscreen };
}
