import { memo } from 'react';
import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react';
import { Layers } from 'lucide-react';
import type { GroupFlowNode } from '../../types/architecture';

export const GroupNode = memo(function GroupNode({ data, selected }: NodeProps<GroupFlowNode>) {
  const accent = data.color || '#0e7490';
  const handleClass = `nodrag nopan !h-3 !w-3 !rounded-full !border !border-[var(--border-strong)] !bg-elevated hover:!bg-accent hover:!border-accent hover:!scale-125 after:content-[""] after:absolute after:-inset-2 transition-opacity ${
    selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
  }`;

  return (
    <div
      className={`group relative h-full w-full rounded-lg border border-dashed transition-colors duration-150 ${
        selected
          ? 'border-accent bg-accent-soft'
          : 'border-[var(--border-strong)] bg-panel/45'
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
        lineStyle={{ borderColor: '#0e7490' }}
        handleStyle={{
          width: 8,
          height: 8,
          borderRadius: 2,
          backgroundColor: '#0e7490',
          border: '1px solid #ffffff',
        }}
      />

      <div className="inline-flex items-center gap-2 rounded-br-md rounded-tl-[7px] border-b border-r border-line bg-elevated px-3 py-1.5 text-xs font-semibold text-ink">
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: accent }}
        />
        <Layers className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
        <span className="truncate max-w-[220px]">{data.label}</span>
        {data.subtitle && (
          <span className="ml-1 text-[11px] font-normal text-ink-muted">
            {data.subtitle}
          </span>
        )}
      </div>
    </div>
  );
});
