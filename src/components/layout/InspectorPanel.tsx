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
  { hex: '#0e7490', name: 'Cian técnico' },
  { hex: '#64748b', name: 'Gris pizarra' },
  { hex: '#0284c7', name: 'Azul cielo' },
  { hex: '#16a34a', name: 'Verde' },
  { hex: '#d97706', name: 'Ámbar' },
  { hex: '#ea580c', name: 'Naranja' },
  { hex: '#dc2626', name: 'Rojo' },
  { hex: '#0d9488', name: 'Verde azulado' },
];

const RETURN_COLOR_PRESETS = [
  { hex: '#64748b', name: 'Gris pizarra' },
  { hex: '#0284c7', name: 'Azul cielo' },
  { hex: '#16a34a', name: 'Verde' },
  { hex: '#d97706', name: 'Ámbar' },
  { hex: '#0e7490', name: 'Cian técnico' },
  { hex: '#94a3b8', name: 'Gris claro' },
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
    <aside className="flex h-full w-80 max-w-[88vw] shrink-0 flex-col border-l border-line bg-panel">
      <div className="flex items-center justify-between border-b border-line px-4 py-3 gap-2">
        <h2 className="text-xs font-semibold text-ink truncate">
          {selectedEdge
            ? 'Propiedades de la conexión'
            : selectedNode?.type === 'groupNode'
            ? 'Propiedades de la zona'
            : selectedNode?.type === 'flowchartNode'
            ? 'Elemento del diagrama'
            : 'Propiedades del componente'}
        </h2>
        <button
          type="button"
          onClick={onCollapse}
          title="Ocultar inspector"
          aria-label="Ocultar inspector"
          className="inline-flex min-h-[36px] min-w-[36px] lg:min-h-0 lg:min-w-0 items-center justify-center rounded p-1.5 lg:p-1 text-ink-muted hover:bg-elevated hover:text-ink transition-colors shrink-0"
        >
          <PanelRightClose className="h-4 w-4 lg:h-3.5 lg:w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-line">
        {selectedNode && selectedNode.type === 'techNode' && (
          <>
            <div className="flex items-center gap-3 p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-elevated border border-line">
                <TechIcon
                  iconKind={selectedNode.data.iconKind}
                  iconKey={selectedNode.data.iconKey}
                  color={selectedNode.data.color}
                  className="h-5 w-5"
                />
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-ink">
                  {selectedNode.data.techName}
                </div>
                <div className="font-mono text-[10px] text-ink-muted truncate">
                  {selectedNode.id}
                </div>
              </div>
            </div>

            <div className="p-4 space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                  Nombre visible
                </label>
                <input
                  type="text"
                  value={selectedNode.data.label}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { label: e.target.value })}
                  className="w-full rounded border border-line bg-canvas px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                    Subtítulo o rol
                  </label>
                  <input
                    type="text"
                    value={selectedNode.data.subtitle ?? ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { subtitle: e.target.value })}
                    className="w-full rounded border border-line bg-canvas px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                    Puerto
                  </label>
                  <input
                    type="text"
                    placeholder="5432"
                    value={selectedNode.data.port ?? ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { port: e.target.value })}
                    className="w-full rounded border border-line bg-canvas px-2.5 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-ink-muted">
                  Estado en simulación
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
                        className={`flex min-h-[34px] lg:min-h-0 items-center justify-center gap-1 rounded border py-1.5 text-[11px] font-medium transition-colors ${
                          isSelected
                            ? 'border-accent bg-accent text-accent-fg'
                            : 'border-line text-ink-muted hover:bg-elevated hover:text-ink'
                        }`}
                      >
                        <Icon className="h-3 w-3" aria-hidden="true" />
                        {state.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-ink-muted">
                  Color identificador
                </label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.name}
                      aria-label={`Color ${c.name}`}
                      onClick={() => onUpdateNodeData(selectedNode.id, { color: c.hex }, true)}
                      className={`h-6 w-6 rounded-full border transition-transform ${
                        selectedNode.data.color === c.hex
                          ? 'scale-110 border-ink ring-1 ring-accent'
                          : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                  Notas técnicas
                </label>
                <textarea
                  rows={2}
                  placeholder="Ej. Pool máx. 20 conexiones, réplica de lectura..."
                  value={selectedNode.data.notes ?? ''}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { notes: e.target.value })}
                  className="w-full rounded border border-line bg-canvas px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="p-4 space-y-2">
              <button
                type="button"
                onClick={() =>
                  onToggleFocusNode(focusNodeId === selectedNode.id ? null : selectedNode.id)
                }
                className={`flex min-h-[38px] lg:min-h-0 w-full items-center justify-center gap-1.5 rounded border py-2 text-xs font-medium transition-colors ${
                  focusNodeId === selectedNode.id
                    ? 'border-accent bg-accent text-accent-fg'
                    : 'border-line text-ink hover:bg-elevated'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                {focusNodeId === selectedNode.id ? 'Mostrar todo el diagrama' : 'Aislar ruta de este nodo'}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onDuplicateNode(selectedNode.id)}
                  className="flex min-h-[36px] lg:min-h-0 items-center justify-center gap-1.5 rounded border border-line py-1.5 text-xs font-medium text-ink hover:bg-elevated"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Duplicar
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteNode(selectedNode.id)}
                  className="flex min-h-[36px] lg:min-h-0 items-center justify-center gap-1.5 rounded border border-line py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Eliminar
                </button>
              </div>
            </div>
          </>
        )}

        {selectedNode && selectedNode.type === 'groupNode' && (
          <>
            <div className="flex items-center gap-2.5 p-4">
              <Layers className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              <div className="text-xs font-semibold text-ink">
                Contenedor de zona
              </div>
            </div>

            <div className="p-4 space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                  Nombre de la zona
                </label>
                <input
                  type="text"
                  value={selectedNode.data.label}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { label: e.target.value })}
                  className="w-full rounded border border-line bg-canvas px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                  Subtítulo (subred o espacio de nombres)
                </label>
                <input
                  type="text"
                  value={selectedNode.data.subtitle ?? ''}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { subtitle: e.target.value })}
                  className="w-full rounded border border-line bg-canvas px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-ink-muted">
                  Color identificador
                </label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.name}
                      aria-label={`Color ${c.name}`}
                      onClick={() => onUpdateNodeData(selectedNode.id, { color: c.hex }, true)}
                      className={`h-6 w-6 rounded-full border transition-transform ${
                        selectedNode.data.color === c.hex
                          ? 'scale-110 border-ink ring-1 ring-accent'
                          : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4">
              <button
                type="button"
                onClick={() => onDeleteNode(selectedNode.id)}
                className="flex min-h-[38px] lg:min-h-0 w-full items-center justify-center gap-1.5 rounded border border-line py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Eliminar zona (conserva nodos)
              </button>
            </div>
          </>
        )}

        {selectedNode && selectedNode.type === 'flowchartNode' && (
          <>
            <div className="p-4 space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                  Texto del paso
                </label>
                <input
                  type="text"
                  value={selectedNode.data.label}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { label: e.target.value })}
                  className="w-full rounded border border-line bg-canvas px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                  Subtítulo o condición
                </label>
                <input
                  type="text"
                  placeholder="Ej. Sí / No, espera 30s..."
                  value={selectedNode.data.subtitle ?? ''}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { subtitle: e.target.value })}
                  className="w-full rounded border border-line bg-canvas px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-ink-muted">
                  Forma del nodo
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
                          ? 'border-accent bg-accent text-accent-fg'
                          : 'border-line text-ink-muted hover:bg-elevated hover:text-ink'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-ink-muted">
                  Color de borde
                </label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.name}
                      aria-label={`Color ${c.name}`}
                      onClick={() => onUpdateNodeData(selectedNode.id, { color: c.hex }, true)}
                      className={`h-6 w-6 rounded-full border transition-transform ${
                        selectedNode.data.color === c.hex
                          ? 'scale-110 border-ink ring-1 ring-accent'
                          : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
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
                className={`flex min-h-[38px] lg:min-h-0 w-full items-center justify-center gap-1.5 rounded border py-2 text-xs font-medium transition-colors ${
                  focusNodeId === selectedNode.id
                    ? 'border-accent bg-accent text-accent-fg'
                    : 'border-line text-ink hover:bg-elevated'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                {focusNodeId === selectedNode.id ? 'Mostrar todo el diagrama' : 'Aislar ruta de este nodo'}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onDuplicateNode(selectedNode.id)}
                  className="flex min-h-[36px] lg:min-h-0 items-center justify-center gap-1.5 rounded border border-line py-1.5 text-xs font-medium text-ink hover:bg-elevated"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Duplicar
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteNode(selectedNode.id)}
                  className="flex min-h-[36px] lg:min-h-0 items-center justify-center gap-1.5 rounded border border-line py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
                <label className="mb-1.5 block text-[11px] font-medium text-ink-muted">
                  Dirección del flujo
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'forward', label: 'Ida (A a B)', icon: ArrowRight },
                      { id: 'bidirectional', label: 'Bidireccional', icon: ArrowLeftRight },
                      { id: 'backward', label: 'Retorno (B a A)', icon: ArrowRight },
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
                        className={`flex min-h-[34px] lg:min-h-0 items-center gap-1.5 rounded border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-accent bg-accent text-accent-fg'
                            : 'border-line text-ink-muted hover:bg-elevated hover:text-ink'
                        }`}
                      >
                        <Icon className={`h-3 w-3 shrink-0 ${opt.id === 'backward' ? 'rotate-180' : ''}`} aria-hidden="true" />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                  {(selectedEdge.data?.direction ?? 'forward') === 'bidirectional'
                    ? 'Protocolo de envío (A a B)'
                    : 'Protocolo o etiqueta'}
                </label>
                <input
                  type="text"
                  placeholder="Ej. HTTP, REST, SQL, gRPC..."
                  value={selectedEdge.data?.label ?? ''}
                  onChange={(e) => onUpdateEdgeData(selectedEdge.id, { label: e.target.value })}
                  className="w-full rounded border border-line bg-canvas px-3 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1">
                  {PROTOCOL_PRESETS.map((proto) => (
                    <button
                      key={proto}
                      type="button"
                      onClick={() => onUpdateEdgeData(selectedEdge.id, { label: proto }, true)}
                      className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-muted hover:border-accent hover:text-ink"
                    >
                      {proto}
                    </button>
                  ))}
                </div>
              </div>

              {(selectedEdge.data?.direction ?? 'forward') === 'bidirectional' && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="block text-[11px] font-medium text-ink-muted">
                      Protocolo de retorno (B a A)
                    </label>
                    {selectedEdge.data?.returnLabel && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateEdgeData(selectedEdge.id, { returnLabel: '' }, true)
                        }
                        className="text-[11px] text-accent-text hover:underline"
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
                    className="w-full rounded border border-line bg-canvas px-3 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                  />
                  <div className="mt-2 flex flex-wrap gap-1">
                    {RETURN_PROTOCOL_PRESETS.map((proto) => (
                      <button
                        key={proto}
                        type="button"
                        onClick={() =>
                          onUpdateEdgeData(selectedEdge.id, { returnLabel: proto }, true)
                        }
                        className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-muted hover:border-accent hover:text-ink"
                      >
                        {proto}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                    Velocidad
                  </label>
                  <select
                    value={selectedEdge.data?.speed ?? 'normal'}
                    onChange={(e) =>
                      onUpdateEdgeData(selectedEdge.id, { speed: e.target.value as FlowSpeed }, true)
                    }
                    className="w-full rounded border border-line bg-canvas px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                  >
                    <option value="slow">Lento</option>
                    <option value="normal">Normal</option>
                    <option value="fast">Rápido</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                    Trazado
                  </label>
                  <select
                    value={selectedEdge.data?.pathType ?? 'smoothstep'}
                    onChange={(e) =>
                      onUpdateEdgeData(selectedEdge.id, {
                        pathType: e.target.value as EdgePathStyle,
                      }, true)
                    }
                    className="w-full rounded border border-line bg-canvas px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                  >
                    <option value="smoothstep">Ortogonal</option>
                    <option value="bezier">Curva Bézier</option>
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
                  <div className="space-y-3 rounded border border-line bg-canvas/70 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-ink">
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
                          className="inline-flex items-center gap-1 rounded border border-line bg-elevated px-2 py-0.5 text-[10px] font-medium text-ink-muted hover:border-accent hover:text-ink"
                        >
                          <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
                          Restablecer ruta
                        </button>
                      )}
                    </div>

                    <p className="text-[11px] leading-relaxed text-ink-muted">
                      Arrastra los botones + sobre la línea para doblarla o mueve sus extremos. Haz doble clic en un punto para eliminarlo.
                    </p>

                    {isSmoothstep && waypointCount === 0 && (
                      <div>
                        <div className="mb-1 flex items-center justify-between text-[11px]">
                          <label className="text-ink-muted">
                            Separación ortogonal
                          </label>
                          <span className="font-mono text-[10px] tabular-nums text-ink">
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
                          className="w-full accent-[#0e7490]"
                        />
                      </div>
                    )}

                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <label className="text-ink-muted">
                          Posición de etiqueta
                        </label>
                        <span className="font-mono text-[10px] tabular-nums text-ink">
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
                        className="w-full accent-[#0e7490]"
                      />
                    </div>
                  </div>
                );
              })()}

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-ink-muted">
                  Color del flujo principal
                </label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.name}
                      aria-label={`Color principal ${c.name}`}
                      onClick={() => onUpdateEdgeData(selectedEdge.id, { color: c.hex }, true)}
                      className={`h-6 w-6 rounded-full border ${
                        (selectedEdge.data?.color ?? '#0e7490') === c.hex
                          ? 'scale-110 border-ink ring-1 ring-accent'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>

              {(selectedEdge.data?.direction ?? 'forward') === 'bidirectional' && (
                <div>
                  <label className="mb-1.5 block text-[11px] font-medium text-ink-muted">
                    Color de retorno (B a A)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {RETURN_COLOR_PRESETS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        title={c.name}
                        aria-label={`Color de retorno ${c.name}`}
                        onClick={() => onUpdateEdgeData(selectedEdge.id, { returnColor: c.hex }, true)}
                        className={`h-6 w-6 rounded-full border ${
                          (selectedEdge.data?.returnColor ?? '#64748b') === c.hex
                            ? 'scale-110 border-ink ring-1 ring-accent'
                            : 'border-transparent'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(selectedEdge.data?.dashed)}
                  onChange={(e) =>
                    onUpdateEdgeData(selectedEdge.id, { dashed: e.target.checked }, true)
                  }
                  className="rounded border-line accent-[#0e7490]"
                />
                Línea punteada (conexión asíncrona u opcional)
              </label>
            </div>

            <div className="p-4">
              <button
                type="button"
                onClick={() => onDeleteEdge(selectedEdge.id)}
                className="flex min-h-[38px] lg:min-h-0 w-full items-center justify-center gap-1.5 rounded border border-line py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Eliminar conexión
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
