import { Component, Suspense, useState, type ReactNode } from 'react';

/**
 * Si se publicó una versión nueva con la pestaña abierta, los archivos del modal ya no existen.
 * Sin este límite, ese fallo de carga dejaría toda la aplicación en blanco.
 */
class ModalErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div
        role="alert"
        className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2.5 rounded border border-rose-500 bg-white dark:bg-neutral-950 px-3 py-2 text-xs text-neutral-800 dark:text-neutral-100"
      >
        <span>No se pudo abrir esta ventana. Puede haber una versión nueva de Schemal.</span>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded bg-blue-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-blue-700"
        >
          Recargar
        </button>
      </div>
    );
  }
}

/** Descarga el modal la primera vez que se abre y luego lo mantiene montado para no perder su estado. */
export function LazyModal({ open, children }: { open: boolean; children: ReactNode }) {
  const [wasOpened, setWasOpened] = useState(open);
  if (open && !wasOpened) setWasOpened(true);
  if (!open && !wasOpened) return null;
  return (
    <ModalErrorBoundary>
      <Suspense fallback={null}>{children}</Suspense>
    </ModalErrorBoundary>
  );
}
