import {
  Activity,
  AlertTriangle,
  Copy,
  Crosshair,
  Layers,
  PanelRightClose,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  AppEdge,
  AppNode,
  FlowchartNodeData,
  FlowchartShape,
  FlowEdgeData,
  GroupNodeData,
  NodeHealth,
  TechNodeData,
} from '../../types/architecture';
import { FLOWCHART_SHAPES } from '../canvas/FlowchartNode';
import { TechIcon } from '../icons/TechIcon';
import { ColorSwatches } from './ColorSwatches';
import { EdgeInspector } from './EdgeInspector';

interface NodeActionsProps {
  nodeId: string;
  focusNodeId: string | null;
  onToggleFocusNode: (id: string | null) => void;
  onDuplicateNode: (id: string) => void;
  onDeleteNode: (id: string) => void;
}

function NodeActions({
  nodeId,
  focusNodeId,
  onToggleFocusNode,
  onDuplicateNode,
  onDeleteNode,
}: NodeActionsProps) {
  return (
    <div className="p-4 space-y-2">
      <button
        type="button"
        onClick={() =>
          onToggleFocusNode(focusNodeId === nodeId ? null : nodeId)
        }
        className={`flex w-full items-center justify-center gap-1.5 rounded border py-2 text-xs font-medium transition-colors ${
          focusNodeId === nodeId
            ? 'border-blue-600 bg-blue-600 text-white'
            : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900'
        }`}
      >
        <Crosshair className="h-3.5 w-3.5" />
        {focusNodeId === nodeId ? 'Mostrar todo el diagrama' : 'Resaltar su flujo'}
      </button>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onDuplicateNode(nodeId)}
          className="flex items-center justify-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900"
        >
          <Copy className="h-3.5 w-3.5" />
          Duplicar
        </button>
        <button
          type="button"
          onClick={() => onDeleteNode(nodeId)}
          className="flex items-center justify-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Eliminar
        </button>
      </div>
    </div>
  );
}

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
        <h2 className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 truncate">
          {selectedEdge
            ? 'Conexión'
            : selectedNode?.type === 'groupNode'
            ? 'Zona'
            : selectedNode?.type === 'flowchartNode'
            ? 'Paso del diagrama de flujo'
            : 'Componente'}
        </h2>
        <button
          type="button"
          onClick={onCollapse}
          title="Ocultar inspector"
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
                <div className="text-[10px] text-neutral-400 truncate">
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
                    Subtítulo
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
                    className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-2.5 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Estado en la simulación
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
                  Color
                </label>
                <ColorSwatches
                  value={selectedNode.data.color}
                  onChange={(color) => onUpdateNodeData(selectedNode.id, { color }, true)}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Notas técnicas
                </label>
                <textarea
                  rows={2}
                  placeholder="Ej. máximo 20 conexiones"
                  value={selectedNode.data.notes ?? ''}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { notes: e.target.value })}
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <NodeActions
              nodeId={selectedNode.id}
              focusNodeId={focusNodeId}
              onToggleFocusNode={onToggleFocusNode}
              onDuplicateNode={onDuplicateNode}
              onDeleteNode={onDeleteNode}
            />
          </>
        )}

        {selectedNode && selectedNode.type === 'groupNode' && (
          <>
            <div className="flex items-center gap-2.5 p-4">
              <Layers className="h-4 w-4 text-neutral-500" />
              <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                Zona
              </div>
            </div>

            <div className="p-4 space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Nombre de la zona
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
                  Subtítulo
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
                  Color
                </label>
                <ColorSwatches
                  value={selectedNode.data.color}
                  onChange={(color) => onUpdateNodeData(selectedNode.id, { color }, true)}
                />
              </div>
            </div>

            <div className="p-4">
              <button
                type="button"
                onClick={() => onDeleteNode(selectedNode.id)}
                className="flex w-full items-center justify-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Eliminar zona y conservar sus nodos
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
                  Subtítulo
                </label>
                <input
                  type="text"
                  placeholder="Ej. espera máxima de 30 s"
                  value={selectedNode.data.subtitle ?? ''}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { subtitle: e.target.value })}
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Forma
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
                <ColorSwatches
                  value={selectedNode.data.color}
                  onChange={(color) => onUpdateNodeData(selectedNode.id, { color }, true)}
                />
              </div>
            </div>

            <NodeActions
              nodeId={selectedNode.id}
              focusNodeId={focusNodeId}
              onToggleFocusNode={onToggleFocusNode}
              onDuplicateNode={onDuplicateNode}
              onDeleteNode={onDeleteNode}
            />
          </>
        )}

        {selectedEdge && (
          <EdgeInspector
            edge={selectedEdge}
            onUpdateEdgeData={onUpdateEdgeData}
            onDeleteEdge={onDeleteEdge}
          />
        )}
      </div>
    </aside>
  );
}
