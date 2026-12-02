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

const COLORS = [
  { hex: '#0e7490', name: 'Cian técnico' },
  { hex: '#64748b', name: 'Gris pizarra' },
  { hex: '#0284c7', name: 'Azul cielo' },
  { hex: '#16a34a', name: 'Verde' },
  { hex: '#d97706', name: 'Ámbar' },
  { hex: '#dc2626', name: 'Rojo' },
  { hex: '#0d9488', name: 'Verde azulado' },
];

export function CustomNodeModal({ open, onClose, onCreate }: CustomNodeModalProps) {
  const [label, setLabel] = useState('Servicio personalizado');
  const [subtitle, setSubtitle] = useState('Microservicio o módulo');
  const [port, setPort] = useState('');
  const [category, setCategory] = useState<ModuleCategory>('backend');
  const [iconKey, setIconKey] = useState<string>('server');
  const [color, setColor] = useState('#0e7490');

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
      defaultSubtitle: subtitle.trim() || 'Componente personalizado',
      category,
      iconKind: 'generic',
      iconKey,
      color,
      nodeType: category === 'containers' ? 'groupNode' : 'techNode',
      defaultPort: port.trim() || undefined,
    });
    setLabel('Servicio personalizado');
    setSubtitle('Microservicio o módulo');
    setPort('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-node-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[90vh] w-full max-w-md flex-col rounded-md border border-line bg-panel shadow-md overflow-hidden"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            <h3 id="custom-node-modal-title" className="text-sm font-semibold text-ink">
              Crear componente personalizado
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="inline-flex min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded p-1.5 text-ink-muted hover:bg-elevated hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                Nombre del componente
              </label>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="w-full rounded border border-line bg-canvas px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                Puerto
              </label>
              <input
                type="text"
                placeholder="8080"
                value={port}
                onChange={(e) => setPort(e.target.value)}
                className="w-full rounded border border-line bg-canvas px-2.5 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                Subtítulo o tecnología
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full rounded border border-line bg-canvas px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                Categoría
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ModuleCategory)}
                className="w-full rounded border border-line bg-canvas px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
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
            <label className="mb-1.5 block text-[11px] font-medium text-ink-muted">
              Ícono
            </label>
            <div className="grid grid-cols-6 gap-1.5 max-h-36 overflow-y-auto p-0.5">
              {GENERIC_ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  title={opt.label}
                  aria-label={opt.label}
                  onClick={() => setIconKey(opt.key)}
                  className={`flex h-9 items-center justify-center rounded border transition-colors ${
                    iconKey === opt.key
                      ? 'border-accent bg-accent-soft'
                      : 'border-line hover:bg-elevated'
                  }`}
                >
                  <TechIcon iconKind="generic" iconKey={opt.key} color={color} className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-ink-muted">
              Color
            </label>
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  title={c.name}
                  aria-label={`Color ${c.name}`}
                  onClick={() => setColor(c.hex)}
                  className={`h-6 w-6 rounded-full border ${
                    color === c.hex
                      ? 'scale-110 border-ink ring-1 ring-accent'
                      : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-line pt-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] sm:min-h-0 rounded border border-line px-3 py-1.5 text-xs font-medium text-ink-muted hover:bg-elevated hover:text-ink"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[38px] sm:min-h-0 rounded bg-accent px-4 py-1.5 text-xs font-medium text-accent-fg hover:bg-accent-hover"
            >
              Agregar al lienzo
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
