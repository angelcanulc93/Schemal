import { useMemo, useState, type DragEvent } from 'react';
import { ChevronDown, ChevronRight, PanelLeftClose, Plus, Search } from 'lucide-react';
import { CATALOG_ITEMS, MODULE_CATEGORIES } from '../../data/catalog';
import type { CatalogItem, ModuleCategory } from '../../types/architecture';
import { TechIcon } from '../icons/TechIcon';

interface ModulePaletteProps {
  onQuickAdd: (item: CatalogItem) => void;
  onOpenCustomModal: () => void;
  onCollapse: () => void;
}

export function ModulePalette({ onQuickAdd, onOpenCustomModal, onCollapse }: ModulePaletteProps) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Record<ModuleCategory, boolean>>(
    () =>
      Object.fromEntries(
        MODULE_CATEGORIES.map((cat, idx) => [cat.id, idx === 0])
      ) as Record<ModuleCategory, boolean>
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CATALOG_ITEMS;
    return CATALOG_ITEMS.filter(
      (item) =>
        item.techName.toLowerCase().includes(q) ||
        item.defaultLabel.toLowerCase().includes(q) ||
        item.defaultSubtitle.toLowerCase().includes(q)
    );
  }, [query]);

  const handleDragStart = (event: DragEvent<HTMLButtonElement>, item: CatalogItem) => {
    event.dataTransfer.setData('application/schemal-item', JSON.stringify(item));
    event.dataTransfer.effectAllowed = 'move';
  };

  const toggleCategory = (catId: ModuleCategory) => {
    setExpanded((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  return (
    <aside className="flex h-full w-72 max-w-[85vw] shrink-0 flex-col border-r border-line bg-panel">
      <div className="border-b border-line p-3">
        <div className="flex items-center justify-between mb-2.5 gap-2">
          <h2 className="text-xs font-semibold text-ink truncate">
            Módulos y tecnologías
          </h2>
          <button
            type="button"
            onClick={onCollapse}
            title="Ocultar panel de módulos"
            aria-label="Ocultar panel de módulos"
            className="inline-flex min-h-[36px] min-w-[36px] lg:min-h-0 lg:min-w-0 items-center justify-center rounded p-1.5 lg:p-1 text-ink-muted hover:bg-elevated hover:text-ink transition-colors shrink-0"
          >
            <PanelLeftClose className="h-4 w-4 lg:h-3.5 lg:w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar módulos y tecnologías"
            placeholder="Buscar PostgreSQL, Redis, .NET..."
            className="w-full rounded border border-line bg-canvas py-2 lg:py-1.5 pl-8 pr-3 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-line">
        {MODULE_CATEGORIES.map((category) => {
          const items = filteredItems.filter((i) => i.category === category.id);
          if (items.length === 0) return null;
          const isOpen = query.trim().length > 0 ? true : expanded[category.id];

          return (
            <div key={category.id}>
              <button
                type="button"
                onClick={() => toggleCategory(category.id)}
                aria-expanded={isOpen}
                className="flex w-full min-h-[40px] lg:min-h-0 items-center justify-between px-3 py-2.5 text-left hover:bg-elevated/70 transition-colors"
              >
                <span className="truncate text-xs font-medium text-ink">
                  {category.label}
                </span>
                {isOpen ? (
                  <ChevronDown className="h-3.5 w-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                )}
              </button>

              {isOpen && (
                <div className="grid grid-cols-2 gap-1.5 px-3 pb-3 pt-0.5">
                  {items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      draggable
                      onDragStart={(e) => handleDragStart(e, item)}
                      onClick={() => onQuickAdd(item)}
                      title={`Arrastra al lienzo o haz clic para agregar: ${item.techName}`}
                      className="group flex min-h-[38px] lg:min-h-0 items-center gap-2 rounded border border-line bg-elevated px-2 py-1.5 text-left hover:border-accent transition-colors cursor-grab active:cursor-grabbing"
                    >
                      <TechIcon
                        iconKind={item.iconKind}
                        iconKey={item.iconKey}
                        color={item.color}
                        className="h-4 w-4 shrink-0"
                      />
                      <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-ink">
                        {item.techName}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {filteredItems.length === 0 && (
          <div className="px-4 py-8 text-center space-y-2">
            <p className="text-xs text-ink-muted">
              No hay módulos que coincidan con &quot;{query}&quot;.
            </p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded border border-line bg-elevated px-2.5 py-1 text-xs font-medium text-ink hover:border-accent"
            >
              Limpiar búsqueda
            </button>
          </div>
        )}
      </div>

      <div className="border-t border-line p-2.5">
        <button
          type="button"
          onClick={onOpenCustomModal}
          className="flex min-h-[44px] lg:min-h-0 w-full items-center justify-center gap-1.5 rounded border border-line bg-elevated py-2 text-xs font-medium text-ink hover:border-accent hover:text-accent-text transition-colors"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Crear componente personalizado
        </button>
      </div>
    </aside>
  );
}
