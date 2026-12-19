import { getViewportForBounds, type Rect } from '@xyflow/react';
import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import { toCanvas, toSvg } from 'html-to-image';
import type { AppEdge, AppNode, FlowSpeed } from '../types/architecture';

export type ExportCaptureMode = 'full' | 'viewport';

function sanitizeMermaidId(id: string): string {
  const clean = id.replace(/[^a-zA-Z0-9_]/g, '_');
  // "end" es palabra reservada en Mermaid y rompe el diagrama si se usa como id.
  return /^end$/i.test(clean) ? `${clean}_` : clean;
}

function escapeMermaidText(text: string): string {
  return text.replace(/"/g, "'").replace(/\n/g, ' ');
}

/**
 * Generates clean Mermaid flowchart syntax from the current diagram,
 * preserving containers/groups as subgraphs and directional/bidirectional arrows.
 */
export function generateMermaidCode(nodes: AppNode[], edges: AppEdge[]): string {
  const lines: string[] = ['flowchart LR'];
  const groups = nodes.filter((n) => n.type === 'groupNode');
  const topLeafNodes = nodes.filter((n) => n.type !== 'groupNode' && !n.parentId);
  const childrenByParent = new Map<string, AppNode[]>();

  for (const node of nodes) {
    if (node.parentId) {
      const list = childrenByParent.get(node.parentId) ?? [];
      list.push(node);
      childrenByParent.set(node.parentId, list);
    }
  }

  const formatNodeLine = (node: AppNode, indent = '  ') => {
    const nid = sanitizeMermaidId(node.id);
    const label = escapeMermaidText(String(node.data.label ?? node.id));
    const sub = node.data.subtitle ? ` (${escapeMermaidText(String(node.data.subtitle))})` : '';
    const full = `${label}${sub}`;

    if (node.type === 'flowchartNode') {
      switch (node.data.shape) {
        case 'start-end':
          return `${indent}${nid}(["${full}"])`;
        case 'decision':
          return `${indent}${nid}{"${full}"}`;
        case 'io':
          return `${indent}${nid}[/"${full}"/]`;
        case 'subroutine':
          return `${indent}${nid}[["${full}"]]`;
        case 'connector':
          return `${indent}${nid}(("${full}"))`;
        default:
          return `${indent}${nid}["${full}"]`;
      }
    }

    return `${indent}${nid}["${full}"]`;
  };

  for (const node of topLeafNodes) {
    lines.push(formatNodeLine(node));
  }

  for (const group of groups) {
    const gid = sanitizeMermaidId(group.id);
    const gLabel = escapeMermaidText(String(group.data.label ?? 'Módulo'));
    lines.push(`  subgraph ${gid}["${gLabel}"]`);
    const children = childrenByParent.get(group.id) ?? [];
    for (const child of children) {
      lines.push(formatNodeLine(child, '    '));
    }
    lines.push('  end');
  }

  for (const edge of edges) {
    const src = sanitizeMermaidId(edge.source);
    const tgt = sanitizeMermaidId(edge.target);
    const dir = edge.data?.direction ?? 'forward';
    const fwdLabel = edge.data?.label?.trim();
    const retLabel = edge.data?.returnLabel?.trim();
    const rawLabel =
      dir === 'bidirectional' && fwdLabel && retLabel && retLabel !== fwdLabel
        ? `${fwdLabel} / ${retLabel}`
        : fwdLabel || retLabel;
    const labelSegment = rawLabel ? `|"${escapeMermaidText(rawLabel)}"|` : '';

    if (dir === 'bidirectional') {
      lines.push(`  ${src} <-->${labelSegment} ${tgt}`);
    } else if (dir === 'backward') {
      lines.push(`  ${tgt} -->${labelSegment} ${src}`);
    } else if (dir === 'none') {
      lines.push(`  ${src} ---${labelSegment} ${tgt}`);
    } else {
      lines.push(`  ${src} -->${labelSegment} ${tgt}`);
    }
  }

  return lines.join('\n');
}

/** Convierte un nombre de proyecto en nombre de archivo ("Básica" → "basica"). */
export function slugifyFilename(name: string, fallback: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || fallback
  );
}

