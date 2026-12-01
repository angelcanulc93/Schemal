import type { EdgePathStyle, EdgeWaypoint } from '../types/architecture';

export interface SegmentMidpoint extends EdgeWaypoint {
  insertIndex: number;
}

function roundCoord(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Generates an SVG path string routing through user-defined waypoints.
 * Supports straight polylines, rounded corner polylines (smoothstep),
 * and Catmull-Rom smooth cubic splines (bezier).
 */
export function buildWaypointPath(
  source: EdgeWaypoint,
  waypoints: EdgeWaypoint[],
  target: EdgeWaypoint,
  pathType: EdgePathStyle
): string {
  const pts: EdgeWaypoint[] = [source, ...waypoints, target];
  if (pts.length < 2) return '';

  const p0 = pts[0];
  if (pathType === 'straight') {
    const rest = pts.slice(1).map((p) => `L ${roundCoord(p.x)} ${roundCoord(p.y)}`);
    return `M ${roundCoord(p0.x)} ${roundCoord(p0.y)} ${rest.join(' ')}`;
  }

  if (pathType === 'bezier') {
    let d = `M ${roundCoord(p0.x)} ${roundCoord(p0.y)}`;
    const tension = 1 / 6;
    for (let i = 0; i < pts.length - 1; i++) {
      const prev = i > 0 ? pts[i - 1] : pts[0];
      const curr = pts[i];
      const next = pts[i + 1];
      const after = i + 2 < pts.length ? pts[i + 2] : pts[pts.length - 1];

      const cp1x = curr.x + (next.x - prev.x) * tension;
      const cp1y = curr.y + (next.y - prev.y) * tension;
      const cp2x = next.x - (after.x - curr.x) * tension;
      const cp2y = next.y - (after.y - curr.y) * tension;

      d += ` C ${roundCoord(cp1x)} ${roundCoord(cp1y)} ${roundCoord(cp2x)} ${roundCoord(cp2y)} ${roundCoord(next.x)} ${roundCoord(next.y)}`;
    }
    return d;
  }

  // smoothstep: polyline with rounded corners at each interior waypoint
  let d = `M ${roundCoord(p0.x)} ${roundCoord(p0.y)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];

    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const len1 = Math.hypot(v1x, v1y);

    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len2 = Math.hypot(v2x, v2y);

    const radius = Math.min(12, len1 * 0.45, len2 * 0.45);
    if (radius < 1 || len1 === 0 || len2 === 0) {
      d += ` L ${roundCoord(curr.x)} ${roundCoord(curr.y)}`;
      continue;
    }

    const beforeX = curr.x - (v1x / len1) * radius;
    const beforeY = curr.y - (v1y / len1) * radius;
    const afterX = curr.x + (v2x / len2) * radius;
    const afterY = curr.y + (v2y / len2) * radius;

    d += ` L ${roundCoord(beforeX)} ${roundCoord(beforeY)} Q ${roundCoord(curr.x)} ${roundCoord(curr.y)} ${roundCoord(afterX)} ${roundCoord(afterY)}`;
  }

  const last = pts[pts.length - 1];
  d += ` L ${roundCoord(last.x)} ${roundCoord(last.y)}`;
  return d;
}

/**
 * Returns midpoints for every segment between [source, ...waypoints, target].
 * When waypoints is empty, returns an empty array so callers sample the SVG curve directly.
 */
export function getWaypointSegmentMidpoints(
  source: EdgeWaypoint,
  waypoints: EdgeWaypoint[],
  target: EdgeWaypoint
): SegmentMidpoint[] {
  if (waypoints.length === 0) return [];
  const pts: EdgeWaypoint[] = [source, ...waypoints, target];
  const midpoints: SegmentMidpoint[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    midpoints.push({
      x: roundCoord((pts[i].x + pts[i + 1].x) / 2),
      y: roundCoord((pts[i].y + pts[i + 1].y) / 2),
      insertIndex: i,
    });
  }
  return midpoints;
}

/**
 * Gently snaps a dragged waypoint to align horizontally or vertically with adjacent points
 * within the given threshold in flow-space pixels.
 */
export function snapWaypointPosition(
  point: EdgeWaypoint,
  prev: EdgeWaypoint,
  next: EdgeWaypoint,
  threshold = 6
): EdgeWaypoint {
  let x = point.x;
  let y = point.y;

  if (Math.abs(x - prev.x) <= threshold) {
    x = prev.x;
  } else if (Math.abs(x - next.x) <= threshold) {
    x = next.x;
  }

  if (Math.abs(y - prev.y) <= threshold) {
    y = prev.y;
  } else if (Math.abs(y - next.y) <= threshold) {
    y = next.y;
  }

  return { x: Math.round(x), y: Math.round(y) };
}

/**
 * Safely samples an SVGPathElement at normalized fraction t (0..1).
 */
export function sampleSvgPathAt(
  pathEl: SVGPathElement | null,
  t: number,
  fallback: EdgeWaypoint
): EdgeWaypoint {
  if (!pathEl || typeof pathEl.getTotalLength !== 'function') {
    return fallback;
  }
  const clamped = Math.max(0, Math.min(1, t));
  try {
    const total = pathEl.getTotalLength();
    if (!Number.isFinite(total) || total <= 0) {
      return fallback;
    }
    const pt = pathEl.getPointAtLength(total * clamped);
    return { x: pt.x, y: pt.y };
  } catch (err) {
    console.warn('No se pudo muestrear la ruta SVG:', err);
    return fallback;
  }
}
