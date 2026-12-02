import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Ban,
  Copy,
  Crosshair,
  Layers,
  PanelRightClose,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  AppEdge,
  AppNode,
  EdgePathStyle,
  FlowchartNodeData,
  FlowchartShape,
  FlowDirection,
  FlowEdgeData,
  FlowSpeed,
  GroupNodeData,
  NodeHealth,
  TechNodeData,
} from '../../types/architecture';
import { FLOWCHART_SHAPES } from '../canvas/FlowchartNode';
import { TechIcon } from '../icons/TechIcon';

interface InspectorPanelProps {
  selectedNode: AppNode | null;
  selectedEdge: AppEdge | null;
  focusNodeId: string | null;
  onUpdateNodeData: (
    id: string,
    patch: Partial<TechNodeData | GroupNodeData | FlowchartNodeData>,
    discrete?: boolean
  ) => void;
  onUpdateEdgeData: (id: string, patch: Partial<FlowEdgeData>, discrete?: boolean) => void;
  onDeleteNode: (id: string) => void;
  onDuplicateNode: (id: string) => void;
  onDeleteEdge: (id: string) => void;
  onToggleFocusNode: (id: string | null) => void;
  onCollapse: () => void;
}

const COLOR_PRESETS = [
  '#2563eb',
  '#525252',
  '#0284c7',
  '#16a34a',
  '#d97706',
  '#ea580c',
  '#dc2626',
  '#0d9488',
];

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

