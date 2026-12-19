import { memo, useEffect } from 'react';
import { Handle, Position, useUpdateNodeInternals, type NodeProps } from '@xyflow/react';
import type { FlowchartFlowNode, FlowchartShape } from '../../types/architecture';

export const FLOWCHART_SHAPES: Array<{ id: FlowchartShape; label: string }> = [
  { id: 'start-end', label: 'Inicio / Fin' },
  { id: 'process', label: 'Proceso' },
  { id: 'decision', label: 'Decisión' },
  { id: 'io', label: 'Entrada / Salida' },
  { id: 'subroutine', label: 'Subproceso' },
  { id: 'document', label: 'Documento' },
  { id: 'delay', label: 'Espera / Delay' },
  { id: 'connector', label: 'Conector' },
];

export const FlowchartNode = memo(function FlowchartNode({
  id,
  data,
  selected,
}: NodeProps<FlowchartFlowNode>) {
  const updateNodeInternals = useUpdateNodeInternals();
  const shape = data.shape ?? 'process';
  const accent = data.color || '#2563eb';
  const strokeColor = selected ? '#2563eb' : accent;

  useEffect(() => {
    updateNodeInternals(id);
  }, [id, shape, updateNodeInternals]);

  const handleClass =
    'nodrag nopan !h-3 !w-3 !rounded-full !border !border-neutral-400 dark:!border-neutral-500 !bg-white dark:!bg-neutral-900 group-hover:!border-blue-600 hover:!bg-blue-600 hover:!border-blue-600 hover:!scale-125 after:content-[""] after:absolute after:-inset-2';

  const dimensions =
    shape === 'decision'
      ? { w: 154, h: 106 }
      : shape === 'connector'
      ? { w: 72, h: 72 }
      : shape === 'start-end'
      ? { w: 164, h: 64 }
      : { w: 176, h: 76 };

  return (
    <div
      style={{ width: dimensions.w, height: dimensions.h }}
      className="group relative flex items-center justify-center select-none"
    >
      <Handle id="top" type="source" position={Position.Top} className={handleClass} />
      <Handle id="right" type="source" position={Position.Right} className={handleClass} />
      <Handle id="bottom" type="source" position={Position.Bottom} className={handleClass} />
      <Handle id="left" type="source" position={Position.Left} className={handleClass} />

      <svg
        viewBox={`0 0 ${dimensions.w} ${dimensions.h}`}
        // El relleno va por currentColor: al exportar solo se copian los estilos del <svg>, no
        // los de sus hijos, y con clases fill-* las figuras salían negras.
        className="absolute inset-0 h-full w-full overflow-visible pointer-events-none text-white dark:text-neutral-900"
        aria-hidden="true"
      >
        {shape === 'start-end' && (
          <rect
            x="1.5"
            y="1.5"
            width={dimensions.w - 3}
            height={dimensions.h - 3}
            rx={(dimensions.h - 3) / 2}
            fill="currentColor"
            stroke={strokeColor}
            strokeWidth={selected ? 2 : 1.5}
          />
        )}

        {shape === 'process' && (
          <rect
            x="1.5"
            y="1.5"
            width={dimensions.w - 3}
            height={dimensions.h - 3}
            rx="6"
            fill="currentColor"
            stroke={strokeColor}
            strokeWidth={selected ? 2 : 1.5}
          />
        )}

        {shape === 'decision' && (
          <polygon
            points={`${dimensions.w / 2},2 ${dimensions.w - 2},${dimensions.h / 2} ${
              dimensions.w / 2
            },${dimensions.h - 2} 2,${dimensions.h / 2}`}
            fill="currentColor"
            stroke={strokeColor}
            strokeWidth={selected ? 2 : 1.5}
            strokeLinejoin="round"
          />
        )}

        {shape === 'io' && (
          <polygon
            points={`20,2 ${dimensions.w - 2},2 ${dimensions.w - 20},${dimensions.h - 2} 2,${
              dimensions.h - 2
            }`}
            fill="currentColor"
            stroke={strokeColor}
            strokeWidth={selected ? 2 : 1.5}
            strokeLinejoin="round"
          />
        )}

        {shape === 'subroutine' && (
          <>
            <rect
              x="1.5"
              y="1.5"
              width={dimensions.w - 3}
              height={dimensions.h - 3}
              rx="4"
              fill="currentColor"
              stroke={strokeColor}
              strokeWidth={selected ? 2 : 1.5}
            />
            <line
              x1="14"
              y1="1.5"
              x2="14"
              y2={dimensions.h - 1.5}
              stroke={strokeColor}
              strokeWidth={1.25}
            />
            <line
              x1={dimensions.w - 14}
              y1="1.5"
              x2={dimensions.w - 14}
              y2={dimensions.h - 1.5}
              stroke={strokeColor}
              strokeWidth={1.25}
            />
          </>
        )}

        {shape === 'document' && (
          <path
            d={`M 2,2 L ${dimensions.w - 2},2 L ${dimensions.w - 2},${dimensions.h - 12} Q ${
              dimensions.w * 0.75
            },${dimensions.h - 22} ${dimensions.w * 0.5},${dimensions.h - 10} T 2,${
              dimensions.h - 10
            } Z`}
            fill="currentColor"
            stroke={strokeColor}
            strokeWidth={selected ? 2 : 1.5}
            strokeLinejoin="round"
          />
        )}

        {shape === 'delay' && (
          <path
            d={`M 2,2 L ${dimensions.w - 34},2 A 34,${(dimensions.h - 4) / 2} 0 0 1 ${
              dimensions.w - 34
            },${dimensions.h - 2} L 2,${dimensions.h - 2} Z`}
            fill="currentColor"
            stroke={strokeColor}
            strokeWidth={selected ? 2 : 1.5}
            strokeLinejoin="round"
          />
        )}

        {shape === 'connector' && (
          <circle
            cx={dimensions.w / 2}
            cy={dimensions.h / 2}
            r={dimensions.w / 2 - 2}
            fill="currentColor"
            stroke={strokeColor}
            strokeWidth={selected ? 2 : 1.5}
          />
        )}
      </svg>

      <div
        className={`relative z-10 flex flex-col items-center justify-center text-center ${
          shape === 'decision'
            ? 'px-7 max-w-[120px]'
            : shape === 'io'
            ? 'px-6'
            : shape === 'subroutine'
            ? 'px-5'
            : shape === 'connector'
            ? 'px-2'
            : 'px-4'
        }`}
      >
        <span className="text-xs font-semibold leading-tight text-neutral-900 dark:text-neutral-100 line-clamp-2">
          {data.label}
        </span>
        {data.subtitle && shape !== 'connector' && (
          <span className="mt-0.5 text-[10px] leading-tight text-neutral-500 dark:text-neutral-400 line-clamp-1">
            {data.subtitle}
          </span>
        )}
      </div>
    </div>
  );
});
