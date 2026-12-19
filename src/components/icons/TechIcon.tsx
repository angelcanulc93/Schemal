import {
  Activity,
  Bot,
  Box,
  Circle,
  Clock,
  Cloud,
  Code2,
  Cpu,
  Database,
  Diamond,
  FileCode2,
  FileText,
  Filter,
  FolderKanban,
  GitBranch,
  Globe,
  HardDrive,
  KeyRound,
  Layers,
  Lock,
  Mail,
  Monitor,
  Network,
  Search,
  Server,
  Shield,
  Smartphone,
  Sparkles,
  Square,
  Terminal,
  Webhook,
  Workflow,
  Zap,
} from 'lucide-react';
import {
  siAlibabacloud,
  siAmazonwebservices,
  siAngular,
  siAnthropic,
  siApache,
  siApacheairflow,
  siApachekafka,
  siApachetomcat,
  siAuth0,
  siCelery,
  siClaude,
  siCloudflare,
  siDjango,
  siDocker,
  siDotnet,
  siElasticsearch,
  siExpress,
  siFastapi,
  siFirebase,
  siGithubactions,
  siGithubcopilot,
  siGo,
  siGooglecloud,
  siGooglegemini,
  siGrafana,
  siGraphql,
  siHuggingface,
  siJetbrains,
  siJquery,
  siKeycloak,
  siKubernetes,
  siLangchain,
  siLaravel,
  siMariadb,
  siMeta,
  siMongodb,
  siMysql,
  siN8n,
  siNeovim,
  siNestjs,
  siNextdotjs,
  siNginx,
  siNodedotjs,
  siNvidia,
  siOllama,
  siOpenai,
  siOpenjdk,
  siPhp,
  siPostgresql,
  siPrisma,
  siPrometheus,
  siRabbitmq,
  siReact,
  siRedis,
  siRubyonrails,
  siSpringboot,
  siSqlite,
  siSupabase,
  siSvelte,
  siSymfony,
  siTailwindcss,
  siTemporal,
  siTerraform,
  siVercel,
  siVite,
  siVscodium,
  siVuedotjs,
  siWindsurf,
  siZapier,
  siZedindustries,
  type SimpleIcon,
} from 'simple-icons';
import type { IconKind } from '../../types/architecture';

const BRAND_ICONS: Record<string, SimpleIcon> = {
  siReact,
  siNextdotjs,
  siVuedotjs,
  siAngular,
  siSvelte,
  siTailwindcss,
  siVite,
  siNodedotjs,
  siNestjs,
  siExpress,
  siFastapi,
  siDjango,
  siGo,
  siSpringboot,
  siGraphql,
  siPostgresql,
  siMongodb,
  siMysql,
  siSqlite,
  siSupabase,
  siFirebase,
  siRedis,
  siApachekafka,
  siRabbitmq,
  siAmazonwebservices,
  siGooglecloud,
  siCloudflare,
  siVercel,
  siNginx,
  siDocker,
  siKubernetes,
  siTerraform,
  siGithubactions,
  siPrometheus,
  siGrafana,
  siAuth0,
  siKeycloak,
  siOpenai,
  siHuggingface,
  siElasticsearch,
  siPrisma,
  siDotnet,
  siPhp,
  siLaravel,
  siSymfony,
  siRubyonrails,
  siJquery,
  siApache,
  siApachetomcat,
  siMariadb,
  siOpenjdk,
  siN8n,
  siApacheairflow,
  siTemporal,
  siCelery,
  siLangchain,
  siAnthropic,
  siGooglegemini,
  siOllama,
  siZapier,
  siNvidia,
  siClaude,
  siVscodium,
  siJetbrains,
  siNeovim,
  siWindsurf,
  siZedindustries,
  siGithubcopilot,
  siMeta,
  siAlibabacloud,
};

export const GENERIC_ICON_OPTIONS = [
  { key: 'globe', label: 'Web' },
  { key: 'smartphone', label: 'App móvil' },
  { key: 'monitor', label: 'Escritorio' },
  { key: 'server', label: 'Servidor' },
  { key: 'network', label: 'Balanceador' },
  { key: 'database', label: 'Base de datos' },
  { key: 'hard-drive', label: 'Archivos' },
  { key: 'cloud', label: 'Nube' },
  { key: 'shield', label: 'Firewall' },
  { key: 'lock', label: 'Inicio de sesión' },
  { key: 'key', label: 'Claves' },
  { key: 'zap', label: 'Caché' },
  { key: 'workflow', label: 'Cola de mensajes' },
  { key: 'cpu', label: 'Proceso' },
  { key: 'bot', label: 'Agente' },
  { key: 'activity', label: 'Monitoreo' },
  { key: 'search', label: 'Búsqueda' },
  { key: 'mail', label: 'Correo' },
  { key: 'webhook', label: 'Webhook' },
  { key: 'box', label: 'Contenedor' },
  { key: 'layers', label: 'Capa' },
  { key: 'terminal', label: 'Terminal' },
  { key: 'clock', label: 'Programador' },
  { key: 'git-branch', label: 'Decisión' },
  { key: 'filter', label: 'Filtro' },
  { key: 'file-text', label: 'Documento' },
  { key: 'sparkles', label: 'Generación' },
  { key: 'file-code', label: 'XML' },
  { key: 'code', label: 'Editor de código' },
  { key: 'folder', label: 'Carpeta' },
] as const;

