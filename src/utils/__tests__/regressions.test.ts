import { describe, expect, it } from 'vitest';
import { CATALOG_ITEMS } from '../../data/catalog';
import { ARCHITECTURE_TEMPLATES, createProjectFromTemplate } from '../../data/templates';
import type { AppNode, ArchProject } from '../../types/architecture';
import {
  buildProjectFromBlueprint,
  decodeShareTokenToProject,
  encodeBlueprintToShareToken,
  projectToBlueprint,
} from '../blueprint';
import { slugifyFilename } from '../download';
import { generateMermaidCode } from '../exportDiagram';
import { parseProjectJson } from '../persistence';
import { analyzeSolutionFiles, isSupportedSolutionFile } from '../solutionAnalyzer';

const roundTrip = async (project: ArchProject) =>
  decodeShareTokenToProject(await encodeBlueprintToShareToken(project));

const techNode = (id: string, data: Record<string, unknown> = {}): AppNode =>
  ({
    id,
    type: 'techNode',
    position: { x: 0, y: 0 },
    data: {
      label: id,
      techName: 'PostgreSQL',
      category: 'database',
      iconKind: 'brand',
      iconKey: 'siPostgresql',
      color: '#4169E1',
      health: 'healthy',
      ...data,
    },
  }) as AppNode;

const project = (nodes: AppNode[], edges: ArchProject['edges'] = []): ArchProject => ({
  id: 'p',
  name: 'P',
  description: '',
  createdAt: 1,
  updatedAt: 1,
  nodes,
  edges,
});

describe('enlaces compartidos', () => {
  it.each(ARCHITECTURE_TEMPLATES.map((t) => [t.id, t] as const))(
    'conservan posiciones, anclajes e iconos: %s',
    async (_id, template) => {
      const original = createProjectFromTemplate(template);
      const shared = await roundTrip(original);

      for (const node of original.nodes) {
        const copy = shared.nodes.find((n) => n.id === node.id)!;
        expect(copy.type).toBe(node.type);
        expect(copy.position).toEqual(node.position);
        expect(copy.parentId).toBe(node.parentId);
        expect(copy.data.techName).toBe(node.data.techName);
        expect(copy.data.iconKey).toBe(node.data.iconKey);
        expect(copy.data.port).toBe(node.data.port);
        if (node.type === 'groupNode') {
          expect(copy.style?.width).toBe(node.style?.width);
          expect(copy.style?.height).toBe(node.style?.height);
        }
      }
      original.edges.forEach((edge, i) => {
        expect(shared.edges[i].sourceHandle).toBe(edge.sourceHandle);
        expect(shared.edges[i].targetHandle).toBe(edge.targetHandle);
        expect(shared.edges[i].data?.label).toBe(edge.data?.label);
      });
    }
  );

  it('no reinventan etiqueta, puerto ni subtítulo borrados por el usuario', async () => {
    const shared = await roundTrip(
      project(
        [techNode('a', { port: '', subtitle: '' }), techNode('b')],
        [
          {
            id: 'e',
            source: 'a',
            target: 'b',
            type: 'animatedFlow',
            data: { label: '', direction: 'forward', speed: 'normal', color: '#2563eb', pathType: 'smoothstep' },
          },
        ]
      )
    );
    expect(shared.edges[0].data?.label).toBe('');
    expect(shared.nodes[0].data.port).toBeFalsy();
    expect(shared.nodes[0].data.subtitle).toBeFalsy();
  });

  it('conservan el icono y el nombre de los componentes personalizados', async () => {
    const custom = techNode('c', {
      techName: 'API',
      iconKind: 'generic',
      iconKey: 'mail',
      category: 'backend',
    });
    expect((await roundTrip(project([custom]))).nodes[0].data).toMatchObject({
      techName: 'API',
      iconKind: 'generic',
      iconKey: 'mail',
      category: 'backend',
    });
  });
});

describe('formato del enlace', () => {
  it('comprime el diagrama a menos de la mitad', async () => {
    const proj = createProjectFromTemplate(ARCHITECTURE_TEMPLATES[2]);
    const plain = btoa(unescape(encodeURIComponent(JSON.stringify(projectToBlueprint(proj)))));
    const token = await encodeBlueprintToShareToken(proj);
    expect(token).toMatch(/^z\.[\w-]+$/);
    expect(token.length).toBeLessThan(plain.length / 2);
  });

  it('sigue abriendo enlaces antiguos sin comprimir ni posiciones', async () => {
    const old = { name: 'Añejo', apps: [{ id: 'a', tech: 'React' }], connections: [] };
    const token = btoa(unescape(encodeURIComponent(JSON.stringify(old)))).replace(/=+$/, '');
    const proj = await decodeShareTokenToProject(token);
    expect(proj.name).toBe('Añejo');
    expect(proj.nodes).toHaveLength(1);
  });

  it.each(['basura', 'z.AAAA', 'z.', ''])('rechaza el token inválido "%s"', async (token) => {
    await expect(decodeShareTokenToProject(token)).rejects.toThrow();
  });
});

