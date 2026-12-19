import { CATALOG_ITEMS } from '../data/catalog';
import type {
  AppEdge,
  AppNode,
  ArchProject,
  CatalogItem,
  EdgePathStyle,
  FlowDirection,
  FlowSpeed,
  IconKind,
  ModuleCategory,
  NodeHealth,
} from '../types/architecture';
import { applyAutoLayout, type LayoutDirection } from './layout';
import { parseProjectJson } from './persistence';
import { analyzeSolutionFiles } from './solutionAnalyzer';

export interface BlueprintZone {
  id: string;
  label: string;
  subtitle?: string;
  color?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export type BlueprintSide = 'top' | 'right' | 'bottom' | 'left';

export interface BlueprintApp {
  id: string;
  tech: string;
  label?: string;
  subtitle?: string;
  port?: string;
  zone?: string;
  color?: string;
  health?: NodeHealth;
  notes?: string;
  /** Icono propio; solo hace falta cuando no es el que el catálogo asigna a `tech`. */
  icon?: string;
  iconKind?: IconKind;
  category?: ModuleCategory;
  /** Posición en el lienzo (relativa a la zona, si tiene). Sin ella se ordena automáticamente. */
  x?: number;
  y?: number;
}

export interface BlueprintConnection {
  from: string;
  to: string;
  fromSide?: BlueprintSide;
  toSide?: BlueprintSide;
  protocol?: string;
  returnProtocol?: string;
  direction?: FlowDirection;
  speed?: FlowSpeed;
  color?: string;
  returnColor?: string;
  dashed?: boolean;
  pathType?: EdgePathStyle;
  waypoints?: Array<{ x: number; y: number }>;
  pathOffset?: number;
  labelPosition?: number;
}

export interface ArchitectureBlueprint {
  name: string;
  description?: string;
  layout?: LayoutDirection;
  zones?: BlueprintZone[];
  apps: BlueprintApp[];
  connections?: BlueprintConnection[];
}

const TECH_ALIASES: Record<string, string> = {
  react: 'react',
  'react-dom': 'react',
  next: 'nextjs',
  nextjs: 'nextjs',
  vue: 'vue',
  nuxt: 'vue',
  angular: 'angular',
  svelte: 'svelte',
  vite: 'vite',
  tailwind: 'tailwind',
  tailwindcss: 'tailwind',
  node: 'nodejs',
  nodejs: 'nodejs',
  nest: 'nestjs',
  nestjs: 'nestjs',
  '@nestjs/core': 'nestjs',
  express: 'express',
  fastapi: 'fastapi',
  django: 'django',
  go: 'go',
  golang: 'go',
  spring: 'springboot',
  springboot: 'springboot',
  dotnet: 'dotnet',
  '.net': 'dotnet',
  aspnet: 'dotnet',
  'asp.net': 'dotnet',
  csharp: 'dotnet',
  'c#': 'dotnet',
  'dotnet-framework': 'dotnet-framework',
  wcf: 'dotnet-framework',
  asmx: 'dotnet-framework',
  php: 'php',
  laravel: 'laravel',
  symfony: 'symfony',
  rails: 'rails',
  ruby: 'rails',
  java: 'java',
  jee: 'java',
  tomcat: 'tomcat',
  jquery: 'jquery-legacy',
  apache: 'apache-http',
  httpd: 'apache-http',
  iis: 'iis',
  soap: 'soap-xml',
  wsdl: 'soap-xml',
  xml: 'soap-xml',
  esb: 'soap-xml',
  mainframe: 'mainframe-db2',
  db2: 'mainframe-db2',
  as400: 'mainframe-db2',
  cobol: 'mainframe-db2',
  activemq: 'legacy-mq',
  ibmmq: 'legacy-mq',
  msmq: 'legacy-mq',
  ftp: 'ftp-sftp',
  sftp: 'ftp-sftp',
  ldap: 'ldap-ad',
  'active-directory': 'ldap-ad',
  graphql: 'graphql',
  '@apollo/server': 'graphql',
  prisma: 'prisma',
  '@prisma/client': 'prisma',
  postgres: 'postgresql',
  postgresql: 'postgresql',
  pg: 'postgresql',
  mysql: 'mysql',
  mysql2: 'mysql',
  mariadb: 'mariadb',
  mssql: 'mssql',
  sqlserver: 'mssql',
  'sql-server': 'mssql',
  oracle: 'oracle',
  oracledb: 'oracle',
  mongo: 'mongodb',
  mongodb: 'mongodb',
  mongoose: 'mongodb',
  sqlite: 'sqlite',
  sqlite3: 'sqlite',
  'better-sqlite3': 'sqlite',
  supabase: 'supabase',
  '@supabase/supabase-js': 'supabase',
  firebase: 'firebase',
  elasticsearch: 'elasticsearch',
  redis: 'redis',
  ioredis: 'redis',
  kafka: 'kafka',
  kafkajs: 'kafka',
  rabbitmq: 'rabbitmq',
  amqplib: 'rabbitmq',
  aws: 'aws',
  'aws-sdk': 'aws',
  '@aws-sdk/client-s3': 'object-storage',
  s3: 'object-storage',
  gcp: 'gcp',
  azure: 'azure',
  cloudflare: 'cloudflare',
  vercel: 'vercel',
  nginx: 'nginx',
  docker: 'docker',
  kubernetes: 'kubernetes',
  k8s: 'kubernetes',
  terraform: 'terraform',
  prometheus: 'prometheus',
  grafana: 'grafana',
  auth0: 'auth0',
  keycloak: 'keycloak',
  waf: 'waf',
  openai: 'openai',
  langchain: 'langchain',
  langgraph: 'langchain',
  '@langchain/core': 'langchain',
  '@langchain/langgraph': 'langchain',
  anthropic: 'anthropic',
  claude: 'anthropic',
  gemini: 'gemini',
  ollama: 'ollama',
  dgx: 'dgx-spark',
  'dgx-spark': 'dgx-spark',
  nvidia: 'nvidia-gpu',
  vllm: 'vllm',
  tgi: 'vllm',
  lmstudio: 'lmstudio',
  'llama.cpp': 'lmstudio',
  qwen: 'qwen',
  qwen3: 'qwen',
  'qwen-coder': 'qwen',
  llama: 'llama',
  deepseek: 'deepseek',
  mistral: 'deepseek',
  vscode: 'vscode',
  'vs-code': 'vscode',
  visualstudio: 'visual-studio',
  'visual-studio': 'visual-studio',
  opencode: 'opencode',
  'claude-code': 'claude-code',
  codex: 'codex-cli',
  'codex-cli': 'codex-cli',
  cursor: 'cursor',
  windsurf: 'windsurf',
  copilot: 'github-copilot',
  jetbrains: 'jetbrains',
  zed: 'zed',
  neovim: 'neovim',
  huggingface: 'huggingface',
  vectordb: 'vector-db',
  pinecone: 'vector-db',
  qdrant: 'vector-db',
  mcp: 'mcp-tool',
  guardrails: 'guardrails',
  rag: 'doc-ingestion',
  embeddings: 'doc-ingestion',
  n8n: 'n8n',
  airflow: 'airflow',
  temporal: 'temporal',
  celery: 'celery',
  bullmq: 'bullmq-worker',
  cron: 'cron-scheduler',
  scheduler: 'cron-scheduler',
  etl: 'etl-pipeline',
  router: 'workflow-router',
  zapier: 'zapier-make',
  make: 'zapier-make',
  approval: 'approval-gate',
  inicio: 'fc-start-end',
  fin: 'fc-start-end',
  start: 'fc-start-end',
  end: 'fc-start-end',
  proceso: 'fc-process',
  process: 'fc-process',
  decision: 'fc-decision',
  rombo: 'fc-decision',
  io: 'fc-io',
  subproceso: 'fc-subroutine',
  subroutine: 'fc-subroutine',
  documento: 'fc-document',
  document: 'fc-document',
  delay: 'fc-delay',
  espera: 'fc-delay',
  conector: 'fc-connector',
  connector: 'fc-connector',
  browser: 'web-browser',
  web: 'web-browser',
  mobile: 'mobile-app',
  gateway: 'api-gateway',
  'api-gateway': 'api-gateway',
  worker: 'worker-generic',
};

export function resolveCatalogMatch(techQuery: string): CatalogItem | null {
  const normalized = techQuery.trim().toLowerCase();
  if (!normalized) return null;
  const aliasId = TECH_ALIASES[normalized];
  if (aliasId) {
    return CATALOG_ITEMS.find((i) => i.id === aliasId) ?? null;
  }

  return (
    CATALOG_ITEMS.find(
      (i) =>
        i.id.toLowerCase() === normalized ||
        i.techName.toLowerCase() === normalized ||
        i.techName.toLowerCase().includes(normalized)
    ) ?? null
  );
}

const SIDES = new Set<unknown>(['top', 'right', 'bottom', 'left']);

function hasPosition(item: { x?: number; y?: number }): item is { x: number; y: number } {
  return Number.isFinite(item.x) && Number.isFinite(item.y);
}

/**
 * Builds a complete Schemal ArchProject from a lightweight, human-readable Blueprint JSON.
 */
export function buildProjectFromBlueprint(blueprint: ArchitectureBlueprint): ArchProject {
  if (!blueprint || typeof blueprint !== 'object' || !Array.isArray(blueprint.apps) || blueprint.apps.length === 0) {
    throw new Error('El JSON debe incluir un arreglo "apps" con al menos una aplicación.');
  }

  const layoutDir: LayoutDirection = blueprint.layout === 'TB' ? 'TB' : 'LR';
  const nodes: AppNode[] = [];
  const zoneIds = new Set<string>();
  // Solo se respeta la distribución guardada si está completa; si falta alguna, se ordena todo.
  const isPositioned = [...(blueprint.zones ?? []), ...blueprint.apps].every(hasPosition);

  for (const zone of blueprint.zones ?? []) {
    if (!zone.id || zoneIds.has(zone.id)) continue;
    zoneIds.add(zone.id);
    nodes.push({
      id: zone.id,
      type: 'groupNode',
      position: hasPosition(zone) ? { x: zone.x, y: zone.y } : { x: 0, y: 0 },
      style: { width: zone.width || 420, height: zone.height || 280 },
      zIndex: -1,
      data: {
        label: zone.label || zone.id,
        subtitle: zone.subtitle,
        color: zone.color || '#2563eb',
        category: 'containers',
      },
    });
  }

  const appIds = new Set<string>();
  for (const app of blueprint.apps) {
    if (!app.id || appIds.has(app.id) || zoneIds.has(app.id)) continue;
    appIds.add(app.id);
    const match = resolveCatalogMatch(app.tech || app.label || '');
    const position = hasPosition(app) ? { x: app.x, y: app.y } : { x: 0, y: 0 };
    const hasParent = Boolean(app.zone && zoneIds.has(app.zone));

    if (match?.nodeType === 'flowchartNode' && !app.icon) {
      nodes.push({
        id: app.id,
        type: 'flowchartNode',
        position,
        ...(hasParent ? { parentId: app.zone } : {}),
        data: {
          label: app.label ?? match.defaultLabel,
          subtitle: app.subtitle ?? match.defaultSubtitle,
          techName: match.techName,
          shape: match.flowchartShape ?? 'process',
          category: match.category,
          color: app.color || match.color || '#2563eb',
          notes: app.notes,
        },
      });
    } else {
      nodes.push({
        id: app.id,
        type: 'techNode',
        position,
        ...(hasParent ? { parentId: app.zone } : {}),
        data: {
          label: app.label ?? match?.defaultLabel ?? app.id,
          subtitle: app.subtitle ?? match?.defaultSubtitle ?? app.tech,
          techName: (app.icon ? app.tech : match?.techName) || app.tech || 'Servicio',
          category: app.category || match?.category || 'backend',
          iconKind: app.icon ? app.iconKind || 'generic' : match?.iconKind || 'generic',
          iconKey: app.icon || match?.iconKey || 'server',
          color: app.color || match?.color || '#2563eb',
          health: app.health || 'healthy',
          // port: '' en el blueprint suprime el puerto por defecto del catálogo
          port: app.port !== undefined ? app.port || undefined : match?.defaultPort,
          notes: app.notes,
        },
      });
    }
  }

  const edges: AppEdge[] = [];
  (blueprint.connections ?? []).forEach((conn, index) => {
    if (!appIds.has(conn.from) && !zoneIds.has(conn.from)) return;
    if (!appIds.has(conn.to) && !zoneIds.has(conn.to)) return;

    edges.push({
      id: `eb_${index + 1}_${Date.now().toString(36)}`,
      source: conn.from,
      target: conn.to,
      sourceHandle: SIDES.has(conn.fromSide) ? conn.fromSide : layoutDir === 'TB' ? 'bottom' : 'right',
      targetHandle: SIDES.has(conn.toSide) ? conn.toSide : layoutDir === 'TB' ? 'top' : 'left',
      type: 'animatedFlow',
      data: {
        // protocol: '' deja la conexión sin etiqueta
        label: conn.protocol ?? 'REST',
        ...(conn.returnProtocol ? { returnLabel: conn.returnProtocol } : {}),
        direction: conn.direction || 'forward',
        speed: conn.speed || 'normal',
        color: conn.color || '#2563eb',
        returnColor: conn.returnColor || '#525252',
        dashed: Boolean(conn.dashed),
        pathType: conn.pathType || 'smoothstep',
        ...(Array.isArray(conn.waypoints) && conn.waypoints.length > 0
          ? {
              waypoints: conn.waypoints
                .filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.y))
                .map((p) => ({ x: p.x, y: p.y })),
            }
          : {}),
        ...(typeof conn.pathOffset === 'number' && Number.isFinite(conn.pathOffset)
          ? { pathOffset: conn.pathOffset }
          : {}),
        ...(typeof conn.labelPosition === 'number' && Number.isFinite(conn.labelPosition)
          ? { labelPosition: Math.max(0.15, Math.min(0.85, conn.labelPosition)) }
          : {}),
      },
    });
  });

  const now = Date.now();

  return {
    id: `proj_${now}_${Math.random().toString(36).slice(2, 7)}`,
    name: blueprint.name?.trim() || 'Arquitectura desde JSON',
    description: blueprint.description || '',
    createdAt: now,
    updatedAt: now,
    nodes: isPositioned ? nodes : applyAutoLayout(nodes, edges, layoutDir),
    edges,
  };
}