/** Copia texto al portapapeles, con respaldo para contextos sin navigator.clipboard. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    console.warn('Fallo en navigator.clipboard; usando respaldo:', err);
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(area);
    return copied;
  }
}

export function triggerDownload(urlOrBlob: string | Blob, filename: string): void {
  const link = document.createElement('a');
  if (typeof urlOrBlob === 'string') {
    link.href = urlOrBlob;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  const objectUrl = URL.createObjectURL(urlOrBlob);
  link.href = objectUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/png' | 'image/jpeg',
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('El navegador no pudo generar el archivo de imagen.'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

function svgDataUrlToBlob(dataUrl: string): Blob {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    throw new Error('No se pudo generar el contenido SVG vectorial.');
  }
  const header = dataUrl.slice(0, commaIdx);
  const body = dataUrl.slice(commaIdx + 1);
  if (header.includes(';base64')) {
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: 'image/svg+xml;charset=utf-8' });
  }
  return new Blob([decodeURIComponent(body)], { type: 'image/svg+xml;charset=utf-8' });
}

function buildFilter() {
  return (node: HTMLElement) => {
    if (!node.classList) return true;
    return (
      !node.classList.contains('react-flow__controls') &&
      !node.classList.contains('react-flow__minimap') &&
      !node.classList.contains('react-flow__panel') &&
      !node.classList.contains('schemal-hud')
    );
  };
}

function computeFullExportViewport(bounds: Rect, maxDimension = 2800) {
  const safeBounds: Rect = {
    x: bounds.x,
    y: bounds.y,
    width: Math.max(200, bounds.width),
    height: Math.max(150, bounds.height),
  };

  const padding = 64;
  let exportWidth = Math.max(640, Math.ceil(safeBounds.width + padding * 2));
  let exportHeight = Math.max(420, Math.ceil(safeBounds.height + padding * 2));

  if (exportWidth > maxDimension || exportHeight > maxDimension) {
    const scale = Math.min(maxDimension / exportWidth, maxDimension / exportHeight);
    exportWidth = Math.max(480, Math.round(exportWidth * scale));
    exportHeight = Math.max(320, Math.round(exportHeight * scale));
  }

  const viewport = getViewportForBounds(
    safeBounds,
    exportWidth,
    exportHeight,
    0.1,
    2,
    0.06
  );

  return { exportWidth, exportHeight, viewport };
}

export async function exportStaticDiagram(options: {
  wrapperElement: HTMLElement;
  viewportElement: HTMLElement;
  bounds: Rect;
  captureMode?: ExportCaptureMode;
  format: 'png' | 'jpeg' | 'svg';
  backgroundColor: string;
  filename: string;
}): Promise<void> {
  const {
    wrapperElement,
    viewportElement,
    bounds,
    captureMode = 'full',
    format,
    backgroundColor,
    filename,
  } = options;

  wrapperElement.classList.add('schemal-exporting');
  try {
    let targetEl = wrapperElement;
    let exportOptions: Parameters<typeof toCanvas>[1] = {
      backgroundColor,
      pixelRatio: 2,
      filter: buildFilter(),
      cacheBust: true,
    };

    if (captureMode === 'full' && bounds.width > 0 && bounds.height > 0) {
      const { exportWidth, exportHeight, viewport } = computeFullExportViewport(bounds, 2400);
      const maxDim = Math.max(exportWidth, exportHeight);
      const pixelRatio = maxDim > 1800 ? 1.35 : maxDim > 1200 ? 1.65 : 2;
      targetEl = viewportElement;
      exportOptions = {
        backgroundColor,
        width: exportWidth,
        height: exportHeight,
        pixelRatio,
        filter: buildFilter(),
        cacheBust: true,
        style: {
          width: `${exportWidth}px`,
          height: `${exportHeight}px`,
          transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
        },
      };
    }

    if (format === 'svg') {
      const svgDataUrl = await toSvg(targetEl, exportOptions);
      const blob = svgDataUrlToBlob(svgDataUrl);
      triggerDownload(blob, filename);
    } else {
      const canvas = await toCanvas(targetEl, exportOptions);
      if (canvas.width <= 0 || canvas.height <= 0) {
        throw new Error('El área de exportación resultó vacía.');
      }
      const blob =
        format === 'jpeg'
          ? await canvasToBlob(canvas, 'image/jpeg', 0.94)
          : await canvasToBlob(canvas, 'image/png');
      triggerDownload(blob, filename);
    }
  } finally {
    wrapperElement.classList.remove('schemal-exporting');
  }
}

interface SampledEdgePath {
  edgeId: string;
  length: number;
  pathEl: SVGPathElement;
  mapPoint: (pt: DOMPoint) => { cx: number; cy: number };
}

function getCyclesForSpeed(speed: FlowSpeed | undefined): number {
  if (speed === 'fast') return 3;
  if (speed === 'slow') return 1;
  return 2;
}

/**
 * Captures the static base of the diagram (either the full bounds or current viewport),
 * samples all live SVG edge paths, renders animated directional/bidirectional data-flow
 * particles frame by frame, and encodes a seamless looping GIF via gifenc.
 */
