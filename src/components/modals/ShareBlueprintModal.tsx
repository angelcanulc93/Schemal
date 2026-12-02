import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  FileUp,
  FolderSearch,
  Link2,
  Share2,
  Workflow,
  X,
} from 'lucide-react';
import type { ArchProject } from '../../types/architecture';
import {
  SAMPLE_BLUEPRINT_JSON,
  buildProjectFromBlueprint,
  encodeBlueprintToShareToken,
  parseAnyJsonToProject,
  projectToBlueprint,
} from '../../utils/blueprint';
import { triggerDownload } from '../../utils/exportDiagram';
import {
  analyzeSolutionFiles,
  isSupportedSolutionFile,
  type SolutionAnalysisResult,
  type SolutionFileInput,
} from '../../utils/solutionAnalyzer';

interface ShareBlueprintModalProps {
  open: boolean;
  onClose: () => void;
  project: ArchProject;
  onBuildProject: (newProject: ArchProject) => void | Promise<void>;
}

const SAMPLE_MONOREPO_FILES: SolutionFileInput[] = [
  {
    name: 'package.json',
    relativePath: 'frontend/package.json',
    content: JSON.stringify({
      name: 'web-storefront',
      dependencies: {
        react: '^18.3.0',
        vite: '^6.0.0',
        tailwindcss: '^3.4.0',
        '@tanstack/react-query': '^5.0.0',
      },
    }),
  },
  {
    name: 'package.json',
    relativePath: 'backend-api/package.json',
    content: JSON.stringify({
      name: 'core-api',
      dependencies: {
        '@nestjs/core': '^10.0.0',
        '@prisma/client': '^5.0.0',
        pg: '^8.11.0',
        ioredis: '^5.3.0',
        kafkajs: '^2.2.0',
        '@aws-sdk/client-s3': '^3.500.0',
        'prom-client': '^15.0.0',
      },
    }),
  },
  {
    name: 'requirements.txt',
    relativePath: 'ai-assistant/requirements.txt',
    content: 'fastapi==0.111.0\nuvicorn\nopenai\nlangchain\nqdrant-client\nredis\n',
  },
  {
    name: 'docker-compose.yml',
    relativePath: 'docker-compose.yml',
    content: `services:
  postgres:
    image: postgres:16
    ports:
      - "5432:5432"
  redis:
    image: redis:7
    ports:
      - "6379:6379"
  kafka:
    image: bitnami/kafka:3.7
    ports:
      - "9092:9092"
`,
  },
];

const SAMPLE_LEGACY_DOTNET_FILES: SolutionFileInput[] = [
  {
    name: 'package.json',
    relativePath: 'portal-web/package.json',
    content: JSON.stringify({
      name: 'portal-corporativo',
      dependencies: {
        jquery: '^3.7.1',
      },
    }),
  },
  {
    name: 'CoreApi.csproj',
    relativePath: 'CoreApi/CoreApi.csproj',
    content: `<Project Sdk="Microsoft.NET.Sdk.Web">
  <PropertyGroup>
    <TargetFramework>net8.0</TargetFramework>
  </PropertyGroup>
  <ItemGroup>
    <PackageReference Include="Microsoft.EntityFrameworkCore.SqlServer" Version="8.0.0" />
    <PackageReference Include="Oracle.ManagedDataAccess.Core" Version="23.4.0" />
    <PackageReference Include="StackExchange.Redis" Version="2.7.0" />
    <PackageReference Include="MassTransit.RabbitMQ" Version="8.2.0" />
    <PackageReference Include="System.ServiceModel.Http" Version="8.0.0" />
  </ItemGroup>
</Project>`,
  },
  {
    name: 'composer.json',
    relativePath: 'facturacion-php/composer.json',
    content: JSON.stringify({
      name: 'corp/facturacion-legacy',
      require: {
        'laravel/framework': '^10.0',
        'ext-soap': '*',
        predis: '^2.2',
      },
    }),
  },
];

