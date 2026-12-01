import { describe, expect, it } from 'vitest';
import { CATALOG_ITEMS, MODULE_CATEGORIES } from '../../data/catalog';
import { ARCHITECTURE_TEMPLATES, createProjectFromTemplate } from '../../data/templates';
import type { AppEdge, AppNode } from '../../types/architecture';
import { generateMermaidCode } from '../exportDiagram';
import { computeFlowTrace } from '../flowTrace';
import { applyAutoLayout } from '../layout';
import {
  parseProjectJson,
  serializeProjectJson,
  serializeProjectsBackupJson,
  tryParseProjectsBackupJson,
} from '../persistence';
import {
  SAMPLE_BLUEPRINT_JSON,
  buildProjectFromBlueprint,
  decodeShareTokenToProject,
  encodeBlueprintToShareToken,
  parseAnyJsonToProject,
  projectToBlueprint,
} from '../blueprint';
import { analyzeSolutionFiles, isSupportedSolutionFile } from '../solutionAnalyzer';
import {
  buildWaypointPath,
  getWaypointSegmentMidpoints,
  snapWaypointPosition,
} from '../edgePath';

describe('Schemal core utilities', () => {
  it('traces upstream and downstream nodes for Flow Focus including bidirectional edges', () => {
    const nodes: AppNode[] = [
      {
        id: 'n1',
        type: 'techNode',
        position: { x: 0, y: 0 },
        data: {
          label: 'Client',
          techName: 'Client',
          category: 'clients',
          iconKind: 'generic',
          iconKey: 'globe',
          color: '#38bdf8',
          health: 'healthy',
        },
      },
      {
        id: 'n2',
        type: 'techNode',
        position: { x: 200, y: 0 },
        data: {
          label: 'API',
          techName: 'API',
          category: 'backend',
          iconKind: 'generic',
          iconKey: 'server',
          color: '#22c55e',
          health: 'healthy',
        },
      },
      {
        id: 'n3',
        type: 'techNode',
        position: { x: 400, y: 0 },
        data: {
          label: 'DB',
          techName: 'DB',
          category: 'database',
          iconKind: 'generic',
          iconKey: 'database',
          color: '#6366f1',
          health: 'healthy',
        },
      },
      {
        id: 'n4',
        type: 'techNode',
        position: { x: 0, y: 300 },
        data: {
          label: 'Isolated',
          techName: 'Worker',
          category: 'backend',
          iconKind: 'generic',
          iconKey: 'cpu',
          color: '#94a3b8',
          health: 'healthy',
        },
      },
    ];

    const edges: AppEdge[] = [
      {
        id: 'e1',
        source: 'n1',
        target: 'n2',
        type: 'animatedFlow',
        data: { direction: 'forward', speed: 'normal', color: '#38bdf8', pathType: 'smoothstep' },
      },
      {
        id: 'e2',
        source: 'n2',
        target: 'n3',
        type: 'animatedFlow',
        data: { direction: 'bidirectional', speed: 'fast', color: '#6366f1', pathType: 'smoothstep' },
      },
    ];

    const trace = computeFlowTrace('n2', nodes, edges);
    expect(trace).not.toBeNull();
    expect(trace?.nodeIds.has('n1')).toBe(true);
    expect(trace?.nodeIds.has('n2')).toBe(true);
    expect(trace?.nodeIds.has('n3')).toBe(true);
    expect(trace?.nodeIds.has('n4')).toBe(false);
    expect(trace?.edgeIds.has('e1')).toBe(true);
    expect(trace?.edgeIds.has('e2')).toBe(true);
  });

  it('generates valid Mermaid syntax with subgraphs and bidirectional arrows', () => {
    const complex = ARCHITECTURE_TEMPLATES.find((t) => t.id === 'complex-microservices-ai')!;
    const code = generateMermaidCode(complex.nodes, complex.edges);

    expect(code.startsWith('flowchart LR')).toBe(true);
    expect(code).toContain('subgraph c_k8s_group["Kubernetes Cluster (VPC)"]');
    expect(code).toContain('<-->|"REST / gRPC"|');
    expect(code).toContain('-->|"OTel Metrics"|');
  });

  it('arranges nodes cleanly with applyAutoLayout without losing nodes', () => {
    const complex = ARCHITECTURE_TEMPLATES[2];
    const laidOut = applyAutoLayout(complex.nodes, complex.edges, 'LR');

    expect(laidOut).toHaveLength(complex.nodes.length);
    for (const node of laidOut) {
      expect(Number.isFinite(node.position.x)).toBe(true);
      expect(Number.isFinite(node.position.y)).toBe(true);
    }
  });

  it('serializes and parses Schemal project JSON safely', () => {
    const proj = createProjectFromTemplate(ARCHITECTURE_TEMPLATES[0]);
    const serialized = serializeProjectJson(proj);
    const parsed = parseProjectJson(serialized);

    expect(parsed.name).toBe(proj.name);
    expect(parsed.nodes).toHaveLength(proj.nodes.length);
    expect(parsed.edges).toHaveLength(proj.edges.length);
    expect(parsed.id).not.toBe(proj.id);

    expect(() => parseProjectJson('{"bad": true}')).toThrow();
  });

  it('validates catalog categories and template integrity', () => {
    const catIds = new Set(MODULE_CATEGORIES.map((c) => c.id));
    expect(CATALOG_ITEMS.length).toBeGreaterThan(40);
    for (const item of CATALOG_ITEMS) {
      expect(catIds.has(item.category)).toBe(true);
    }
    expect(ARCHITECTURE_TEMPLATES).toHaveLength(9);
    expect(CATALOG_ITEMS.some((i) => i.id === 'redis')).toBe(true);
    expect(CATALOG_ITEMS.some((i) => i.id === 'dotnet')).toBe(true);
    expect(CATALOG_ITEMS.some((i) => i.id === 'oracle')).toBe(true);
    expect(CATALOG_ITEMS.some((i) => i.id === 'mssql')).toBe(true);
    expect(CATALOG_ITEMS.some((i) => i.id === 'n8n')).toBe(true);
    expect(CATALOG_ITEMS.some((i) => i.id === 'temporal')).toBe(true);
    expect(CATALOG_ITEMS.some((i) => i.id === 'gemini')).toBe(true);
    expect(CATALOG_ITEMS.some((i) => i.id === 'dgx-spark')).toBe(true);
    expect(CATALOG_ITEMS.some((i) => i.id === 'qwen')).toBe(true);
    expect(CATALOG_ITEMS.some((i) => i.id === 'vscode')).toBe(true);
    expect(CATALOG_ITEMS.some((i) => i.id === 'visual-studio')).toBe(true);
    expect(CATALOG_ITEMS.some((i) => i.id === 'opencode')).toBe(true);
    expect(CATALOG_ITEMS.some((i) => i.id === 'claude-code')).toBe(true);
    expect(CATALOG_ITEMS.some((i) => i.id === 'codex-cli')).toBe(true);
  });

  it('builds a full laid-out architecture from a Blueprint JSON and converts back cleanly', () => {
    const built = parseAnyJsonToProject(SAMPLE_BLUEPRINT_JSON);
    expect(built.name).toBe('E-Commerce Fullstack');
    expect(built.nodes.filter((n) => n.type === 'groupNode')).toHaveLength(1);
    expect(built.nodes.filter((n) => n.type === 'techNode')).toHaveLength(5);
    expect(built.edges).toHaveLength(4);

    const bp = projectToBlueprint(built);
    expect(bp.apps).toHaveLength(5);
    expect(bp.connections).toHaveLength(4);
    expect(bp.zones).toHaveLength(1);

    const rebuilt = buildProjectFromBlueprint(bp);
    expect(rebuilt.nodes).toHaveLength(built.nodes.length);
  });

  it('auto-detects architecture stack from a package.json manifest', () => {
    const pkgJson = JSON.stringify({
      name: 'mi-app-fullstack',
      dependencies: {
        next: '^15.0.0',
        '@nestjs/core': '^10.0.0',
        pg: '^8.11.0',
        redis: '^4.6.0',
      },
    });

    const detected = parseAnyJsonToProject(pkgJson);
    expect(detected.name).toContain('mi-app-fullstack');
    expect(
      detected.nodes.some((n) => n.type === 'techNode' && n.data.techName === 'Next.js')
    ).toBe(true);
    expect(
      detected.nodes.some((n) => n.type === 'techNode' && n.data.techName === 'NestJS')
    ).toBe(true);
    expect(
      detected.nodes.some((n) => n.type === 'techNode' && n.data.techName === 'PostgreSQL')
    ).toBe(true);
    expect(detected.edges.length).toBeGreaterThan(0);
  });

  it('encodes and decodes UTF-8 share tokens without data loss', () => {
    const proj = createProjectFromTemplate(ARCHITECTURE_TEMPLATES[0]);
    proj.name = 'Arquitectura Producción España & México';
    const token = encodeBlueprintToShareToken(proj);
    const decoded = decodeShareTokenToProject(token);

    expect(decoded.name).toBe(proj.name);
    expect(decoded.nodes).toHaveLength(proj.nodes.length);
    expect(decoded.edges).toHaveLength(proj.edges.length);
  });

  it('analyzes multi-service solution manifests and ignores node_modules', () => {
    expect(isSupportedSolutionFile('frontend/package.json')).toBe(true);
    expect(isSupportedSolutionFile('node_modules/react/package.json')).toBe(false);
    expect(isSupportedSolutionFile('docker-compose.yml')).toBe(true);
    expect(isSupportedSolutionFile('ai/requirements.txt')).toBe(true);
    expect(isSupportedSolutionFile('svc/go.mod')).toBe(true);

    const analysis = analyzeSolutionFiles([
      {
        name: 'package.json',
        relativePath: 'frontend/package.json',
        content: JSON.stringify({
          name: 'web-client',
          dependencies: { react: '^18.0.0', vite: '^6.0.0', tailwindcss: '^3.4.0' },
        }),
      },
      {
        name: 'package.json',
        relativePath: 'api/package.json',
        content: JSON.stringify({
          name: 'orders-api',
          dependencies: { '@nestjs/core': '^10.0.0', pg: '^8.11.0', ioredis: '^5.0.0' },
        }),
      },
      {
        name: 'requirements.txt',
        relativePath: 'ml-worker/requirements.txt',
        content: 'fastapi\nopenai\nqdrant-client\nredis\n',
      },
      {
        name: 'docker-compose.yml',
        relativePath: 'docker-compose.yml',
        content: 'services:\n  postgres:\n    image: postgres:16\n  rabbitmq:\n    image: rabbitmq:3-management\n',
      },
    ]);

    expect(analysis.analyzedFiles).toHaveLength(4);
    expect(analysis.blueprint.apps.some((a) => a.tech === 'react')).toBe(true);
    expect(analysis.blueprint.apps.some((a) => a.tech === 'nestjs')).toBe(true);
    expect(analysis.blueprint.apps.some((a) => a.tech === 'fastapi')).toBe(true);
    expect(analysis.blueprint.apps.filter((a) => a.tech === 'redis')).toHaveLength(1);
    expect(analysis.blueprint.apps.some((a) => a.tech === 'rabbitmq')).toBe(true);

    const project = buildProjectFromBlueprint(analysis.blueprint);
    expect(project.nodes.length).toBeGreaterThan(6);
    expect(project.edges.length).toBeGreaterThan(5);
  });

  it('supports .NET (.csproj), PHP (composer.json), Rails (Gemfile) and legacy Java/Oracle/SQL Server', () => {
    expect(isSupportedSolutionFile('CoreApi/CoreApi.csproj')).toBe(true);
    expect(isSupportedSolutionFile('CoreApi/bin/Debug/net8.0/appsettings.json')).toBe(false);
    expect(isSupportedSolutionFile('legacy-php/composer.json')).toBe(true);
    expect(isSupportedSolutionFile('billing/Gemfile')).toBe(true);

    const analysis = analyzeSolutionFiles([
      {
        name: 'CoreApi.csproj',
        relativePath: 'CoreApi/CoreApi.csproj',
        content: `<Project Sdk="Microsoft.NET.Sdk.Web">
          <ItemGroup>
            <PackageReference Include="Microsoft.EntityFrameworkCore.SqlServer" />
            <PackageReference Include="Oracle.ManagedDataAccess.Core" />
            <PackageReference Include="StackExchange.Redis" />
            <PackageReference Include="System.ServiceModel.Http" />
          </ItemGroup>
        </Project>`,
      },
      {
        name: 'composer.json',
        relativePath: 'facturacion/composer.json',
        content: JSON.stringify({
          name: 'corp/facturacion',
          require: { 'laravel/framework': '^10.0', 'ext-soap': '*', predis: '^2.0' },
        }),
      },
      {
        name: 'Gemfile',
        relativePath: 'admin-rails/Gemfile',
        content: "gem 'rails'\ngem 'pg'\ngem 'sidekiq'\n",
      },
    ]);

    const techs = analysis.blueprint.apps.map((a) => a.tech);
    expect(techs).toContain('dotnet-framework');
    expect(techs).toContain('laravel');
    expect(techs).toContain('rails');
    expect(techs).toContain('mssql');
    expect(techs).toContain('oracle');
    expect(techs).toContain('redis');
    expect(techs).toContain('soap-xml');
  });

  it('detects IT workflow orchestrators, worker pools, and AI agent stacks', () => {
    const analysis = analyzeSolutionFiles([
      {
        name: 'package.json',
        relativePath: 'orchestrator/package.json',
        content: JSON.stringify({
          name: 'workflow-engine',
          dependencies: {
            express: '^4.19.0',
            bullmq: '^5.0.0',
            'node-cron': '^3.0.3',
            '@temporalio/worker': '^1.10.0',
            '@google/genai': '^0.1.0',
            '@langchain/langgraph': '^0.2.0',
          },
        }),
      },
      {
        name: 'docker-compose.yml',
        relativePath: 'docker-compose.yml',
        content: 'services:\n  n8n:\n    image: n8nio/n8n:latest\n  ollama:\n    image: ollama/ollama:latest\n',
      },
    ]);

    const techs = analysis.blueprint.apps.map((a) => a.tech);
    expect(techs).toContain('bullmq-worker');
    expect(techs).toContain('cron-scheduler');
    expect(techs).toContain('temporal');
    expect(techs).toContain('gemini');
    expect(techs).toContain('langchain');
    expect(techs).toContain('n8n');
    expect(techs).toContain('ollama');
  });

  it('builds Blueprint workflows with DGX Spark, Qwen, VS Code, OpenCode, Claude Code and Codex CLI', () => {
    const bpJson = JSON.stringify({
      name: 'AI Dev Workstation',
      zones: [{ id: 'gpu', label: 'AI Server', color: '#76B900' }],
      apps: [
        { id: 'ide', tech: 'vscode' },
        { id: 'oc', tech: 'opencode' },
        { id: 'cc', tech: 'claude-code' },
        { id: 'cx', tech: 'codex-cli' },
        { id: 'srv', tech: 'dgx-spark', zone: 'gpu' },
        { id: 'llm', tech: 'qwen', zone: 'gpu' },
      ],
      connections: [
        { from: 'ide', to: 'srv', protocol: 'OpenAI API', direction: 'bidirectional' },
        { from: 'oc', to: 'srv', protocol: 'Streaming', direction: 'bidirectional' },
        { from: 'srv', to: 'llm', protocol: 'Inference', direction: 'bidirectional' },
      ],
    });

    const proj = parseAnyJsonToProject(bpJson);
    const labels = proj.nodes.map((n) => n.data.techName);
    expect(labels).toContain('VS Code');
    expect(labels).toContain('OpenCode');
    expect(labels).toContain('Claude Code');
    expect(labels).toContain('Codex CLI');
    expect(labels).toContain('DGX Spark');
    expect(labels).toContain('Qwen (Alibaba)');
  });

  it('supports distinct send/return protocols on bidirectional edges in Blueprint and Mermaid', () => {
    const bpJson = JSON.stringify({
      name: 'Bilateral Protocols',
      apps: [
        { id: 'fe', tech: 'react' },
        { id: 'be', tech: 'nodejs' },
      ],
      connections: [
        {
          from: 'fe',
          to: 'be',
          protocol: 'HTTP',
          returnProtocol: 'JSON',
          direction: 'bidirectional',
        },
      ],
    });

    const proj = parseAnyJsonToProject(bpJson);
    expect(proj.edges[0].data?.label).toBe('HTTP');
    expect(proj.edges[0].data?.returnLabel).toBe('JSON');

    const mermaid = generateMermaidCode(proj.nodes, proj.edges);
    expect(mermaid).toContain('<-->|"HTTP / JSON"|');

    const roundTrip = projectToBlueprint(proj);
    expect(roundTrip.connections?.[0]?.protocol).toBe('HTTP');
    expect(roundTrip.connections?.[0]?.returnProtocol).toBe('JSON');
  });

  it('supports flowchart nodes in catalog, Blueprint JSON, and Mermaid syntax', () => {
    const bpJson = JSON.stringify({
      name: 'Flowchart Test',
      apps: [
        { id: 's', tech: 'inicio', label: 'Start' },
        { id: 'd', tech: 'decision', label: 'Valid?' },
        { id: 'p', tech: 'proceso', label: 'Run' },
      ],
      connections: [
        { from: 's', to: 'd', protocol: 'Next' },
        { from: 'd', to: 'p', protocol: 'Yes' },
      ],
    });

    const proj = parseAnyJsonToProject(bpJson);
    expect(proj.nodes.every((n) => n.type === 'flowchartNode')).toBe(true);

    const mermaid = generateMermaidCode(proj.nodes, proj.edges);
    expect(mermaid).toContain('s(["Start');
    expect(mermaid).toContain('d{"Valid?');
    expect(mermaid).toContain('p["Run');
  });

  it('builds custom waypoint SVG paths and midpoint handles for straight, smoothstep, and bezier edges', () => {
    const source = { x: 0, y: 0 };
    const target = { x: 200, y: 100 };
    const waypoints = [
      { x: 100, y: 0 },
      { x: 100, y: 100 },
    ];

    const straight = buildWaypointPath(source, waypoints, target, 'straight');
    expect(straight).toBe('M 0 0 L 100 0 L 100 100 L 200 100');

    const smooth = buildWaypointPath(source, waypoints, target, 'smoothstep');
    expect(smooth).toContain('M 0 0');
    expect(smooth).toContain('Q 100 0');
    expect(smooth).toContain('Q 100 100');
    expect(smooth).toContain('L 200 100');

    const bezier = buildWaypointPath(source, waypoints, target, 'bezier');
    expect(bezier).toContain('M 0 0');
    expect(bezier).toContain(' C ');
    expect(bezier.endsWith('200 100')).toBe(true);

    const midpoints = getWaypointSegmentMidpoints(source, waypoints, target);
    expect(midpoints).toEqual([
      { x: 50, y: 0, insertIndex: 0 },
      { x: 100, y: 50, insertIndex: 1 },
      { x: 150, y: 100, insertIndex: 2 },
    ]);

    const snapped = snapWaypointPosition({ x: 103, y: 4 }, source, target, 6);
    expect(snapped).toEqual({ x: 103, y: 0 });
  });

  it('preserves custom edge routing fields (waypoints, pathOffset, labelPosition) in Blueprint JSON round-trip', () => {
    const bpJson = JSON.stringify({
      name: 'Custom Edge Routing',
      apps: [
        { id: 'a', tech: 'react', label: 'Web' },
        { id: 'b', tech: 'nodejs', label: 'API' },
      ],
      connections: [
        {
          from: 'a',
          to: 'b',
          protocol: 'HTTPS',
          pathType: 'bezier',
          pathOffset: 48,
          labelPosition: 0.7,
          waypoints: [
            { x: 120, y: -40 },
            { x: 240, y: -40 },
          ],
        },
      ],
    });

    const proj = parseAnyJsonToProject(bpJson);
    const edgeData = proj.edges[0].data;
    expect(edgeData?.pathType).toBe('bezier');
    expect(edgeData?.pathOffset).toBe(48);
    expect(edgeData?.labelPosition).toBe(0.7);
    expect(edgeData?.waypoints).toEqual([
      { x: 120, y: -40 },
      { x: 240, y: -40 },
    ]);

    const roundTrip = projectToBlueprint(proj);
    const conn = roundTrip.connections?.[0];
    expect(conn?.pathType).toBe('bezier');
    expect(conn?.pathOffset).toBe(48);
    expect(conn?.labelPosition).toBe(0.7);
    expect(conn?.waypoints).toEqual([
      { x: 120, y: -40 },
      { x: 240, y: -40 },
    ]);
  });

  it('exports and restores multi-project Schemal backups safely', () => {
    const p1 = createProjectFromTemplate(ARCHITECTURE_TEMPLATES[0]);
    const p2 = createProjectFromTemplate(ARCHITECTURE_TEMPLATES[1]);
    const backup = serializeProjectsBackupJson([p1, p2]);
    const restored = tryParseProjectsBackupJson(backup);

    expect(restored).not.toBeNull();
    expect(restored).toHaveLength(2);
    expect(restored?.[0].name).toBe(p1.name);
    expect(restored?.[1].name).toBe(p2.name);
    expect(tryParseProjectsBackupJson(serializeProjectJson(p1))).toBeNull();
  });
});