/**
 * Exports any active Schemal project back into a concise, shareable Blueprint JSON.
 * Solo escribe lo que buildProjectFromBlueprint no podría deducir por sí mismo.
 */
export function projectToBlueprint(project: ArchProject): ArchitectureBlueprint {
  const zones: BlueprintZone[] = project.nodes
    .filter((n) => n.type === 'groupNode')
    .map((g) => ({
      id: g.id,
      label: g.data.label,
      ...(g.data.subtitle ? { subtitle: g.data.subtitle } : {}),
      color: g.data.color,
      x: Math.round(g.position.x),
      y: Math.round(g.position.y),
      width: Math.round(Number(g.width ?? g.style?.width ?? g.measured?.width ?? 420)),
      height: Math.round(Number(g.height ?? g.style?.height ?? g.measured?.height ?? 280)),
    }));

  const apps: BlueprintApp[] = project.nodes
    .filter((n) => n.type === 'techNode' || n.type === 'flowchartNode')
    .map((n) => {
      const match = resolveCatalogMatch(n.data.techName);
      const needsIcon =
        n.type === 'techNode' &&
        (match?.techName !== n.data.techName || match.iconKey !== n.data.iconKey);
      const port = n.type === 'techNode' ? n.data.port || '' : '';
      return {
        id: n.id,
        tech: n.data.techName,
        label: n.data.label,
        ...(n.data.subtitle || match?.defaultSubtitle ? { subtitle: n.data.subtitle ?? '' } : {}),
        ...(port || (n.type === 'techNode' && match?.defaultPort) ? { port } : {}),
        ...(n.parentId ? { zone: n.parentId } : {}),
        color: n.data.color,
        ...(n.type === 'techNode' && n.data.health !== 'healthy' ? { health: n.data.health } : {}),
        ...(n.data.notes ? { notes: n.data.notes } : {}),
        ...(n.type === 'techNode' && needsIcon
          ? { icon: n.data.iconKey, iconKind: n.data.iconKind, category: n.data.category }
          : {}),
        x: Math.round(n.position.x),
        y: Math.round(n.position.y),
      };
    });

  const connections: BlueprintConnection[] = project.edges.map((e) => ({
    from: e.source,
    to: e.target,
    ...(SIDES.has(e.sourceHandle) ? { fromSide: e.sourceHandle as BlueprintSide } : {}),
    ...(SIDES.has(e.targetHandle) ? { toSide: e.targetHandle as BlueprintSide } : {}),
    protocol: e.data?.label ?? '',
    ...(e.data?.direction === 'bidirectional' && e.data?.returnLabel
      ? { returnProtocol: e.data.returnLabel }
      : {}),
    direction: e.data?.direction ?? 'forward',
    ...(e.data?.speed && e.data.speed !== 'normal' ? { speed: e.data.speed } : {}),
    color: e.data?.color ?? '#2563eb',
    ...(e.data?.direction === 'bidirectional'
      ? { returnColor: e.data.returnColor ?? '#525252' }
      : {}),
    ...(e.data?.dashed ? { dashed: true } : {}),
    ...(e.data?.pathType && e.data.pathType !== 'smoothstep' ? { pathType: e.data.pathType } : {}),
    ...(e.data?.waypoints && e.data.waypoints.length > 0 ? { waypoints: e.data.waypoints } : {}),
    ...(typeof e.data?.pathOffset === 'number' && e.data.pathOffset !== 20
      ? { pathOffset: e.data.pathOffset }
      : {}),
    ...(typeof e.data?.labelPosition === 'number' && Math.abs(e.data.labelPosition - 0.5) > 0.001
      ? { labelPosition: e.data.labelPosition }
      : {}),
  }));

  return {
    name: project.name,
    ...(project.description ? { description: project.description } : {}),
    layout: 'LR',
    ...(zones.length > 0 ? { zones } : {}),
    apps,
    connections,
  };
}

