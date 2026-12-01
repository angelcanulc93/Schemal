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
  Sparkles,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 shadow-sm overflow-hidden">
        <div className="flex shrink-0 items-center justify-between border-b border-neutral-200 dark:border-neutral-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Share2 className="h-4 w-4 text-neutral-500 dark:text-neutral-400" />
            <div>
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Analizar Proyecto, JSON y Compartir
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Lee <code className="font-mono">package.json</code>, <code className="font-mono">.csproj</code>,{' '}
                <code className="font-mono">docker-compose.yml</code> o JSON para construir el diagrama.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded p-1.5 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex shrink-0 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/40 px-5 gap-4 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setTab('solution');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 border-b-2 py-2.5 text-xs font-medium transition-colors ${
              tab === 'solution'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
            }`}
          >
            <FolderSearch className="h-3.5 w-3.5" />
            Desde Archivos del Proyecto
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('json');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 border-b-2 py-2.5 text-xs font-medium transition-colors ${
              tab === 'json'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Pegar JSON / Blueprint
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('share');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 border-b-2 py-2.5 text-xs font-medium transition-colors ${
              tab === 'share'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            Compartir Diagrama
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
                  ? 'border-blue-600 bg-blue-600/5'
                  : 'border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900/40'
              }`}
            >
              <FolderSearch className="mx-auto h-7 w-7 text-neutral-400 mb-2" />
              <div className="text-xs font-semibold text-neutral-800 dark:text-neutral-100">
                Arrastra uno o varios archivos de tu solución aquí
              </div>
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                Compatible con <code className="font-mono">package.json</code>,{' '}
                <code className="font-mono">.csproj</code> / <code className="font-mono">appsettings.json</code>,{' '}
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
                  className="inline-flex items-center gap-1.5 rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  <FileUp className="h-3.5 w-3.5" />
                  Seleccionar Archivo(s)
                </button>
                <button
                  type="button"
                  onClick={() => folderInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <FolderSearch className="h-3.5 w-3.5 text-neutral-500" />
                  Escanear Carpeta
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setSolutionAnalysis(analyzeSolutionFiles(SAMPLE_MONOREPO_FILES));
                  }}
                  className="inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 px-3 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:border-blue-600"
                >
                  Demo Monorepo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setSolutionAnalysis(analyzeSolutionFiles(SAMPLE_LEGACY_DOTNET_FILES));
                  }}
                  className="inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-800 px-3 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:border-blue-600"
                >
                  Demo .NET + Legacy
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
              <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                    <Check className="h-4 w-4 text-blue-600 shrink-0" />
                    <span>
                      {solutionAnalysis.blueprint.apps.length} componentes y{' '}
                      {solutionAnalysis.blueprint.connections?.length ?? 0} flujos detectados
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleBuildFromSolution}
                    className="inline-flex items-center gap-1.5 rounded bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Armar Arquitectura
                  </button>
                </div>

                <div className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                  Archivos: {solutionAnalysis.analyzedFiles.join(', ')}
                </div>

                {solutionAnalysis.detectedLibraries.length > 0 && (
                  <div className="text-[11px] text-neutral-600 dark:text-neutral-300">
                    <span className="text-neutral-400">Tecnologías: </span>
                    <span className="font-mono">{solutionAnalysis.detectedLibraries.join(' · ')}</span>
                  </div>
                )}
              </div>
            )}

            {errorMsg && (
              <div className="rounded border border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                {errorMsg}
              </div>
            )}
          </div>
        )}

        {tab === 'json' && (
          <div className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-neutral-500 dark:text-neutral-400">
                Pega un <strong>package.json</strong>, un <strong>Blueprint JSON</strong> o un <strong>.schemal.json</strong>:
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setJsonInput(SAMPLE_BLUEPRINT_JSON);
                    setErrorMsg(null);
                  }}
                  className="rounded border border-neutral-200 dark:border-neutral-800 px-2 py-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  Cargar ejemplo
                </button>
                <button
                  type="button"
                  onClick={() => jsonFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded border border-neutral-200 dark:border-neutral-800 px-2 py-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <FileUp className="h-3 w-3 text-neutral-500" />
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
              spellCheck={false}
              className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-950 p-3 font-mono text-[11px] leading-relaxed text-neutral-100 focus:border-blue-600 focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 px-3 py-2 text-xs">
              {previewSummary.valid ? (
                <div className="flex items-center gap-2 text-neutral-700 dark:text-neutral-200">
                  <Check className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                  <span>
                    <strong>{previewSummary.name}</strong> · {previewSummary.nodes} apps ·{' '}
                    {previewSummary.zones} zonas · {previewSummary.edges} flujos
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
                className="inline-flex items-center gap-1.5 rounded bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Armar Diagrama
              </button>
            </div>

            {errorMsg && (
              <div className="rounded border border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                {errorMsg}
              </div>
            )}
          </div>
        )}

        {tab === 'share' && (
          <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
            <div className="p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  Enlace directo para compartir
                </span>
                <button
                  type="button"
                  disabled={!shareUrl}
                  onClick={() => handleCopy(shareUrl, 'link')}
                  className="inline-flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-700 disabled:opacity-40"
                >
                  {copiedKey === 'link' ? (
                    <>
                      <Check className="h-3 w-3" />
                      Enlace copiado
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3 w-3" />
                      Copiar enlace
                    </>
                  )}
                </button>
              </div>
              <input
                type="text"
                readOnly
                value={shareUrl}
                placeholder={
                  hasShareableNodes
                    ? ''
                    : 'Agrega al menos un componente al diagrama para generar un enlace compartible'
                }
                onFocus={(e) => e.target.select()}
                className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-2.5 py-1.5 font-mono text-[11px] text-neutral-600 dark:text-neutral-300 focus:outline-none"
              />
            </div>

            <div className="p-5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  <Code2 className="h-4 w-4 text-neutral-500" />
                  Manifiesto Blueprint JSON
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(shareBlueprintJson, 'json')}
                    className="inline-flex items-center gap-1 rounded border border-neutral-200 dark:border-neutral-800 px-2.5 py-1 text-[11px] font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    {copiedKey === 'json' ? (
                      <>
                        <Check className="h-3 w-3 text-blue-600" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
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
                    className="inline-flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-700"
                  >
                    <Download className="h-3 w-3" />
                    .blueprint.json
                  </button>
                </div>
              </div>

              <pre className="max-h-56 overflow-auto rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-950 p-3 font-mono text-[11px] text-neutral-200 leading-relaxed">
                {shareBlueprintJson}
              </pre>

              {errorMsg && (
                <div className="rounded border border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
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
