import { useEffect, useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { MODULE_CATEGORIES } from '../../data/catalog';
import type { CatalogItem, ModuleCategory } from '../../types/architecture';
import { GENERIC_ICON_OPTIONS, TechIcon } from '../icons/TechIcon';

interface CustomNodeModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (item: CatalogItem) => void;
}

const COLORS = ['#2563eb', '#525252', '#0284c7', '#16a34a', '#d97706', '#dc2626', '#0d9488'];

export function CustomNodeModal({ open, onClose, onCreate }: CustomNodeModalProps) {
  const [label, setLabel] = useState('Servicio Custom');
  const [subtitle, setSubtitle] = useState('Microservicio / Módulo');
  const [port, setPort] = useState('');
  const [category, setCategory] = useState<ModuleCategory>('backend');
  const [iconKey, setIconKey] = useState<string>('server');
  const [color, setColor] = useState('#2563eb');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    onCreate({
      id: `custom-${Date.now()}`,
      techName: label.trim(),
      defaultLabel: label.trim(),
      defaultSubtitle: subtitle.trim() || 'Componente Custom',
      category,
      iconKind: 'generic',
      iconKey,
      color,
      nodeType: category === 'containers' ? 'groupNode' : 'techNode',
      defaultPort: port.trim() || undefined,
    });
    setLabel('Servicio Custom');
    setSubtitle('Microservicio / Módulo');
    setPort('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[90vh] w-full max-w-md flex-col rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 shadow-sm overflow-hidden"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-neutral-200 dark:border-neutral-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-neutral-500" />
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Crear Componente Personalizado
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded p-1.5 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                Nombre del componente
              </label>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                Puerto
              </label>
              <input
                type="text"
                placeholder="8080"
                value={port}
                onChange={(e) => setPort(e.target.value)}
                className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-2.5 py-1.5 font-mono text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                Subtítulo / Tecnología
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                Módulo
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ModuleCategory)}
                className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-2.5 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
              >
                {MODULE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              Icono
            </label>
            <div className="grid grid-cols-6 gap-1.5 max-h-36 overflow-y-auto p-0.5">
              {GENERIC_ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  title={opt.label}
                  onClick={() => setIconKey(opt.key)}
                  className={`flex h-9 items-center justify-center rounded border transition-colors ${
                    iconKey === opt.key
                      ? 'border-blue-600 bg-blue-600/10'
                      : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-900'
                  }`}
                >
                  <TechIcon iconKind="generic" iconKey={opt.key} color={color} className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              Color
            </label>
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-5 w-5 rounded-full border ${
                    color === c
                      ? 'scale-110 border-neutral-900 dark:border-white ring-1 ring-blue-600'
                      : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-neutral-200 dark:border-neutral-800 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-neutral-200 dark:border-neutral-800 px-3 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
            >
              Agregar al Lienzo
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