/**
 * Infers an architecture blueprint from a standard Node/JS package.json file
 * using the shared solution analyzer.
 */
export function buildBlueprintFromPackageJson(pkg: Record<string, unknown>): ArchitectureBlueprint {
  const pkgName =
    typeof pkg.name === 'string' && pkg.name.trim() ? pkg.name.trim() : 'package.json';
  const result = analyzeSolutionFiles([
    {
      name: 'package.json',
      relativePath: `${pkgName}/package.json`,
      content: JSON.stringify(pkg),
    },
  ]);

  return {
    ...result.blueprint,
    name: `Stack: ${pkgName}`,
    description: 'Generado a partir de package.json',
  };
}

/**
 * Smart parser that accepts:
 * 1. Full `.schemal.json` project exports
 * 2. Lightweight Blueprint JSON (`{ name, apps, connections, zones }`)
 * 3. Standard Node `package.json` (`{ name, dependencies, devDependencies }`)
 */
export function parseAnyJsonToProject(raw: string): ArchProject {
  const parsed = JSON.parse(raw) as unknown;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('El contenido no es un JSON válido.');
  }

  const obj = parsed as Record<string, unknown>;

  if (
    ('project' in obj && obj.project && typeof obj.project === 'object') ||
    (Array.isArray(obj.nodes) && Array.isArray(obj.edges))
  ) {
    return parseProjectJson(raw);
  }

  if (Array.isArray(obj.apps)) {
    return buildProjectFromBlueprint(obj as unknown as ArchitectureBlueprint);
  }

  if (
    (obj.dependencies && typeof obj.dependencies === 'object') ||
    (obj.devDependencies && typeof obj.devDependencies === 'object')
  ) {
    const bp = buildBlueprintFromPackageJson(obj);
    return buildProjectFromBlueprint(bp);
  }

  throw new Error(
    'Formato JSON no reconocido. Usa un Blueprint JSON ("apps" + "connections"), un .schemal.json o un package.json.'
  );
}