const DARK_BRAND_KEYS = new Set([
  'siNextdotjs',
  'siExpress',
  'siVercel',
  'siOpenai',
  'siGithubactions',
  'siGithubcopilot',
  'siOllama',
  'siAnthropic',
  'siLangchain',
  'siTemporal',
  'siSymfony',
  'siJetbrains',
  'siAmazonwebservices',
  'siAngular',
  'siApachekafka',
  'siDjango',
  'siMariadb',
  'siOpenjdk',
  'siPrisma',
  'siSqlite',
  'siWindsurf',
]);

interface TechIconProps {
  iconKind: IconKind;
  iconKey: string;
  color?: string;
  className?: string;
}

export function TechIcon({ iconKind, iconKey, color, className = 'h-5 w-5' }: TechIconProps) {
  if (iconKind === 'brand') {
    const icon = BRAND_ICONS[iconKey];
    if (icon) {
      const isTooDarkForDarkMode = DARK_BRAND_KEYS.has(iconKey);
      return (
        <svg
          role="img"
          viewBox="0 0 24 24"
          className={`${className} ${
            isTooDarkForDarkMode ? 'text-slate-900 dark:text-slate-100 fill-current' : ''
          }`}
          fill={isTooDarkForDarkMode ? 'currentColor' : `#${icon.hex}`}
          aria-label={icon.title}
        >
          <path d={icon.path} />
        </svg>
      );
    }
  }

  const iconStyle = color ? { color } : undefined;
  switch (iconKey) {
    case 'globe':
      return <Globe className={className} style={iconStyle} />;
    case 'smartphone':
      return <Smartphone className={className} style={iconStyle} />;
    case 'monitor':
      return <Monitor className={className} style={iconStyle} />;
    case 'server':
      return <Server className={className} style={iconStyle} />;
    case 'network':
      return <Network className={className} style={iconStyle} />;
    case 'database':
      return <Database className={className} style={iconStyle} />;
    case 'hard-drive':
      return <HardDrive className={className} style={iconStyle} />;
    case 'cloud':
      return <Cloud className={className} style={iconStyle} />;
    case 'shield':
      return <Shield className={className} style={iconStyle} />;
    case 'lock':
      return <Lock className={className} style={iconStyle} />;
    case 'key':
      return <KeyRound className={className} style={iconStyle} />;
    case 'zap':
      return <Zap className={className} style={iconStyle} />;
    case 'workflow':
      return <Workflow className={className} style={iconStyle} />;
    case 'cpu':
      return <Cpu className={className} style={iconStyle} />;
    case 'bot':
      return <Bot className={className} style={iconStyle} />;
    case 'activity':
      return <Activity className={className} style={iconStyle} />;
    case 'search':
      return <Search className={className} style={iconStyle} />;
    case 'mail':
      return <Mail className={className} style={iconStyle} />;
    case 'webhook':
      return <Webhook className={className} style={iconStyle} />;
    case 'box':
      return <Box className={className} style={iconStyle} />;
    case 'layers':
      return <Layers className={className} style={iconStyle} />;
    case 'terminal':
      return <Terminal className={className} style={iconStyle} />;
    case 'clock':
      return <Clock className={className} style={iconStyle} />;
    case 'git-branch':
      return <GitBranch className={className} style={iconStyle} />;
    case 'filter':
      return <Filter className={className} style={iconStyle} />;
    case 'file-text':
      return <FileText className={className} style={iconStyle} />;
    case 'sparkles':
      return <Sparkles className={className} style={iconStyle} />;
    case 'file-code':
      return <FileCode2 className={className} style={iconStyle} />;
    case 'code':
      return <Code2 className={className} style={iconStyle} />;
    case 'circle':
      return <Circle className={className} style={iconStyle} />;
    case 'square':
      return <Square className={className} style={iconStyle} />;
    case 'diamond':
      return <Diamond className={className} style={iconStyle} />;
    case 'folder':
      return <FolderKanban className={className} style={iconStyle} />;
    default:
      return <Server className={className} style={iconStyle} />;
  }
}
