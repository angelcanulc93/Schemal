import { CATALOG_ITEMS } from '../data/catalog';
import type {
  AppEdge,
  AppNode,
  ArchProject,
  CatalogItem,
  EdgePathStyle,
  FlowDirection,
  FlowSpeed,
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
}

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
}

export interface BlueprintConnection {
  from: string;
  to: string;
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

  for (const zone of blueprint.zones ?? []) {
    if (!zone.id) continue;
    zoneIds.add(zone.id);
    nodes.push({
      id: zone.id,
      type: 'groupNode',
      position: { x: 0, y: 0 },
      style: { width: 420, height: 280 },
      zIndex: -1,
      data: {
        label: zone.label || zone.id,
        subtitle: zone.subtitle,
        color: zone.color || '#6366f1',
        category: 'containers',
      },
    });
  }

  const appIds = new Set<string>();
  for (const app of blueprint.apps) {
    if (!app.id) continue;
    appIds.add(app.id);
    const match = resolveCatalogMatch(app.tech || app.label || 'server');
    const hasParent = Boolean(app.zone && zoneIds.has(app.zone));

    if (match?.nodeType === 'flowchartNode') {
      nodes.push({
        id: app.id,
        type: 'flowchartNode',
        position: { x: 0, y: 0 },
        ...(hasParent ? { parentId: app.zone } : {}),
        data: {
          label: app.label || match.defaultLabel || app.id,
          subtitle: app.subtitle || match.defaultSubtitle,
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
        position: { x: 0, y: 0 },
        ...(hasParent ? { parentId: app.zone } : {}),
        data: {
          label: app.label || match?.defaultLabel || app.id,
          subtitle: app.subtitle || match?.defaultSubtitle || app.tech,
          techName: match?.techName || app.tech || 'Servicio',
          category: match?.category || 'backend',
          iconKind: match?.iconKind || 'generic',
          iconKey: match?.iconKey || 'server',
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
      sourceHandle: layoutDir === 'TB' ? 'bottom' : 'right',
      targetHandle: layoutDir === 'TB' ? 'top' : 'left',
      type: 'animatedFlow',
      data: {
        label: conn.protocol || 'REST',
        ...(conn.returnProtocol ? { returnLabel: conn.returnProtocol } : {}),
        direction: conn.direction || 'forward',
        speed: conn.speed || 'normal',
        color: conn.color || '#6366f1',
        returnColor: conn.returnColor || '#22d3ee',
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

  const laidOutNodes = applyAutoLayout(nodes, edges, layoutDir);
  const now = Date.now();

  return {
    id: `proj_${now}_${Math.random().toString(36).slice(2, 7)}`,
    name: blueprint.name?.trim() || 'Arquitectura desde JSON',
    description: blueprint.description || 'Generada desde manifiesto JSON de aplicaciones',
    createdAt: now,
    updatedAt: now,
    nodes: laidOutNodes,
    edges,
  };
}

/**
 * Exports any active Schemal project back into a concise, shareable Blueprint JSON.
 */
export function projectToBlueprint(project: ArchProject): ArchitectureBlueprint {
  const zones: BlueprintZone[] = project.nodes
    .filter((n) => n.type === 'groupNode')
    .map((g) => ({
      id: g.id,
      label: g.data.label,
      ...(g.data.subtitle ? { subtitle: g.data.subtitle } : {}),
      color: g.data.color,
    }));

  const apps: BlueprintApp[] = project.nodes
    .filter((n) => n.type === 'techNode' || n.type === 'flowchartNode')
    .map((n) => ({
      id: n.id,
      tech: n.data.techName,
      label: n.data.label,
      ...(n.data.subtitle ? { subtitle: n.data.subtitle } : {}),
      ...(n.type === 'techNode' && n.data.port ? { port: n.data.port } : {}),
      ...(n.parentId ? { zone: n.parentId } : {}),
      color: n.data.color,
      ...(n.type === 'techNode' && n.data.health !== 'healthy' ? { health: n.data.health } : {}),
      ...(n.data.notes ? { notes: n.data.notes } : {}),
    }));

  const connections: BlueprintConnection[] = project.edges.map((e) => ({
    from: e.source,
    to: e.target,
    ...(e.data?.label ? { protocol: e.data.label } : {}),
    ...(e.data?.direction === 'bidirectional' && e.data?.returnLabel
      ? { returnProtocol: e.data.returnLabel }
      : {}),
    direction: e.data?.direction ?? 'forward',
    ...(e.data?.speed && e.data.speed !== 'normal' ? { speed: e.data.speed } : {}),
    ...(e.data?.color ? { color: e.data.color } : {}),
    ...(e.data?.direction === 'bidirectional' && e.data?.returnColor
      ? { returnColor: e.data.returnColor }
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
    description: 'Arquitectura detectada automáticamente desde package.json',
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

// UTF-8 safe URL-safe base64 encoding for #share= links
export function encodeBlueprintToShareToken(project: ArchProject): string {
  const blueprint = projectToBlueprint(project);
  const json = JSON.stringify(blueprint);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeShareTokenToProject(token: string): ArchProject {
  const base64 = token.trim().replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const json = new TextDecoder().decode(bytes);
  const blueprint = JSON.parse(json) as ArchitectureBlueprint;
  return buildProjectFromBlueprint(blueprint);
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
