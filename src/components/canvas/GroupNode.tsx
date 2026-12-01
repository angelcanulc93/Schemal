import { memo } from 'react';
import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react';
import { Layers } from 'lucide-react';
import type { GroupFlowNode } from '../../types/architecture';

export const GroupNode = memo(function GroupNode({ data, selected }: NodeProps<GroupFlowNode>) {
  const accent = data.color || '#2563eb';
  const handleClass = `nodrag nopan !h-3 !w-3 !rounded-full !border !border-neutral-400 dark:!border-neutral-500 !bg-white dark:!bg-neutral-900 hover:!bg-blue-600 hover:!border-blue-600 hover:!scale-125 after:content-[""] after:absolute after:-inset-2 transition-opacity ${
    selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
  }`;

  return (
    <div
      className={`group relative h-full w-full rounded-lg border border-dashed transition-colors duration-150 ${
        selected
          ? 'border-blue-600 dark:border-blue-500 bg-blue-500/[0.03]'
          : 'border-neutral-300 dark:border-neutral-700 bg-neutral-100/50 dark:bg-neutral-900/40'
      }`}
    >
      <Handle id="top" type="source" position={Position.Top} className={handleClass} />
      <Handle id="right" type="source" position={Position.Right} className={handleClass} />
      <Handle id="bottom" type="source" position={Position.Bottom} className={handleClass} />
      <Handle id="left" type="source" position={Position.Left} className={handleClass} />

      <NodeResizer
        isVisible={selected}
        minWidth={260}
        minHeight={170}
        lineStyle={{ borderColor: '#2563eb' }}
        handleStyle={{
          width: 8,
          height: 8,
          borderRadius: 2,
          backgroundColor: '#2563eb',
          border: '1px solid #ffffff',
        }}
      />

      <div className="inline-flex items-center gap-2 rounded-br-md rounded-tl-[7px] border-b border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-neutral-800 dark:text-neutral-200">
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: accent }}
        />
        <Layers className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
        <span className="truncate max-w-[220px]">{data.label}</span>
        {data.subtitle && (
          <span className="ml-1 font-mono text-[10px] font-normal text-neutral-500 dark:text-neutral-400">
            {data.subtitle}
          </span>
        )}
      </div>
    </div>
  );
});