// Los enlaces nuevos van comprimidos y llevan este prefijo. El punto no existe en base64url,
// así que los enlaces antiguos (base64url sin comprimir) se distinguen y siguen abriendo.
const COMPRESSED_PREFIX = 'z.';

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(token: string): Uint8Array<ArrayBuffer> {
  const base64 = token.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function pipeBytes(
  bytes: Uint8Array<ArrayBuffer>,
  transform: CompressionStream | DecompressionStream
): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([bytes]).stream().pipeThrough(transform);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function encodeBlueprintToShareToken(project: ArchProject): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(projectToBlueprint(project)));
  if (typeof CompressionStream === 'undefined') return bytesToBase64Url(bytes);
  const compressed = await pipeBytes(bytes, new CompressionStream('deflate-raw'));
  return COMPRESSED_PREFIX + bytesToBase64Url(compressed);
}

export async function decodeShareTokenToProject(rawToken: string): Promise<ArchProject> {
  const token = rawToken.trim();
  const bytes = token.startsWith(COMPRESSED_PREFIX)
    ? await pipeBytes(
        base64UrlToBytes(token.slice(COMPRESSED_PREFIX.length)),
        new DecompressionStream('deflate-raw')
      )
    : base64UrlToBytes(token);
  return buildProjectFromBlueprint(JSON.parse(new TextDecoder().decode(bytes)) as ArchitectureBlueprint);
}

