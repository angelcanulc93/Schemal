import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
  useReactFlow,
  useStore,
  type ReactFlowState,
  type EdgeProps,
} from '@xyflow/react';
import { ArrowLeftRight, ArrowRight, Ban } from 'lucide-react';
import type { AppEdge, AppNode, EdgeWaypoint, FlowSpeed, NodeHealth } from '../../types/architecture';
import { useEdgeEditing } from '../../context/EdgeEditingContext';
import {
  buildWaypointPath,
  getWaypointSegmentMidpoints,
  sampleSvgPathAt,
  snapWaypointPosition,
  type SegmentMidpoint,
} from '../../utils/edgePath';

const EMPTY_WAYPOINTS: EdgeWaypoint[] = [];

function pointsDiffer(a: EdgeWaypoint, b: EdgeWaypoint): boolean {
  return Math.abs(a.x - b.x) > 0.1 || Math.abs(a.y - b.y) > 0.1;
}

function handlesEqual(a: SegmentMidpoint[], b: SegmentMidpoint[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].insertIndex !== b[i].insertIndex || pointsDiffer(a[i], b[i])) {
      return false;
    }
  }
  return true;
}

function getDurationValue(speed: FlowSpeed | undefined, multiplier = 1): number {
  const base = speed === 'fast' ? 1.15 : speed === 'slow' ? 3.2 : 2.0;
  return Math.max(0.45, base / Math.max(0.25, multiplier));
}

function getNodeHealth(state: ReactFlowState, nodeId: string): NodeHealth {
  const node = state.nodeLookup.get(nodeId) as AppNode | undefined;
  return node?.type === 'techNode' ? node.data.health : 'healthy';
}