export function ShareBlueprintModal({
  open,
  onClose,
  project,
  onBuildProject,
}: ShareBlueprintModalProps) {
  const [tab, setTab] = useState<'solution' | 'json' | 'share'>('solution');
  const [jsonInput, setJsonInput] = useState(SAMPLE_BLUEPRINT_JSON);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'json' | 'link' | null>(null);

  const [solutionAnalysis, setSolutionAnalysis] = useState<SolutionAnalysisResult | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  const singleOrMultiFileRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);

  const hasShareableNodes = useMemo(
    () => project.nodes.some((n) => n.type !== 'groupNode'),
    [project.nodes]
  );

  const shareBlueprintJson = useMemo(
    () => (open ? JSON.stringify(projectToBlueprint(project), null, 2) : ''),
    [open, project]
  );

  const shareUrl = useMemo(() => {
    if (!open || !hasShareableNodes) return '';
    try {
      const token = encodeBlueprintToShareToken(project);
      return `${window.location.origin}${window.location.pathname}#share=${token}`;
    } catch {
      return '';
    }
  }, [hasShareableNodes, open, project]);

  const previewSummary = useMemo(() => {
    if (!open || tab !== 'json') {
      return { valid: false as const, error: '' };
    }
    try {
      const built = parseAnyJsonToProject(jsonInput);
      return {
        valid: true as const,
        name: built.name,
        nodes: built.nodes.filter((n) => n.type !== 'groupNode').length,
        zones: built.nodes.filter((n) => n.type === 'groupNode').length,
        edges: built.edges.length,
      };
    } catch (err) {
      return {
        valid: false as const,
        error: err instanceof Error ? err.message : 'JSON inválido',
      };
    }
  }, [jsonInput, open, tab]);

  useEffect(() => {
    if (!open) {
      setErrorMsg(null);
      setCopiedKey(null);
      setIsDraggingFiles(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  if (!open) return null;

  const processUploadedFileList = async (fileList: FileList | File[]) => {
    setErrorMsg(null);
    const arr = Array.from(fileList);
    const matching = arr.filter((f) => {
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      return isSupportedSolutionFile(rel);
    });

    if (matching.length === 0) {
      setSolutionAnalysis(null);
      setErrorMsg(
        'No se encontraron manifiestos compatibles (package.json, .csproj, composer.json, Gemfile, docker-compose.yml, requirements.txt, go.mod, pom.xml).'
      );
      return;
    }

    try {
      const inputs: SolutionFileInput[] = await Promise.all(
        matching.map(async (file) => ({
          name: file.name,
          relativePath:
            (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
          content: await file.text(),
        }))
      );
      const analysis = analyzeSolutionFiles(inputs);
      setSolutionAnalysis(analysis);
    } catch (err) {
      setSolutionAnalysis(null);
      setErrorMsg(err instanceof Error ? err.message : 'Error al analizar los archivos.');
    }
  };

  const handleSolutionDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFiles(false);
    if (e.dataTransfer.files?.length) {
      await processUploadedFileList(e.dataTransfer.files);
    }
  };

  const handleBuildFromSolution = async () => {
    if (!solutionAnalysis) return;
    setErrorMsg(null);
    try {
      const built = buildProjectFromBlueprint(solutionAnalysis.blueprint);
      await onBuildProject(built);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo armar la arquitectura.');
    }
  };

  const handleBuildFromJson = async () => {
    setErrorMsg(null);
    try {
      const built = parseAnyJsonToProject(jsonInput);
      await onBuildProject(built);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo armar el diagrama.');
    }
  };

  const handleUploadJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const text = await file.text();
      setJsonInput(text);
    } catch {
      setErrorMsg('No se pudo leer el archivo seleccionado.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCopy = async (text: string, key: 'json' | 'link') => {
    setErrorMsg(null);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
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
      if (copied) {
        setCopiedKey(key);
        setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
      } else {
        setErrorMsg('No se pudo copiar al portapapeles en este navegador.');
      }
    }
  };

  const slug =
    project.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '') || 'arquitectura';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-md border border-line bg-panel shadow-md overflow-hidden">
        <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Share2 className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            <div>
              <h3 id="share-modal-title" className="text-sm font-semibold text-ink">
                Importar proyecto y compartir
              </h3>
              <p className="text-xs text-ink-muted">
                Lee <code className="font-mono">package.json</code>, <code className="font-mono">.csproj</code>,{' '}
                <code className="font-mono">docker-compose.yml</code> o JSON para construir el diagrama.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="inline-flex min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded p-1.5 text-ink-muted hover:bg-elevated hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tabs */}
        <div role="tablist" className="flex shrink-0 border-b border-line bg-canvas px-5 gap-4 overflow-x-auto">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'solution'}
            onClick={() => {
              setTab('solution');
              setErrorMsg(null);
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 py-2.5 text-xs font-medium transition-colors ${
              tab === 'solution'
                ? 'border-accent text-accent-text'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            <FolderSearch className="h-3.5 w-3.5" aria-hidden="true" />
            Desde archivos de código
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'json'}
            onClick={() => {
              setTab('json');
              setErrorMsg(null);
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 py-2.5 text-xs font-medium transition-colors ${
              tab === 'json'
                ? 'border-accent text-accent-text'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
            Pegar JSON
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'share'}
            onClick={() => {
              setTab('share');
              setErrorMsg(null);
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 py-2.5 text-xs font-medium transition-colors ${
              tab === 'share'
                ? 'border-accent text-accent-text'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            Compartir enlace
          </button>
        </div>

        <div className="overflow-y-auto">
        {tab === 'solution' && (
          <div className="p-5 space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFiles(true);
              }}
              onDragLeave={() => setIsDraggingFiles(false)}
              onDrop={handleSolutionDrop}
              className={`rounded border border-dashed p-6 text-center transition-colors ${
                isDraggingFiles
                  ? 'border-accent bg-accent-soft'
                  : 'border-[var(--border-strong)] bg-canvas'
              }`}
            >
              <FolderSearch className="mx-auto h-7 w-7 text-ink-muted mb-2" aria-hidden="true" />
              <div className="text-xs font-semibold text-ink">
                Arrastra uno o varios manifiestos de tu proyecto aquí
              </div>
              <p className="mt-1 text-[11px] text-ink-muted">
                Compatible con <code className="font-mono">package.json</code>,{' '}
                <code className="font-mono">.csproj</code>, <code className="font-mono">appsettings.json</code>,{' '}
                <code className="font-mono">composer.json</code>, <code className="font-mono">Gemfile</code>,{' '}
                <code className="font-mono">docker-compose.yml</code>,{' '}
                <code className="font-mono">requirements.txt</code>,{' '}
                <code className="font-mono">go.mod</code>, <code className="font-mono">pom.xml</code> y{' '}
                <code className="font-mono">build.gradle</code>.
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => singleOrMultiFileRef.current?.click()}
                  className="inline-flex min-h-[38px] sm:min-h-0 items-center gap-1.5 rounded bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg hover:bg-accent-hover"
                >
                  <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                  Seleccionar archivos
                </button>
                <button
                  type="button"
                  onClick={() => folderInputRef.current?.click()}
                  className="inline-flex min-h-[38px] sm:min-h-0 items-center gap-1.5 rounded border border-line bg-elevated px-3 py-1.5 text-xs font-medium text-ink hover:border-accent"
                >
                  <FolderSearch className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                  Elegir carpeta
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setSolutionAnalysis(analyzeSolutionFiles(SAMPLE_MONOREPO_FILES));
                  }}
                  className="inline-flex min-h-[38px] sm:min-h-0 items-center gap-1.5 rounded border border-line px-3 py-1.5 text-xs font-medium text-ink-muted hover:border-accent hover:text-ink"
                >
                  Ejemplo monorepo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setSolutionAnalysis(analyzeSolutionFiles(SAMPLE_LEGACY_DOTNET_FILES));
                  }}
                  className="inline-flex min-h-[38px] sm:min-h-0 items-center gap-1.5 rounded border border-line px-3 py-1.5 text-xs font-medium text-ink-muted hover:border-accent hover:text-ink"
                >
                  Ejemplo .NET y legacy
                </button>
              </div>

              <input
                ref={singleOrMultiFileRef}
                type="file"
                multiple
                accept=".json,.yml,.yaml,.txt,.toml,.mod,.xml,.csproj,.config,.gradle,.kts,Gemfile"
                onChange={(e) => {
                  const files = e.target.files ? Array.from(e.target.files) : [];
                  e.target.value = '';
                  if (files.length > 0) void processUploadedFileList(files);
                }}
                className="hidden"
              />
              <input
                ref={folderInputRef}
                type="file"
                multiple
                // @ts-expect-error webkitdirectory is supported in Chromium/Firefox/Safari browsers
                webkitdirectory=""
                onChange={(e) => {
                  const files = e.target.files ? Array.from(e.target.files) : [];
                  e.target.value = '';
                  if (files.length > 0) void processUploadedFileList(files);
                }}
                className="hidden"
              />
            </div>

            {solutionAnalysis && (
              <div className="rounded border border-line bg-canvas p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                    <Check className="h-4 w-4 text-accent-text shrink-0" aria-hidden="true" />
                    <span>
                      {solutionAnalysis.blueprint.apps.length} componentes y{' '}
                      {solutionAnalysis.blueprint.connections?.length ?? 0} flujos detectados
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleBuildFromSolution}
                    className="inline-flex min-h-[36px] sm:min-h-0 items-center gap-1.5 rounded bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-fg hover:bg-accent-hover"
                  >
                    <Workflow className="h-3.5 w-3.5" aria-hidden="true" />
                    Generar diagrama
                  </button>
                </div>

                <div className="text-[11px] font-mono text-ink-muted">
                  Archivos: {solutionAnalysis.analyzedFiles.join(', ')}
                </div>

                {solutionAnalysis.detectedLibraries.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-[11px] text-ink-muted">Tecnologías:</span>
                    {solutionAnalysis.detectedLibraries.map((lib) => (
                      <span
                        key={lib}
                        className="rounded border border-line bg-elevated px-1.5 py-0.5 text-[11px] text-ink"
                      >
                        {lib}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {errorMsg && (
              <div role="alert" className="rounded border border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                {errorMsg}
              </div>
            )}
          </div>
        )}

        {tab === 'json' && (
          <div className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-ink-muted">
                Pega un <code className="font-mono text-ink">package.json</code>, un Blueprint JSON o un archivo{' '}
                <code className="font-mono text-ink">.schemal.json</code>:
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setJsonInput(SAMPLE_BLUEPRINT_JSON);
                    setErrorMsg(null);
                  }}
                  className="rounded border border-line bg-elevated px-2 py-1 text-[11px] font-medium text-ink hover:border-accent"
                >
                  Cargar ejemplo
                </button>
                <button
                  type="button"
                  onClick={() => jsonFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded border border-line bg-elevated px-2 py-1 text-[11px] font-medium text-ink hover:border-accent"
                >
                  <FileUp className="h-3 w-3 text-ink-muted" aria-hidden="true" />
                  Subir .json
                </button>
                <input
                  ref={jsonFileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleUploadJson}
                  className="hidden"
                />
              </div>
            </div>

            <textarea
              rows={11}
              value={jsonInput}
              onChange={(e) => {
                setJsonInput(e.target.value);
                setErrorMsg(null);
              }}
              aria-label="Contenido JSON del diagrama"
              spellCheck={false}
              className="w-full rounded border border-line bg-[#0d1015] p-3 font-mono text-[11px] leading-relaxed text-slate-100 focus:border-accent focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-line bg-canvas px-3 py-2 text-xs">
              {previewSummary.valid ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-ink">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Check className="h-3.5 w-3.5 text-accent-text shrink-0" aria-hidden="true" />
                    {previewSummary.name}
                  </span>
                  <span className="text-[11px] tabular-nums text-ink-muted">
                    {previewSummary.nodes} componentes
                  </span>
                  <span className="text-[11px] tabular-nums text-ink-muted">
                    {previewSummary.zones} zonas
                  </span>
                  <span className="text-[11px] tabular-nums text-ink-muted">
                    {previewSummary.edges} flujos
                  </span>
                </div>
              ) : (
                <span className="text-amber-600 dark:text-amber-400 text-[11px] truncate">
                  {previewSummary.error}
                </span>
              )}

              <button
                type="button"
                disabled={!previewSummary.valid}
                onClick={handleBuildFromJson}
                className="inline-flex min-h-[36px] sm:min-h-0 items-center gap-1.5 rounded bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-fg hover:bg-accent-hover disabled:opacity-40"
              >
                <Workflow className="h-3.5 w-3.5" aria-hidden="true" />
                Generar diagrama
              </button>
            </div>

            {errorMsg && (
              <div role="alert" className="rounded border border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                {errorMsg}
              </div>
            )}
          </div>
        )}

        {tab === 'share' && (
          <div className="divide-y divide-line">
            <div className="p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">
                  Enlace para compartir
                </span>
                <button
                  type="button"
                  disabled={!shareUrl}
                  onClick={() => handleCopy(shareUrl, 'link')}
                  className="inline-flex items-center gap-1 rounded bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-fg hover:bg-accent-hover disabled:opacity-40"
                >
                  {copiedKey === 'link' ? (
                    <>
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Enlace copiado
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3 w-3" aria-hidden="true" />
                      Copiar enlace
                    </>
                  )}
                </button>
              </div>
              <input
                type="text"
                readOnly
                value={shareUrl}
                aria-label="Enlace compartible del diagrama"
                placeholder={
                  hasShareableNodes
                    ? ''
                    : 'Agrega al menos un componente al lienzo para generar un enlace'
                }
                onFocus={(e) => e.target.select()}
                className="w-full rounded border border-line bg-canvas px-2.5 py-1.5 font-mono text-[11px] text-ink-muted focus:outline-none"
              />
            </div>

            <div className="p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <Code2 className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  Blueprint JSON
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(shareBlueprintJson, 'json')}
                    className="inline-flex items-center gap-1 rounded border border-line bg-elevated px-2.5 py-1 text-[11px] font-medium text-ink hover:border-accent"
                  >
                    {copiedKey === 'json' ? (
                      <>
                        <Check className="h-3 w-3 text-accent-text" aria-hidden="true" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        Copiar JSON
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      try {
                        const blob = new Blob([shareBlueprintJson], {
                          type: 'application/json;charset=utf-8',
                        });
                        triggerDownload(blob, `${slug}.blueprint.json`);
                      } catch (err) {
                        setErrorMsg(
                          err instanceof Error ? err.message : 'No se pudo descargar el blueprint.'
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-fg hover:bg-accent-hover"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    Descargar .blueprint.json
                  </button>
                </div>
              </div>

              <pre className="max-h-56 overflow-auto rounded border border-line bg-[#0d1015] p-3 font-mono text-[11px] text-slate-200 leading-relaxed">
                {shareBlueprintJson}
              </pre>

              {errorMsg && (
                <div role="alert" className="rounded border border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                  {errorMsg}
                </div>
              )}
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