export const SAMPLE_BLUEPRINT_JSON = JSON.stringify(
  {
    name: 'E-Commerce Fullstack',
    layout: 'LR',
    zones: [
      { id: 'cloud', label: 'AWS Cloud VPC', subtitle: 'Producción', color: '#f59e0b' },
    ],
    apps: [
      { id: 'web', tech: 'nextjs', label: 'Tienda Web', port: '3000' },
      { id: 'gw', tech: 'api-gateway', label: 'API Gateway', port: '8080', zone: 'cloud' },
      { id: 'orders', tech: 'nestjs', label: 'Orders API', port: '4000', zone: 'cloud' },
      { id: 'redis', tech: 'redis', label: 'Redis Cache', port: '6379', zone: 'cloud' },
      { id: 'db', tech: 'postgresql', label: 'PostgreSQL', port: '5432', zone: 'cloud' },
    ],
    connections: [
      { from: 'web', to: 'gw', protocol: 'HTTPS', direction: 'bidirectional' },
      { from: 'gw', to: 'orders', protocol: 'REST', direction: 'bidirectional' },
      { from: 'orders', to: 'redis', protocol: 'Cache', direction: 'bidirectional', speed: 'fast' },
      { from: 'orders', to: 'db', protocol: 'SQL', direction: 'bidirectional' },
    ],
  },
  null,
  2
);