export const AnimatedFlowEdge = memo(function AnimatedFlowEdge({
  id,
  source,
  target,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  style,
  selected,
}: EdgeProps<AppEdge>) {
  // Suscribirse solo a la salud de los extremos: con useNodes() cada arista se
  // volvía a renderizar al mover cualquier nodo del diagrama.
  const sourceHealth = useStore((s) => getNodeHealth(s, source));
  const targetHealth = useStore((s) => getNodeHealth(s, target));
  const { screenToFlowPosition } = useReactFlow();
  const {
    previewWaypoints,
    beginEdgeHistory,
    commitEdgeHistory,
    removeWaypoint,
    selectEdge,
    canEditWaypoints,
  } = useEdgeEditing();

  const pathRef = useRef<SVGPathElement | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.();
    };
  }, []);

  const isBlocked = sourceHealth === 'down' || targetHealth === 'down';
  const isDegraded = !isBlocked && (sourceHealth === 'warning' || targetHealth === 'warning');

  const pathType = data?.pathType ?? 'smoothstep';
  const direction = data?.direction ?? 'forward';
  const waypoints = data?.waypoints ?? EMPTY_WAYPOINTS;
  const hasWaypoints = waypoints.length > 0;
  const pathOffset = data?.pathOffset ?? 20;
  const labelPosition = data?.labelPosition ?? 0.5;

  const baseColor = isBlocked ? '#e11d48' : isDegraded ? '#d97706' : data?.color ?? '#2563eb';
  const returnColor = isBlocked
    ? '#fb7185'
    : isDegraded
    ? '#fbbf24'
    : data?.returnColor ?? '#525252';

  const isSimulationPaused = Boolean((data as Record<string, unknown> | undefined)?.paused);
  const speedMultiplier = Number((data as Record<string, unknown> | undefined)?.speedMultiplier ?? 1);

  const pathParams = {
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  };

  const [autoPath, autoLabelX, autoLabelY] =
    pathType === 'bezier'
      ? getBezierPath(pathParams)
      : pathType === 'straight'
      ? getStraightPath(pathParams)
      : getSmoothStepPath({ ...pathParams, borderRadius: 8, offset: pathOffset });

  const edgePath = hasWaypoints
    ? buildWaypointPath({ x: sourceX, y: sourceY }, waypoints, { x: targetX, y: targetY }, pathType)
    : autoPath;

  const [sampledLabelPos, setSampledLabelPos] = useState<{ x: number; y: number }>({
    x: autoLabelX,
    y: autoLabelY,
  });
  const [addHandles, setAddHandles] = useState<SegmentMidpoint[]>([]);

  useLayoutEffect(() => {
    const el = pathRef.current;
    if (hasWaypoints || Math.abs(labelPosition - 0.5) > 0.001) {
      const nextLabelPos = sampleSvgPathAt(el, labelPosition, {
        x: (sourceX + targetX) / 2,
        y: (sourceY + targetY) / 2,
      });
      setSampledLabelPos((prev) => (pointsDiffer(prev, nextLabelPos) ? nextLabelPos : prev));
    }

    if (!selected || !canEditWaypoints) {
      setAddHandles((prev) => (prev.length === 0 ? prev : []));
      return;
    }

    const nextHandles: SegmentMidpoint[] = hasWaypoints
      ? getWaypointSegmentMidpoints({ x: sourceX, y: sourceY }, waypoints, { x: targetX, y: targetY })
      : [
          {
            ...sampleSvgPathAt(el, 0.25, {
              x: sourceX + (targetX - sourceX) * 0.25,
              y: sourceY + (targetY - sourceY) * 0.25,
            }),
            insertIndex: 0,
          },
          {
            ...sampleSvgPathAt(el, 0.75, {
              x: sourceX + (targetX - sourceX) * 0.75,
              y: sourceY + (targetY - sourceY) * 0.75,
            }),
            insertIndex: 0,
          },
        ];

    setAddHandles((prev) => (handlesEqual(prev, nextHandles) ? prev : nextHandles));
  }, [
    canEditWaypoints,
    edgePath,
    hasWaypoints,
    labelPosition,
    selected,
    sourceX,
    sourceY,
    targetX,
    targetY,
    waypoints,
  ]);

  const startWaypointDrag = useCallback(
    (
      e: React.PointerEvent<SVGGElement>,
      initialWaypoints: EdgeWaypoint[],
      dragIndex: number,
      insertedNewPoint: boolean
    ) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();

      beginEdgeHistory();
      let workingWaypoints = [...initialWaypoints];
      const startClient = { x: e.clientX, y: e.clientY };
      let hasMoved = insertedNewPoint;

      if (insertedNewPoint) {
        previewWaypoints(id, workingWaypoints);
      }

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const flowPos = screenToFlowPosition({
          x: moveEvent.clientX,
          y: moveEvent.clientY,
        });
        const prevPt =
          dragIndex === 0 ? { x: sourceX, y: sourceY } : workingWaypoints[dragIndex - 1];
        const nextPt =
          dragIndex === workingWaypoints.length - 1
            ? { x: targetX, y: targetY }
            : workingWaypoints[dragIndex + 1];

        const nextPos = moveEvent.shiftKey
          ? { x: Math.round(flowPos.x), y: Math.round(flowPos.y) }
          : snapWaypointPosition(flowPos, prevPt, nextPt);

        workingWaypoints = workingWaypoints.map((wp, idx) => (idx === dragIndex ? nextPos : wp));
        if (Math.hypot(moveEvent.clientX - startClient.x, moveEvent.clientY - startClient.y) > 2) {
          hasMoved = true;
        }
        previewWaypoints(id, workingWaypoints);
      };

      const finishDrag = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', finishDrag);
        window.removeEventListener('pointercancel', finishDrag);
        dragCleanupRef.current = null;
        commitEdgeHistory(hasMoved);
      };

      dragCleanupRef.current?.();
      dragCleanupRef.current = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', finishDrag);
        window.removeEventListener('pointercancel', finishDrag);
      };

      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', finishDrag);
      window.addEventListener('pointercancel', finishDrag);
    },
    [
      beginEdgeHistory,
      commitEdgeHistory,
      id,
      previewWaypoints,
      screenToFlowPosition,
      sourceX,
      sourceY,
      targetX,
      targetY,
    ]
  );

  const labelX =
    hasWaypoints || Math.abs(labelPosition - 0.5) > 0.001 ? sampledLabelPos.x : autoLabelX;
  const labelY =
    hasWaypoints || Math.abs(labelPosition - 0.5) > 0.001 ? sampledLabelPos.y : autoLabelY;

  const pathId = `schemal-path-${id}`;
  const markerEndId = `schemal-arrow-end-${id}`;
  const markerStartId = `schemal-arrow-start-${id}`;

  const showForwardArrow = direction === 'forward' || direction === 'bidirectional';
  const showBackwardArrow = direction === 'backward' || direction === 'bidirectional';

  const effectiveSpeed: FlowSpeed = isDegraded ? 'slow' : data?.speed ?? 'normal';
  const durationSec = getDurationValue(effectiveSpeed, speedMultiplier);
  const duration = `${durationSec.toFixed(2)}s`;
  const particleOffsets = [
    '0s',
    `-${(durationSec / 3).toFixed(2)}s`,
    `-${((durationSec * 2) / 3).toFixed(2)}s`,
  ];
  const edgeOpacity = typeof style?.opacity === 'number' ? style.opacity : 1;

  return (
    <>
      <defs>
        <marker
          id={markerEndId}
          viewBox="0 0 12 12"
          refX="10"
          refY="6"
          markerWidth="6.5"
          markerHeight="6.5"
          orient="auto-start-reverse"
        >
          <path d="M 1 2 L 10 6 L 1 10 z" fill={baseColor} fillOpacity={edgeOpacity} />
        </marker>
        <marker
          id={markerStartId}
          viewBox="0 0 12 12"
          refX="10"
          refY="6"
          markerWidth="6.5"
          markerHeight="6.5"
          orient="auto-start-reverse"
        >
          <path
            d="M 1 2 L 10 6 L 1 10 z"
            fill={direction === 'bidirectional' ? returnColor : baseColor}
            fillOpacity={edgeOpacity}
          />
        </marker>
      </defs>

      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={showForwardArrow ? `url(#${markerEndId})` : undefined}
        markerStart={showBackwardArrow ? `url(#${markerStartId})` : undefined}
        style={{
          stroke: baseColor,
          strokeWidth: selected ? 2.5 : 1.75,
          strokeDasharray: isBlocked || data?.dashed ? '5 4' : undefined,
          opacity: (selected ? 1 : 0.85) * edgeOpacity,
        }}
      />

      {/* Hidden reference path used by SVG animateMotion, label sampling, and GIF canvas sampler */}
      <path
        ref={pathRef}
        id={pathId}
        data-edge-id={id}
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={1}
      />

      {/* Animated particles along the edge */}
      {!isSimulationPaused && !isBlocked && direction !== 'none' && (
        <g className="schemal-flow-particle pointer-events-none" opacity={edgeOpacity}>
          {(direction === 'forward' || direction === 'bidirectional') &&
            particleOffsets.map((beginOffset, idx) => (
              <circle
                key={`fwd-${idx}-${duration}`}
                r={selected ? 3.8 : 3.2}
                fill={baseColor}
                stroke="#ffffff"
                strokeWidth={1}
              >
                <animateMotion
                  dur={duration}
                  begin={beginOffset}
                  repeatCount="indefinite"
                  keyPoints="0;1"
                  keyTimes="0;1"
                  calcMode="linear"
                >
                  <mpath href={`#${pathId}`} />
                </animateMotion>
              </circle>
            ))}

          {(direction === 'backward' || direction === 'bidirectional') &&
            particleOffsets.map((beginOffset, idx) => (
              <circle
                key={`bwd-${idx}-${duration}`}
                r={selected ? 3.8 : 3.2}
                fill={direction === 'bidirectional' ? returnColor : baseColor}
                stroke="#ffffff"
                strokeWidth={1}
              >
                <animateMotion
                  dur={duration}
                  begin={beginOffset}
                  repeatCount="indefinite"
                  keyPoints="1;0"
                  keyTimes="0;1"
                  calcMode="linear"
                >
                  <mpath href={`#${pathId}`} />
                </animateMotion>
              </circle>
            ))}
        </g>
      )}

      {/* Interactive bend-point controls when selected */}
      {selected && canEditWaypoints && (
        <g className="nodrag nopan" onClick={(e) => e.stopPropagation()}>
          {addHandles.map((handle, idx) => (
            <g
              key={`add-${idx}-${handle.insertIndex}`}
              transform={`translate(${handle.x}, ${handle.y})`}
              className="nodrag nopan cursor-copy"
              style={{ pointerEvents: 'all' }}
              onPointerDown={(e) => {
                const newWp = { x: Math.round(handle.x), y: Math.round(handle.y) };
                const updated = [...waypoints];
                updated.splice(handle.insertIndex, 0, newWp);
                startWaypointDrag(e, updated, handle.insertIndex, true);
              }}
            >
              <title>Arrastra o haz clic para añadir un punto de quiebre</title>
              <circle r={11} fill="transparent" />
              <circle
                r={5.5}
                fill="#ffffff"
                stroke="#2563eb"
                strokeWidth={1.5}
                className="dark:fill-neutral-900"
              />
              <line x1={-2.5} y1={0} x2={2.5} y2={0} stroke="#2563eb" strokeWidth={1.3} />
              <line x1={0} y1={-2.5} x2={0} y2={2.5} stroke="#2563eb" strokeWidth={1.3} />
            </g>
          ))}

          {waypoints.map((wp, idx) => (
            <g
              key={`wp-${idx}`}
              transform={`translate(${wp.x}, ${wp.y})`}
              className="nodrag nopan cursor-grab active:cursor-grabbing"
              style={{ pointerEvents: 'all' }}
              onPointerDown={(e) => startWaypointDrag(e, waypoints, idx, false)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                removeWaypoint(id, idx);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                removeWaypoint(id, idx);
              }}
            >
              <title>
                Arrastra para ajustar ruta (Shift = libre) · Doble clic o clic derecho para quitar
              </title>
              <circle r={12} fill="transparent" />
              <circle r={5.5} fill="#2563eb" stroke="#ffffff" strokeWidth={1.75} />
            </g>
          ))}
        </g>
      )}

      {(data?.label || data?.returnLabel || isBlocked) && (
        <EdgeLabelRenderer>
          <div
            onClick={(e) => {
              e.stopPropagation();
              selectEdge(id);
            }}
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
              opacity: edgeOpacity,
            }}
            className="nodrag nopan cursor-pointer flex flex-col items-center gap-1"
          >
            {isBlocked ? (
              <div className="flex items-center gap-1 rounded border border-rose-500 bg-rose-50 dark:bg-rose-950 px-1.5 py-0.5 font-mono text-[10px] font-medium text-rose-700 dark:text-rose-200">
                <Ban className="h-2.5 w-2.5 text-rose-500" />
                <span>Sin conexión</span>
              </div>
            ) : direction === 'bidirectional' &&
              data?.returnLabel &&
              data.returnLabel.trim().length > 0 &&
              data.returnLabel.trim() !== (data.label ?? '').trim() ? (
              <>
                {data.label && data.label.trim().length > 0 && (
                  <div
                    className={`flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium whitespace-nowrap transition-colors ${
                      selected
                        ? 'border-blue-600 bg-blue-50 dark:bg-neutral-900 text-blue-700 dark:text-blue-400'
                        : 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: baseColor }}
                    />
                    <ArrowRight className="h-2.5 w-2.5 text-neutral-400" />
                    <span>{data.label}</span>
                  </div>
                )}
                <div
                  className={`flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium whitespace-nowrap transition-colors ${
                    selected
                      ? 'border-blue-600 bg-blue-50 dark:bg-neutral-900 text-blue-700 dark:text-blue-400'
                      : 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: returnColor }}
                  />
                  <ArrowRight className="h-2.5 w-2.5 rotate-180 text-neutral-400" />
                  <span>{data.returnLabel}</span>
                </div>
              </>
            ) : (
              <div
                className={`flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium whitespace-nowrap transition-colors ${
                  selected
                    ? 'border-blue-600 bg-blue-50 dark:bg-neutral-900 text-blue-700 dark:text-blue-400'
                    : 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300'
                }`}
              >
                {direction === 'bidirectional' && (
                  <ArrowLeftRight className="h-2.5 w-2.5 text-neutral-400" />
                )}
                {direction === 'forward' && <ArrowRight className="h-2.5 w-2.5 text-neutral-400" />}
                {direction === 'backward' && (
                  <ArrowRight className="h-2.5 w-2.5 rotate-180 text-neutral-400" />
                )}
                <span>{data?.label || data?.returnLabel}</span>
              </div>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});
