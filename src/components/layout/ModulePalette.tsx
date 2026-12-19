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

// En los diagramas de flujo la etiqueta por defecto es un texto de ejemplo ("¿Es válido?")
const getItemName = (item: CatalogItem) =>
  item.nodeType === 'flowchartNode' ? item.techName : item.defaultLabel;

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
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950">
      <div className="border-b border-neutral-200 dark:border-neutral-800 p-3">
        <div className="flex items-center justify-between mb-2.5 gap-2">
          <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 truncate">
            Módulos
          </span>
          <button
            type="button"
            onClick={onCollapse}
            title="Ocultar módulos"
            className="rounded p-1 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors shrink-0"
          >
            <PanelLeftClose className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre"
            className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 py-1.5 pl-8 pr-3 text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-neutral-200 dark:divide-neutral-800">
        {MODULE_CATEGORIES.map((category) => {
          const items = filteredItems.filter((i) => i.category === category.id);
          if (items.length === 0) return null;
          const isOpen = query.trim().length > 0 ? true : expanded[category.id];

          return (
            <div key={category.id}>
              <button
                type="button"
                onClick={() => toggleCategory(category.id)}
                className="flex w-full items-center justify-between px-3 py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/60 transition-colors"
              >
                <span className="truncate text-xs font-medium text-neutral-700 dark:text-neutral-200">
                  {category.label}
                </span>
                {isOpen ? (
                  <ChevronDown className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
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
                      title={`Arrastra al lienzo o haz clic para agregar: ${getItemName(item)}`}
                      className="group flex items-center gap-2 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 px-2 py-1.5 text-left hover:border-blue-600 dark:hover:border-blue-500 transition-colors cursor-grab active:cursor-grabbing"
                    >
                      <TechIcon
                        iconKind={item.iconKind}
                        iconKey={item.iconKey}
                        color={item.color}
                        className="h-4 w-4 shrink-0"
                      />
                      <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-neutral-700 dark:text-neutral-200">
                        {getItemName(item)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {filteredItems.length === 0 && (
          <div className="py-10 text-center text-xs text-neutral-400">
            Sin resultados para &ldquo;{query}&rdquo;.
          </div>
        )}
      </div>

      <div className="border-t border-neutral-200 dark:border-neutral-800 p-2.5">
        <button
          type="button"
          onClick={onOpenCustomModal}
          className="flex w-full items-center justify-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:border-blue-600 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Crear componente
        </button>
      </div>
    </aside>
  );
}