it('genera nombres de archivo sin perder letras acentuadas', () => {
  expect(slugifyFilename('Básica: Ñandú & API', 'x')).toBe('basica-nandu-api');
  expect(slugifyFilename('***', 'x')).toBe('x');
});

describe('Blueprint', () => {
  it('usa un servicio genérico cuando falta "tech", no SQL Server', () => {
    const built = buildProjectFromBlueprint({
      name: 'x',
      apps: [{ id: 'a' } as never],
    });
    expect(built.nodes[0].data.techName).toBe('Servicio');
  });

  it('ignora ids duplicados', () => {
    const built = buildProjectFromBlueprint({
      name: 'x',
      zones: [{ id: 'z', label: 'Z' }],
      apps: [
        { id: 'a', tech: 'react' },
        { id: 'a', tech: 'redis' },
        { id: 'z', tech: 'redis' },
      ],
    });
    expect(built.nodes.map((n) => n.id)).toEqual(['z', 'a']);
  });
});

describe('importación de JSON', () => {
  it('descarta nodos corruptos, conexiones huérfanas y zonas inexistentes', () => {
    const parsed = parseProjectJson(
      JSON.stringify({
        nodes: [null, { id: 'sin-posicion', type: 'techNode' }, { ...techNode('ok'), parentId: 'fantasma' }, techNode('ok2')],
        edges: [null, { id: 'e1', source: 'ok', target: 'nada' }, { id: 'e2', source: 'ok', target: 'ok2' }],
      })
    );
    expect(parsed.nodes.map((n) => n.id)).toEqual(['ok', 'ok2']);
    expect(parsed.nodes[0].parentId).toBeUndefined();
    expect(parsed.edges.map((e) => e.id)).toEqual(['e2']);
  });
});

describe('Mermaid', () => {
  it('no emite la palabra reservada "end" como id de nodo', () => {
    const code = generateMermaidCode([techNode('end')], []);
    expect(code).not.toMatch(/^\s*end\[/m);
  });
});

describe('analizador de soluciones', () => {
  it('ignora dependencias de terceros y salidas de compilación', () => {
    for (const path of [
      'app/vendor/laravel/framework/composer.json',
      'api/.venv/lib/pkg/pyproject.toml',
      'dist/package.json',
    ]) {
      expect(isSupportedSolutionFile(path)).toBe(false);
    }
    expect(isSupportedSolutionFile('vendor-portal/composer.json')).toBe(true);
  });

  it('no crea una zona backend vacía para un Next.js con base de datos', () => {
    const { blueprint } = analyzeSolutionFiles([
      { name: 'package.json', content: JSON.stringify({ name: 'w', dependencies: { next: '1', pg: '1' } }) },
    ]);
    expect(blueprint.zones?.map((z) => z.id)).toEqual(['zone_data']);
  });

  it('une los manifiestos de un mismo servicio y separa los de carpetas distintas', () => {
    const { blueprint } = analyzeSolutionFiles([
      { name: 'appsettings.json', relativePath: 'Api/appsettings.json', content: '{"c":"Initial Catalog=x","r":"redis:6379"}' },
      { name: 'Api.csproj', relativePath: 'Api/Api.csproj', content: '<Project><PackageReference Include="Npgsql"/></Project>' },
      { name: 'Jobs.csproj', relativePath: 'Jobs/Jobs.csproj', content: '<Project/>' },
      { name: 'requirements.txt', relativePath: 'ml/requirements.txt', content: 'redis' },
      { name: 'pyproject.toml', relativePath: 'ml/pyproject.toml', content: 'fastapi' },
    ]);
    const services = blueprint.apps.filter((a) => a.zone === 'zone_apps');
    expect(services.map((a) => [a.label, a.tech])).toEqual([
      ['Api', 'dotnet'],
      ['Jobs', 'dotnet'],
      ['ml', 'fastapi'],
    ]);
    const apiTargets = blueprint.connections?.filter((c) => c.from === services[0].id).map((c) => c.to);
    expect(apiTargets?.sort()).toEqual(['infra_mssql', 'infra_postgresql', 'infra_redis']);
  });

  it('lee depends_on en línea y puertos con IP en docker-compose', () => {
    const { blueprint } = analyzeSolutionFiles([
      {
        name: 'docker-compose.yml',
        content:
          'services:\n  api:\n    image: node:20\n    depends_on: [db, "cache"]\n  db:\n    image: postgres\n    ports:\n      - "127.0.0.1:5433:5432"\n  cache:\n    image: redis\n',
      },
    ]);
    expect(blueprint.connections?.map((c) => c.to)).toEqual(['dc_db', 'dc_cache']);
    expect(blueprint.apps.find((a) => a.id === 'dc_db')?.port).toBe('5433');
  });
});

it('todo el catálogo se reconstruye desde su techName', () => {
  for (const item of CATALOG_ITEMS.filter((i) => i.nodeType !== 'groupNode')) {
    const built = buildProjectFromBlueprint({ name: 'x', apps: [{ id: 'a', tech: item.techName }] });
    expect(built.nodes[0].data.techName).toBe(item.techName);
  }
});
