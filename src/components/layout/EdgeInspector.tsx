import { ArrowLeftRight, ArrowRight, Ban, RotateCcw, Trash2 } from 'lucide-react';
import type {
  AppEdge,
  EdgePathStyle,
  FlowDirection,
  FlowEdgeData,
  FlowSpeed,
} from '../../types/architecture';
import { ColorSwatches } from './ColorSwatches';

const RETURN_COLOR_PRESETS = ['#525252', '#0284c7', '#16a34a', '#d97706', '#2563eb', '#a3a3a3'];

const RETURN_PROTOCOL_PRESETS = ['JSON', 'XML', 'HTML', 'Stream', 'ACK', 'ResultSet', 'SSE'];

const PROTOCOL_PRESETS = [
  'REST',
  'HTTPS',
  'gRPC',
  'GraphQL',
  'WebSocket',
  'SQL',
  'Queue',
  'ETL',
  'DAG',
  'Cron',
  'Prompt',
  'RAG',
  'MCP',
  'Tool Call',
  'vLLM',
  'Inference',
  'LSP',
  'SOAP',
  'MQ',
  'SFTP',
  'LDAP',
  'TCP',
];

interface EdgeInspectorProps {
  edge: AppEdge;
  onUpdateEdgeData: (id: string, patch: Partial<FlowEdgeData>, discrete?: boolean) => void;
  onDeleteEdge: (id: string) => void;
}