export async function exportAnimatedGif(options: {
  wrapperElement: HTMLElement;
  viewportElement: HTMLElement;
  bounds: Rect;
  captureMode?: ExportCaptureMode;
  nodes?: AppNode[];
  edges: AppEdge[];
  backgroundColor: string;
  filename: string;
  fps?: number;
  durationMs?: number;
  onProgress?: (pct: number) => void;
}): Promise<void> {
  const {
    wrapperElement,
    viewportElement,
    bounds,
    captureMode = 'full',
    nodes = [],
    edges,
    backgroundColor,
    filename,
    fps = 18,
    durationMs = 2000,
    onProgress,
  } = options;

  wrapperElement.classList.add('schemal-exporting', 'schemal-hide-particles');
  onProgress?.(5);

  try {
    const isFull = captureMode === 'full' && bounds.width > 0 && bounds.height > 0;
    let baseCanvas: HTMLCanvasElement;
    let particleScale = 1;
    const sampledEdges: SampledEdgePath[] = [];
    const pathNodes = wrapperElement.querySelectorAll<SVGPathElement>('path[data-edge-id]');

    if (isFull) {
      const { exportWidth, exportHeight, viewport } = computeFullExportViewport(bounds, 1080);
      const pixelRatio = Math.max(exportWidth, exportHeight) > 900 ? 1 : 1.2;

      baseCanvas = await toCanvas(viewportElement, {
        backgroundColor,
        width: exportWidth,
        height: exportHeight,
        pixelRatio,
        filter: buildFilter(),
        cacheBust: true,
        style: {
          width: `${exportWidth}px`,
          height: `${exportHeight}px`,
          transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
        },
      });

      const canvasScaleX = baseCanvas.width / exportWidth;
      const canvasScaleY = baseCanvas.height / exportHeight;
      particleScale = Math.max(0.65, viewport.zoom * canvasScaleX);

      pathNodes.forEach((pathEl) => {
        const edgeId = pathEl.getAttribute('data-edge-id');
        if (!edgeId) return;
        let length = 0;
        try {
          length = pathEl.getTotalLength();
        } catch {
          return;
        }
        if (!Number.isFinite(length) || length <= 0) return;

        sampledEdges.push({
          edgeId,
          length,
          pathEl,
          mapPoint: (pt) => ({
            cx: (pt.x * viewport.zoom + viewport.x) * canvasScaleX,
            cy: (pt.y * viewport.zoom + viewport.y) * canvasScaleY,
          }),
        });
      });
    } else {
      const elemRect = wrapperElement.getBoundingClientRect();
      const maxWidth = 1280;
      const rawRatio = elemRect.width > maxWidth ? maxWidth / elemRect.width : 1.25;
      const pixelRatio = Math.max(0.75, Math.min(1.5, rawRatio));

      baseCanvas = await toCanvas(wrapperElement, {
        backgroundColor,
        pixelRatio,
        filter: buildFilter(),
        cacheBust: true,
      });

      const scaleX = baseCanvas.width / Math.max(1, elemRect.width);
      const scaleY = baseCanvas.height / Math.max(1, elemRect.height);
      particleScale = pixelRatio;

      pathNodes.forEach((pathEl) => {
        const edgeId = pathEl.getAttribute('data-edge-id');
        if (!edgeId) return;
        const ctm = pathEl.getScreenCTM();
        let length = 0;
        try {
          length = pathEl.getTotalLength();
        } catch {
          return;
        }
        if (!ctm || !Number.isFinite(length) || length <= 0) return;

        sampledEdges.push({
          edgeId,
          length,
          pathEl,
          mapPoint: (pt) => {
            const clientX = pt.x * ctm.a + pt.y * ctm.c + ctm.e;
            const clientY = pt.x * ctm.b + pt.y * ctm.d + ctm.f;
            return {
              cx: (clientX - elemRect.left) * scaleX,
              cy: (clientY - elemRect.top) * scaleY,
            };
          },
        });
      });
    }

    if (baseCanvas.width <= 0 || baseCanvas.height <= 0) {
      throw new Error('El área de exportación resultó vacía.');
    }

    onProgress?.(22);

    const width = baseCanvas.width;
    const height = baseCanvas.height;
    const edgeMap = new Map(edges.map((e) => [e.id, e]));
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));

    const frameCanvas = document.createElement('canvas');
    frameCanvas.width = width;
    frameCanvas.height = height;
    const ctx = frameCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('No se pudo inicializar el contexto 2D para exportar el GIF.');

    const totalFrames = Math.max(12, Math.round((durationMs / 1000) * fps));
    const frameDelay = Math.round(1000 / fps);
    const gif = GIFEncoder();

    const drawParticle = (
      sampled: SampledEdgePath,
      normalizedT: number,
      color: string,
      radius: number
    ) => {
      const dist = Math.max(0, Math.min(sampled.length, normalizedT * sampled.length));
      const pt = sampled.pathEl.getPointAtLength(dist);
      const { cx, cy } = sampled.mapPoint(pt);

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.9, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.28;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.98;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.9;
      ctx.fill();
      ctx.restore();
    };

    const particleOffsets = [0, 0.33, 0.66];

    for (let f = 0; f < totalFrames; f++) {
      const progress = f / totalFrames;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(baseCanvas, 0, 0);

      for (const sampled of sampledEdges) {
        const edge = edgeMap.get(sampled.edgeId);
        const dir = edge?.data?.direction ?? 'forward';
        if (dir === 'none') continue;

        const srcNode = edge ? nodeMap.get(edge.source) : undefined;
        const tgtNode = edge ? nodeMap.get(edge.target) : undefined;
        const srcHealth = srcNode?.type === 'techNode' ? srcNode.data.health : 'healthy';
        const tgtHealth = tgtNode?.type === 'techNode' ? tgtNode.data.health : 'healthy';
        if (srcHealth === 'down' || tgtHealth === 'down') continue;
        const isDegraded = srcHealth === 'warning' || tgtHealth === 'warning';

        const cycles = getCyclesForSpeed(isDegraded ? 'slow' : edge?.data?.speed);
        const primaryColor = isDegraded ? '#d97706' : edge?.data?.color ?? '#2563eb';
        const returnColor = isDegraded ? '#fbbf24' : edge?.data?.returnColor ?? '#525252';
        const radius = Math.max(3, 4.2 * particleScale);

        for (const offset of particleOffsets) {
          const t = (progress * cycles + offset) % 1;
          if (dir === 'forward' || dir === 'bidirectional') {
            drawParticle(sampled, t, primaryColor, radius);
          }
          if (dir === 'backward') {
            drawParticle(sampled, 1 - t, primaryColor, radius);
          } else if (dir === 'bidirectional') {
            drawParticle(sampled, 1 - ((t + 0.16) % 1), returnColor, radius);
          }
        }
      }

      const imageData = ctx.getImageData(0, 0, width, height);
      const palette = quantize(imageData.data, 256);
      const index = applyPalette(imageData.data, palette);
      gif.writeFrame(index, width, height, { palette, delay: frameDelay });

      const pct = 22 + Math.round(((f + 1) / totalFrames) * 73);
      onProgress?.(pct);

      if (f % 3 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    gif.finish();
    onProgress?.(98);
    const bytes = gif.bytes();
    const blob = new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
    triggerDownload(blob, filename);
    onProgress?.(100);
  } finally {
    wrapperElement.classList.remove('schemal-exporting', 'schemal-hide-particles');
  }
}