export function InspectorPanel({
  selectedNode,
  selectedEdge,
  focusNodeId,
  onUpdateNodeData,
  onUpdateEdgeData,
  onDeleteNode,
  onDuplicateNode,
  onDeleteEdge,
  onToggleFocusNode,
  onCollapse,
}: InspectorPanelProps) {
  if (!selectedNode && !selectedEdge) return null;

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950">
      <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 px-4 py-3 gap-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 truncate">
          {selectedEdge
            ? 'Propiedades del Flujo'
            : selectedNode?.type === 'groupNode'
            ? 'Propiedades de Zona'
            : selectedNode?.type === 'flowchartNode'
            ? 'Elemento de Flujo'
            : 'Propiedades del Componente'}
        </h2>
        <button
          type="button"
          onClick={onCollapse}
          title="Ocultar Inspector"
          className="rounded p-1 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors shrink-0"
        >
          <PanelRightClose className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-neutral-200 dark:divide-neutral-800">
        {selectedNode && selectedNode.type === 'techNode' && (
          <>
            <div className="flex items-center gap-3 p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-neutral-100 dark:bg-neutral-900">
                <TechIcon
                  iconKind={selectedNode.data.iconKind}
                  iconKey={selectedNode.data.iconKey}
                  color={selectedNode.data.color}
                  className="h-5 w-5"
                />
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  {selectedNode.data.techName}
                </div>
                <div className="font-mono text-[10px] text-neutral-400 truncate">
                  {selectedNode.id}
                </div>
              </div>
            </div>

            <div className="p-4 space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Nombre visible
                </label>
                <input
                  type="text"
                  value={selectedNode.data.label}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { label: e.target.value })}
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                    Subtítulo / Rol
                  </label>
                  <input
                    type="text"
                    value={selectedNode.data.subtitle ?? ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { subtitle: e.target.value })}
                    className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                    Puerto
                  </label>
                  <input
                    type="text"
                    placeholder="5432"
                    value={selectedNode.data.port ?? ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { port: e.target.value })}
                    className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-2.5 py-1.5 font-mono text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Estado en Simulación
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'healthy', label: 'Activo', icon: Activity },
                      { id: 'warning', label: 'Latencia', icon: AlertTriangle },
                      { id: 'down', label: 'Caído', icon: XCircle },
                    ] as const
                  ).map((state) => {
                    const Icon = state.icon;
                    const isSelected = (selectedNode.data.health ?? 'healthy') === state.id;
                    return (
                      <button
                        key={state.id}
                        type="button"
                        onClick={() =>
                          onUpdateNodeData(selectedNode.id, { health: state.id as NodeHealth }, true)
                        }
                        className={`flex items-center justify-center gap-1 rounded border py-1.5 text-[11px] font-medium transition-colors ${
                          isSelected
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900'
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                        {state.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Color identificador
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onUpdateNodeData(selectedNode.id, { color: c }, true)}
                      className={`h-5 w-5 rounded-full border transition-transform ${
                        selectedNode.data.color === c
                          ? 'scale-110 border-neutral-900 dark:border-white ring-1 ring-blue-600'
                          : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Notas técnicas
                </label>
                <textarea
                  rows={2}
                  placeholder="Ej. Pool máx 20 conexiones, réplica lectura..."
                  value={selectedNode.data.notes ?? ''}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { notes: e.target.value })}
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="p-4 space-y-2">
              <button
                type="button"
                onClick={() =>
                  onToggleFocusNode(focusNodeId === selectedNode.id ? null : selectedNode.id)
                }
                className={`flex w-full items-center justify-center gap-1.5 rounded border py-2 text-xs font-medium transition-colors ${
                  focusNodeId === selectedNode.id
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                {focusNodeId === selectedNode.id ? 'Quitar Trazado de Flujo' : 'Aislar / Trazar Flujo'}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onDuplicateNode(selectedNode.id)}
                  className="flex items-center justify-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Duplicar
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteNode(selectedNode.id)}
                  className="flex items-center justify-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar
                </button>
              </div>
            </div>
          </>
        )}

        {selectedNode && selectedNode.type === 'groupNode' && (
          <>
            <div className="flex items-center gap-2.5 p-4">
              <Layers className="h-4 w-4 text-neutral-500" />
              <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                Contenedor de Zona
              </div>
            </div>

            <div className="p-4 space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Nombre de la Zona
                </label>
                <input
                  type="text"
                  value={selectedNode.data.label}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { label: e.target.value })}
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Subtítulo (ej. Subred / Namespace)
                </label>
                <input
                  type="text"
                  value={selectedNode.data.subtitle ?? ''}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { subtitle: e.target.value })}
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Color identificador
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onUpdateNodeData(selectedNode.id, { color: c }, true)}
                      className={`h-5 w-5 rounded-full border transition-transform ${
                        selectedNode.data.color === c
                          ? 'scale-110 border-neutral-900 dark:border-white ring-1 ring-blue-600'
                          : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4">
              <button
                type="button"
                onClick={() => onDeleteNode(selectedNode.id)}
                className="flex w-full items-center justify-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Eliminar Zona (conserva nodos)
              </button>
            </div>
          </>
        )}

        {selectedNode && selectedNode.type === 'flowchartNode' && (
          <>
            <div className="p-4 space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Texto del paso
                </label>
                <input
                  type="text"
                  value={selectedNode.data.label}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { label: e.target.value })}
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Subtítulo / Condición
                </label>
                <input
                  type="text"
                  placeholder="Ej. Sí / No, Timeout 30s..."
                  value={selectedNode.data.subtitle ?? ''}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { subtitle: e.target.value })}
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Forma del Diagrama de Flujo
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {FLOWCHART_SHAPES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        onUpdateNodeData(
                          selectedNode.id,
                          { shape: s.id as FlowchartShape, techName: s.label },
                          true
                        )
                      }
                      className={`rounded border px-2 py-1.5 text-left text-[11px] font-medium transition-colors ${
                        selectedNode.data.shape === s.id
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Color de borde
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onUpdateNodeData(selectedNode.id, { color: c }, true)}
                      className={`h-5 w-5 rounded-full border transition-transform ${
                        selectedNode.data.color === c
                          ? 'scale-110 border-neutral-900 dark:border-white ring-1 ring-blue-600'
                          : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 space-y-2">
              <button
                type="button"
                onClick={() =>
                  onToggleFocusNode(focusNodeId === selectedNode.id ? null : selectedNode.id)
                }
                className={`flex w-full items-center justify-center gap-1.5 rounded border py-2 text-xs font-medium transition-colors ${
                  focusNodeId === selectedNode.id
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                {focusNodeId === selectedNode.id ? 'Quitar Trazado de Flujo' : 'Aislar / Trazar Flujo'}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onDuplicateNode(selectedNode.id)}
                  className="flex items-center justify-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Duplicar
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteNode(selectedNode.id)}
                  className="flex items-center justify-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar
                </button>
              </div>
            </div>
          </>
        )}

        {selectedEdge && (
          <>
            <div className="p-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Dirección del Flujo
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'forward', label: 'A → B (Ida)', icon: ArrowRight },
                      { id: 'bidirectional', label: 'A ↔ B Bilateral', icon: ArrowLeftRight },
                      { id: 'backward', label: 'B → A (Retorno)', icon: ArrowRight },
                      { id: 'none', label: 'Sin partículas', icon: Ban },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = (selectedEdge.data?.direction ?? 'forward') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onUpdateEdgeData(selectedEdge.id, {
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
                  {(selectedEdge.data?.direction ?? 'forward') === 'bidirectional'
                    ? 'Protocolo envío (A → B)'
                    : 'Protocolo / Etiqueta'}
                </label>
                <input
                  type="text"
                  placeholder="Ej. HTTP, REST, SQL, gRPC..."
                  value={selectedEdge.data?.label ?? ''}
                  onChange={(e) => onUpdateEdgeData(selectedEdge.id, { label: e.target.value })}
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 font-mono text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1">
                  {PROTOCOL_PRESETS.map((proto) => (
                    <button
                      key={proto}
                      type="button"
                      onClick={() => onUpdateEdgeData(selectedEdge.id, { label: proto }, true)}
                      className="rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-1.5 py-0.5 font-mono text-[10px] text-neutral-600 dark:text-neutral-300 hover:border-blue-600"
                    >
                      {proto}
                    </button>
                  ))}
                </div>
              </div>

              {(selectedEdge.data?.direction ?? 'forward') === 'bidirectional' && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                      Protocolo retorno (B → A)
                    </label>
                    {selectedEdge.data?.returnLabel && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateEdgeData(selectedEdge.id, { returnLabel: '' }, true)
                        }
                        className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Usar el mismo
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="Opcional (ej. JSON, ResultSet, Stream)"
                    value={selectedEdge.data?.returnLabel ?? ''}
                    onChange={(e) =>
                      onUpdateEdgeData(selectedEdge.id, { returnLabel: e.target.value })
                    }
                    className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 font-mono text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
                  />
                  <div className="mt-2 flex flex-wrap gap-1">
                    {RETURN_PROTOCOL_PRESETS.map((proto) => (
                      <button
                        key={proto}
                        type="button"
                        onClick={() =>
                          onUpdateEdgeData(selectedEdge.id, { returnLabel: proto }, true)
                        }
                        className="rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-1.5 py-0.5 font-mono text-[10px] text-neutral-600 dark:text-neutral-300 hover:border-blue-600"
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
                    value={selectedEdge.data?.speed ?? 'normal'}
                    onChange={(e) =>
                      onUpdateEdgeData(selectedEdge.id, { speed: e.target.value as FlowSpeed }, true)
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
                    value={selectedEdge.data?.pathType ?? 'smoothstep'}
                    onChange={(e) =>
                      onUpdateEdgeData(selectedEdge.id, {
                        pathType: e.target.value as EdgePathStyle,
                      }, true)
                    }
                    className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-2.5 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="smoothstep">Ortogonal</option>
                    <option value="bezier">Curva Bezier</option>
                    <option value="straight">Recta</option>
                  </select>
                </div>
              </div>

              {(() => {
                const waypointCount = selectedEdge.data?.waypoints?.length ?? 0;
                const currentOffset = selectedEdge.data?.pathOffset ?? 20;
                const currentLabelPos = selectedEdge.data?.labelPosition ?? 0.5;
                const isCustomRouted =
                  waypointCount > 0 ||
                  currentOffset !== 20 ||
                  Math.abs(currentLabelPos - 0.5) > 0.01;
                const isSmoothstep = (selectedEdge.data?.pathType ?? 'smoothstep') === 'smoothstep';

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
                              selectedEdge.id,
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
                      Arrastra los botones <strong className="font-mono text-blue-600 dark:text-blue-400">+</strong> en la línea para doblarla o reubica sus extremos. Doble clic en un punto azul para quitarlo.
                    </p>

                    {isSmoothstep && waypointCount === 0 && (
                      <div>
                        <div className="mb-1 flex items-center justify-between text-[11px]">
                          <label className="text-neutral-500 dark:text-neutral-400">
                            Separación ortogonal
                          </label>
                          <span className="font-mono text-[10px] text-neutral-700 dark:text-neutral-300">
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
                            onUpdateEdgeData(selectedEdge.id, {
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
                          Posición etiqueta
                        </label>
                        <span className="font-mono text-[10px] text-neutral-700 dark:text-neutral-300">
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
                          onUpdateEdgeData(selectedEdge.id, {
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
                  Color flujo principal
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onUpdateEdgeData(selectedEdge.id, { color: c }, true)}
                      className={`h-5 w-5 rounded-full border ${
                        (selectedEdge.data?.color ?? '#2563eb') === c
                          ? 'scale-110 border-neutral-900 dark:border-white ring-1 ring-blue-600'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              {(selectedEdge.data?.direction ?? 'forward') === 'bidirectional' && (
                <div>
                  <label className="mb-1.5 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                    Color flujo retorno (B → A)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {['#525252', '#0284c7', '#16a34a', '#d97706', '#2563eb', '#a3a3a3'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => onUpdateEdgeData(selectedEdge.id, { returnColor: c }, true)}
                        className={`h-5 w-5 rounded-full border ${
                          (selectedEdge.data?.returnColor ?? '#525252') === c
                            ? 'scale-110 border-neutral-900 dark:border-white ring-1 ring-blue-600'
                            : 'border-transparent'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(selectedEdge.data?.dashed)}
                  onChange={(e) =>
                    onUpdateEdgeData(selectedEdge.id, { dashed: e.target.checked }, true)
                  }
                  className="rounded border-neutral-300 text-blue-600 focus:ring-blue-600"
                />
                Línea punteada (ej. conexión asíncrona / opcional)
              </label>
            </div>

            <div className="p-4">
              <button
                type="button"
                onClick={() => onDeleteEdge(selectedEdge.id)}
                className="flex w-full items-center justify-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Eliminar Conexión
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