export function EdgeInspector({ edge, onUpdateEdgeData, onDeleteEdge }: EdgeInspectorProps) {
  return (
    <>
      <div className="p-4 space-y-4">
        <div>
          <label className="mb-1.5 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
            Dirección del flujo
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'forward', label: 'Ida (A a B)', icon: ArrowRight },
                { id: 'bidirectional', label: 'Ida y vuelta', icon: ArrowLeftRight },
                { id: 'backward', label: 'Vuelta (B a A)', icon: ArrowRight },
                { id: 'none', label: 'Sin animación', icon: Ban },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = (edge.data?.direction ?? 'forward') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdateEdgeData(edge.id, {
                      direction: opt.id as FlowDirection,
                    }, true)
                  }
                  className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900'
                  }`}
                >
                  <Icon className={`h-3 w-3 ${opt.id === 'backward' ? 'rotate-180' : ''}`} />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
            {(edge.data?.direction ?? 'forward') === 'bidirectional'
              ? 'Protocolo de ida (A a B)'
              : 'Protocolo o etiqueta'}
          </label>
          <input
            type="text"
            placeholder="Ej. HTTP, REST, SQL, gRPC..."
            value={edge.data?.label ?? ''}
            onChange={(e) => onUpdateEdgeData(edge.id, { label: e.target.value })}
            className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
          />
          <div className="mt-2 flex flex-wrap gap-1">
            {PROTOCOL_PRESETS.map((proto) => (
              <button
                key={proto}
                type="button"
                onClick={() => onUpdateEdgeData(edge.id, { label: proto }, true)}
                className="rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-1.5 py-0.5 text-[10px] text-neutral-600 dark:text-neutral-300 hover:border-blue-600"
              >
                {proto}
              </button>
            ))}
          </div>
        </div>

        {(edge.data?.direction ?? 'forward') === 'bidirectional' && (
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                Protocolo de vuelta (B a A)
              </label>
              {edge.data?.returnLabel && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEdgeData(edge.id, { returnLabel: '' }, true)
                  }
                  className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Usar el mismo
                </button>
              )}
            </div>
            <input
              type="text"
              placeholder="Opcional, por ejemplo JSON"
              value={edge.data?.returnLabel ?? ''}
              onChange={(e) =>
                onUpdateEdgeData(edge.id, { returnLabel: e.target.value })
              }
              className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1">
              {RETURN_PROTOCOL_PRESETS.map((proto) => (
                <button
                  key={proto}
                  type="button"
                  onClick={() =>
                    onUpdateEdgeData(edge.id, { returnLabel: proto }, true)
                  }
                  className="rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-1.5 py-0.5 text-[10px] text-neutral-600 dark:text-neutral-300 hover:border-blue-600"
                >
                  {proto}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              Velocidad
            </label>
            <select
              value={edge.data?.speed ?? 'normal'}
              onChange={(e) =>
                onUpdateEdgeData(edge.id, { speed: e.target.value as FlowSpeed }, true)
              }
              className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-2.5 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
            >
              <option value="slow">Lento</option>
              <option value="normal">Normal</option>
              <option value="fast">Rápido</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              Trazado
            </label>
            <select
              value={edge.data?.pathType ?? 'smoothstep'}
              onChange={(e) =>
                onUpdateEdgeData(edge.id, {
                  pathType: e.target.value as EdgePathStyle,
                }, true)
              }
              className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-2.5 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
            >
              <option value="smoothstep">Ortogonal</option>
              <option value="bezier">Curva</option>
              <option value="straight">Recta</option>
            </select>
          </div>
        </div>

        {(() => {
          const waypointCount = edge.data?.waypoints?.length ?? 0;
          const currentOffset = edge.data?.pathOffset ?? 20;
          const currentLabelPos = edge.data?.labelPosition ?? 0.5;
          const isCustomRouted =
            waypointCount > 0 ||
            currentOffset !== 20 ||
            Math.abs(currentLabelPos - 0.5) > 0.01;
          const isSmoothstep = (edge.data?.pathType ?? 'smoothstep') === 'smoothstep';

          return (
            <div className="space-y-3 rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-neutral-700 dark:text-neutral-300">
                  Ajuste de ruta {waypointCount > 0 ? `(${waypointCount} quiebres)` : ''}
                </span>
                {isCustomRouted && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateEdgeData(
                        edge.id,
                        {
                          waypoints: undefined,
                          pathOffset: 20,
                          labelPosition: 0.5,
                        },
                        true
                      )
                    }
                    className="inline-flex items-center gap-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2 py-0.5 text-[10px] font-medium text-neutral-600 dark:text-neutral-300 hover:border-blue-600 hover:text-blue-600 dark:hover:text-blue-400"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    Restablecer ruta
                  </button>
                )}
              </div>

              <p className="text-[10px] leading-relaxed text-neutral-500 dark:text-neutral-400">
                Arrastra los botones <strong className="text-blue-600 dark:text-blue-400">+</strong> en la línea para doblarla o reubica sus extremos. Doble clic en un punto azul para quitarlo.
              </p>

              {isSmoothstep && waypointCount === 0 && (
                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <label className="text-neutral-500 dark:text-neutral-400">
                      Separación ortogonal
                    </label>
                    <span className="text-[10px] text-neutral-700 dark:text-neutral-300">
                      {currentOffset}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-80}
                    max={120}
                    step={4}
                    value={currentOffset}
                    onChange={(e) =>
                      onUpdateEdgeData(edge.id, {
                        pathOffset: Number(e.target.value),
                      })
                    }
                    className="w-full accent-blue-600"
                  />
                </div>
              )}

              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <label className="text-neutral-500 dark:text-neutral-400">
                    Posición de la etiqueta
                  </label>
                  <span className="text-[10px] text-neutral-700 dark:text-neutral-300">
                    {Math.round(currentLabelPos * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={0.85}
                  step={0.05}
                  value={currentLabelPos}
                  onChange={(e) =>
                    onUpdateEdgeData(edge.id, {
                      labelPosition: Number(e.target.value),
                    })
                  }
                  className="w-full accent-blue-600"
                />
              </div>
            </div>
          );
        })()}

        <div>
          <label className="mb-1.5 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
            Color del flujo
          </label>
          <ColorSwatches
            value={edge.data?.color ?? '#2563eb'}
            onChange={(color) => onUpdateEdgeData(edge.id, { color }, true)}
          />
        </div>

        {(edge.data?.direction ?? 'forward') === 'bidirectional' && (
          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              Color del flujo de vuelta
            </label>
            <ColorSwatches
              colors={RETURN_COLOR_PRESETS}
              value={edge.data?.returnColor ?? '#525252'}
              onChange={(color) => onUpdateEdgeData(edge.id, { returnColor: color }, true)}
            />
          </div>
        )}

        <label className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(edge.data?.dashed)}
            onChange={(e) =>
              onUpdateEdgeData(edge.id, { dashed: e.target.checked }, true)
            }
            className="rounded border-neutral-300 text-blue-600 focus:ring-blue-600"
          />
          Línea punteada
        </label>
      </div>

      <div className="p-4">
        <button
          type="button"
          onClick={() => onDeleteEdge(edge.id)}
          className="flex w-full items-center justify-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Eliminar conexión
        </button>
      </div>
    </>
  );
}
