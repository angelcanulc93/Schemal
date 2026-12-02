import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { AlertTriangle, FileText, XCircle } from 'lucide-react';
import type { TechFlowNode } from '../../types/architecture';
import { TechIcon } from '../icons/TechIcon';

export const TechNode = memo(function TechNode({ data, selected }: NodeProps<TechFlowNode>) {
  const accent = data.color || '#2563eb';
  const health = data.health ?? 'healthy';

  const borderClass = selected
    ? 'border-blue-600 dark:border-blue-500 ring-1 ring-blue-600/30'
    : health === 'down'
    ? 'border-rose-500 dark:border-rose-500'
    : health === 'warning'
    ? 'border-amber-500 dark:border-amber-500'
    : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600';

  const handleClass =
    'nodrag nopan !h-3 !w-3 !rounded-full !border !border-neutral-400 dark:!border-neutral-500 !bg-white dark:!bg-neutral-900 group-hover:!border-blue-600 hover:!bg-blue-600 hover:!border-blue-600 hover:!scale-125 after:content-[""] after:absolute after:-inset-2';

  return (
    <div
      className={`group relative min-w-[196px] max-w-[240px] rounded-md border bg-white dark:bg-neutral-900 transition-colors duration-150 ${borderClass}`}
    >
      <Handle id="top" type="source" position={Position.Top} className={handleClass} />
      <Handle id="right" type="source" position={Position.Right} className={handleClass} />
      <Handle id="bottom" type="source" position={Position.Bottom} className={handleClass} />
      <Handle id="left" type="source" position={Position.Left} className={handleClass} />

      <div className="flex items-center gap-3 px-3 py-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-neutral-100 dark:bg-neutral-800/80">
          <TechIcon
            iconKind={data.iconKind}
            iconKey={data.iconKey}
            color={accent}
            className="h-[18px] w-[18px]"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold text-neutral-900 dark:text-neutral-100">
              {data.label}
            </span>
            {health === 'down' ? (
              <span title="Caído" className="shrink-0">
                <XCircle className="h-3.5 w-3.5 text-rose-500" />
              </span>
            ) : health === 'warning' ? (
              <span title="Latencia" className="shrink-0">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
              </span>
            ) : (
              <span
                title="Activo"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
              />
            )}
          </div>

          <div className="mt-0.5 flex items-center gap-1.5">
            <span className="truncate text-[11px] text-neutral-500 dark:text-neutral-400">
              {data.subtitle || data.techName}
            </span>
            {data.port && (
              <span className="shrink-0 font-mono text-[10px] text-neutral-400 dark:text-neutral-500">
                :{data.port}
              </span>
            )}
          </div>
        </div>
      </div>

      {data.notes && data.notes.trim().length > 0 && (
        <div className="flex items-center gap-1.5 border-t border-neutral-200 dark:border-neutral-800 px-3 py-1.5 text-[10px] text-neutral-500 dark:text-neutral-400">
          <FileText className="h-3 w-3 shrink-0 text-neutral-400" />
          <span className="truncate">{data.notes}</span>
        </div>
      )}
    </div>
  );
});
