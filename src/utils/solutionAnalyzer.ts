import type {
  ArchitectureBlueprint,
  BlueprintApp,
  BlueprintConnection,
} from './blueprint';

export interface SolutionFileInput {
  name: string;
  relativePath?: string;
  content: string;
}

export interface SolutionAnalysisResult {
  blueprint: ArchitectureBlueprint;
  analyzedFiles: string[];
  detectedLibraries: string[];
}

interface DetectedServiceSpec {
  id: string;
  label: string;
  tech: string;
  role: 'frontend' | 'backend' | 'worker' | 'fullstack';
  subtitle: string;
  port?: string;
  libraries: string[];
  infraTargets: Array<{ tech: string; protocol: string; label?: string; port?: string }>;
}

const SUPPORTED_MANIFEST_NAMES = new Set([
  'package.json',
  'requirements.txt',
  'pyproject.toml',
  'go.mod',
  'pom.xml',
  'build.gradle',
  'build.gradle.kts',
  'composer.json',
  'gemfile',
  'packages.config',
  'appsettings.json',
  'docker-compose.yml',
  'docker-compose.yaml',
  'compose.yml',
  'compose.yaml',
]);

// Dependencias de terceros y salidas de compilación: no son servicios del proyecto.
const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'bin',
  'obj',
  'vendor',
  'venv',
  '.venv',
  'target',
  '.next',
]);

export function isSupportedSolutionFile(pathOrName: string): boolean {
  const segments = pathOrName.replace(/\\/g, '/').toLowerCase().split('/');
  const base = segments.pop() ?? '';
  if (segments.some((dir) => IGNORED_DIRS.has(dir))) return false;
  if (base.endsWith('.csproj')) return true;
  return SUPPORTED_MANIFEST_NAMES.has(base);
}

function getServiceDisplayName(file: SolutionFileInput, pkgName?: string): string {
  const cleanPath = (file.relativePath || file.name).replace(/\\/g, '/');
  const parts = cleanPath.split('/').filter(Boolean);
  if (parts.length >= 2) {
    const folder = parts[parts.length - 2];
    if (folder && folder !== '.' && folder !== 'src') {
      return pkgName && pkgName !== folder ? `${folder} (${pkgName})` : folder;
    }
  }
  return pkgName || file.name;
}

function sanitizeId(raw: string, prefix: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/^_+|_+$/g, '');
  return clean ? `${prefix}_${clean}` : `${prefix}_${Math.random().toString(36).slice(2, 6)}`;
}

function analyzePackageJson(file: SolutionFileInput): DetectedServiceSpec[] {
  const parsed = JSON.parse(file.content) as Record<string, unknown>;
  const deps = {
    ...(typeof parsed.dependencies === 'object' && parsed.dependencies ? parsed.dependencies : {}),
    ...(typeof parsed.devDependencies === 'object' && parsed.devDependencies
      ? parsed.devDependencies
      : {}),
  } as Record<string, string>;

  const keys = Object.keys(deps).map((k) => k.toLowerCase());
  const has = (...names: string[]) => names.some((n) => keys.includes(n));

  const pkgName = typeof parsed.name === 'string' ? parsed.name.trim() : undefined;
  const baseLabel = getServiceDisplayName(file, pkgName);

  const detectedLibs: string[] = [];
  const infraTargets: DetectedServiceSpec['infraTargets'] = [];

  // Databases
  if (has('pg', 'postgres', '@prisma/client', 'prisma') && !has('mysql2', 'mysql')) {
    if (has('@prisma/client', 'prisma')) detectedLibs.push('Prisma ORM');
    if (has('pg', 'postgres')) detectedLibs.push('pg');
    infraTargets.push({ tech: 'postgresql', protocol: 'SQL', label: 'PostgreSQL', port: '5432' });
  }
  if (has('mysql2', 'mysql')) {
    detectedLibs.push('MySQL Driver');
    infraTargets.push({ tech: 'mysql', protocol: 'SQL', label: 'MySQL', port: '3306' });
  }
  if (has('mongodb', 'mongoose')) {
    detectedLibs.push(has('mongoose') ? 'Mongoose' : 'MongoDB');
    infraTargets.push({ tech: 'mongodb', protocol: 'Wire/Query', label: 'MongoDB', port: '27017' });
  }
  if (has('sqlite3', 'better-sqlite3', '@libsql/client')) {
    detectedLibs.push('SQLite');
    infraTargets.push({ tech: 'sqlite', protocol: 'SQL', label: 'SQLite' });
  }
  if (has('@supabase/supabase-js')) {
    detectedLibs.push('Supabase SDK');
    infraTargets.push({ tech: 'supabase', protocol: 'REST / Realtime', label: 'Supabase' });
  }
  if (has('firebase', 'firebase-admin')) {
    detectedLibs.push('Firebase SDK');
    infraTargets.push({ tech: 'firebase', protocol: 'SDK / RPC', label: 'Firebase' });
  }
  if (has('@elastic/elasticsearch')) {
    detectedLibs.push('Elasticsearch');
    infraTargets.push({ tech: 'elasticsearch', protocol: 'HTTP Search', label: 'Elasticsearch', port: '9200' });
  }
  if (has('mssql', 'tedious')) {
    detectedLibs.push('MSSQL');
    infraTargets.push({ tech: 'mssql', protocol: 'TDS / SQL', label: 'SQL Server', port: '1433' });
  }
  if (has('oracledb')) {
    detectedLibs.push('OracleDB');
    infraTargets.push({ tech: 'oracle', protocol: 'SQL*Net', label: 'Oracle Database', port: '1521' });
  }
  if (has('mariadb')) {
    detectedLibs.push('MariaDB');
    infraTargets.push({ tech: 'mariadb', protocol: 'SQL', label: 'MariaDB', port: '3306' });
  }
  if (has('soap', 'strong-soap')) {
    detectedLibs.push('SOAP Client');
    infraTargets.push({ tech: 'soap-xml', protocol: 'SOAP / XML', label: 'SOAP / ESB Legacy' });
  }
  if (has('ssh2-sftp-client', 'basic-ftp')) {
    detectedLibs.push('FTP/SFTP');
    infraTargets.push({ tech: 'ftp-sftp', protocol: 'SFTP / Batch', label: 'Servidor FTP / SFTP', port: '22' });
  }
  if (has('ldapjs', 'activedirectory2')) {
    detectedLibs.push('LDAP / AD');
    infraTargets.push({ tech: 'ldap-ad', protocol: 'LDAP', label: 'Active Directory', port: '389' });
  }

  // Cache & Messaging
  if (has('redis', 'ioredis', '@upstash/redis', 'bullmq', 'bull')) {
    if (has('bullmq', 'bull')) detectedLibs.push('BullMQ');
    else detectedLibs.push('Redis');
    infraTargets.push({ tech: 'redis', protocol: 'Cache / Queue', label: 'Redis', port: '6379' });
  }
  if (has('kafkajs')) {
    detectedLibs.push('KafkaJS');
    infraTargets.push({ tech: 'kafka', protocol: 'Events', label: 'Apache Kafka', port: '9092' });
  }
  if (has('amqplib')) {
    detectedLibs.push('RabbitMQ');
    infraTargets.push({ tech: 'rabbitmq', protocol: 'AMQP', label: 'RabbitMQ', port: '5672' });
  }

  // Auth / Cloud / Observability / AI
  if (has('auth0', 'express-oauth2-jwt-bearer', 'next-auth', '@auth/core', '@clerk/nextjs')) {
    detectedLibs.push('Auth/OIDC');
    infraTargets.push({ tech: 'auth0', protocol: 'OIDC / JWT', label: 'Auth Provider' });
  }
  if (has('@aws-sdk/client-s3', 'aws-sdk', '@google-cloud/storage', '@azure/storage-blob')) {
    detectedLibs.push('Cloud Storage');
    infraTargets.push({ tech: 'object-storage', protocol: 'S3 / Blob', label: 'Object Storage' });
  }
  if (has('nodemailer', 'resend', '@sendgrid/mail')) {
    detectedLibs.push('Email SDK');
    infraTargets.push({ tech: 'email-service', protocol: 'SMTP / API', label: 'Email Service' });
  }
  if (has('prom-client', '@opentelemetry/api', '@sentry/node')) {
    detectedLibs.push('Observabilidad');
    infraTargets.push({ tech: 'prometheus', protocol: 'Metrics', label: 'Prometheus / Telemetry', port: '9090' });
  }
  if (has('openai')) {
    detectedLibs.push('OpenAI');
    infraTargets.push({ tech: 'openai', protocol: 'LLM API', label: 'OpenAI GPT' });
  }
  if (has('@anthropic-ai/sdk')) {
    detectedLibs.push('Anthropic Claude');
    infraTargets.push({ tech: 'anthropic', protocol: 'LLM API', label: 'Anthropic Claude' });
  }
  if (has('@google/generative-ai', '@google/genai')) {
    detectedLibs.push('Google Gemini');
    infraTargets.push({ tech: 'gemini', protocol: 'LLM API', label: 'Google Gemini' });
  }
  if (has('ollama')) {
    detectedLibs.push('Ollama');
    infraTargets.push({ tech: 'ollama', protocol: 'Local LLM', label: 'Ollama', port: '11434' });
  }
  if (has('langchain', '@langchain/core', '@langchain/langgraph')) {
    detectedLibs.push('LangChain/Graph');
    infraTargets.push({ tech: 'langchain', protocol: 'Agent Flow', label: 'Agente LangChain' });
  }
  if (has('@temporalio/client', '@temporalio/worker')) {
    detectedLibs.push('Temporal.io');
    infraTargets.push({ tech: 'temporal', protocol: 'Durable Workflow', label: 'Temporal Workflows', port: '7233' });
  }
  if (has('bullmq', 'bull')) {
    infraTargets.push({ tech: 'bullmq-worker', protocol: 'Jobs', label: 'Worker Pool (BullMQ)' });
  }
  if (has('node-cron', 'cron')) {
    detectedLibs.push('Cron Jobs');
    infraTargets.push({ tech: 'cron-scheduler', protocol: 'Cron Trigger', label: 'Job Scheduler' });
  }
  if (has('@pinecone-database/pinecone', '@qdrant/js-client-rest', 'chromadb')) {
    detectedLibs.push('Vector DB');
    infraTargets.push({ tech: 'vector-db', protocol: 'Embeddings', label: 'Vector DB' });
  }

  // Frontend vs Backend detection
  let frontTech: string | null = null;
  const frontLibs: string[] = [];
  if (has('next')) {
    frontTech = 'nextjs';
    frontLibs.push('Next.js');
  } else if (has('react', 'react-dom')) {
    frontTech = 'react';
    frontLibs.push('React');
  } else if (has('nuxt', 'vue')) {
    frontTech = 'vue';
    frontLibs.push('Vue.js');
  } else if (has('@angular/core')) {
    frontTech = 'angular';
    frontLibs.push('Angular');
  } else if (has('svelte', '@sveltejs/kit')) {
    frontTech = 'svelte';
    frontLibs.push('Svelte');
  } else if (has('jquery')) {
    frontTech = 'jquery-legacy';
    frontLibs.push('jQuery Legacy');
  }
  if (has('vite')) frontLibs.push('Vite');
  if (has('tailwindcss')) frontLibs.push('Tailwind');
  if (has('@tanstack/react-query')) frontLibs.push('React Query');
  if (has('zustand')) frontLibs.push('Zustand');

  let backTech: string | null = null;
  const backLibs: string[] = [];
  if (has('@nestjs/core')) {
    backTech = 'nestjs';
    backLibs.push('NestJS');
  } else if (has('express')) {
    backTech = 'express';
    backLibs.push('Express');
  } else if (has('@apollo/server', 'graphql')) {
    backTech = 'graphql';
    backLibs.push('GraphQL');
  } else if (has('fastify', 'hono', 'koa', '@trpc/server')) {
    backTech = 'nodejs';
    backLibs.push(has('fastify') ? 'Fastify' : has('hono') ? 'Hono' : has('koa') ? 'Koa' : 'tRPC');
  } else if (infraTargets.length > 0 && !frontTech) {
    backTech = 'nodejs';
    backLibs.push('Node.js');
  }
  if (has('socket.io', 'ws')) backLibs.push('WebSocket');
  if (has('typeorm', 'drizzle-orm', 'sequelize')) backLibs.push('ORM');

  const results: DetectedServiceSpec[] = [];

  if (frontTech && backTech) {
    // Monolithic package.json containing both client & server frameworks
    results.push({
      id: sanitizeId(`${baseLabel}_fe`, 'fe'),
      label: `${baseLabel} (UI)`,
      tech: frontTech,
      role: 'frontend',
      subtitle: frontLibs.join(', '),
      port: '5173',
      libraries: frontLibs,
      infraTargets: [],
    });
    results.push({
      id: sanitizeId(`${baseLabel}_be`, 'be'),
      label: `${baseLabel} (API)`,
      tech: backTech,
      role: 'backend',
      subtitle: backLibs.join(', '),
      port: '4000',
      libraries: [...backLibs, ...detectedLibs],
      infraTargets,
    });
  } else if (frontTech) {
    results.push({
      id: sanitizeId(baseLabel, frontTech === 'nextjs' ? 'fs' : 'fe'),
      label: baseLabel,
      tech: frontTech,
      role: frontTech === 'nextjs' && infraTargets.length > 0 ? 'fullstack' : 'frontend',
      subtitle: frontLibs.join(', '),
      port: frontTech === 'nextjs' ? '3000' : '5173',
      libraries: [...frontLibs, ...detectedLibs],
      infraTargets,
    });
  } else if (backTech) {
    results.push({
      id: sanitizeId(baseLabel, 'be'),
      label: baseLabel,
      tech: backTech,
      role: 'backend',
      subtitle: backLibs.join(', '),
      port: '4000',
      libraries: [...backLibs, ...detectedLibs],
      infraTargets,
    });
  }

  return results;
}

function analyzePythonManifest(file: SolutionFileInput): DetectedServiceSpec[] {
  const text = file.content.toLowerCase();
  const has = (kw: string) => text.includes(kw);
  const label = getServiceDisplayName(file);
  const libs: string[] = [];
  const infraTargets: DetectedServiceSpec['infraTargets'] = [];

  let tech = 'worker-generic';
  let role: DetectedServiceSpec['role'] = 'backend';

  if (has('fastapi')) {
    tech = 'fastapi';
    libs.push('FastAPI');
  } else if (has('django')) {
    tech = 'django';
    libs.push('Django');
  } else if (has('flask')) {
    tech = 'api-gateway';
    libs.push('Flask');
  } else if (has('apache-airflow') || has('airflow')) {
    tech = 'airflow';
    role = 'worker';
    libs.push('Apache Airflow');
  } else if (has('celery')) {
    tech = 'celery';
    role = 'worker';
    libs.push('Celery Workers');
  } else if (has('langgraph') || has('langchain')) {
    tech = 'langchain';
    libs.push('LangGraph / LangChain');
  } else {
    role = 'worker';
    libs.push('Python');
  }

  if (has('psycopg2') || has('asyncpg') || has('sqlalchemy')) {
    libs.push('SQLAlchemy/Postgres');
    infraTargets.push({ tech: 'postgresql', protocol: 'SQL', label: 'PostgreSQL', port: '5432' });
  }
  if (has('pymongo') || has('motor')) {
    libs.push('PyMongo');
    infraTargets.push({ tech: 'mongodb', protocol: 'Query', label: 'MongoDB', port: '27017' });
  }
  if (has('redis') || has('celery')) {
    libs.push(has('celery') ? 'Celery' : 'Redis');
    infraTargets.push({ tech: 'redis', protocol: 'Cache / Broker', label: 'Redis', port: '6379' });
  }
  if (has('kafka')) {
    libs.push('Kafka');
    infraTargets.push({ tech: 'kafka', protocol: 'Events', label: 'Apache Kafka', port: '9092' });
  }
  if (has('openai')) {
    libs.push('OpenAI');
    infraTargets.push({ tech: 'openai', protocol: 'LLM API', label: 'OpenAI GPT' });
  }
  if (has('anthropic')) {
    libs.push('Anthropic');
    infraTargets.push({ tech: 'anthropic', protocol: 'LLM API', label: 'Claude LLM' });
  }
  if (has('google-genai') || has('google-generativeai')) {
    libs.push('Gemini');
    infraTargets.push({ tech: 'gemini', protocol: 'LLM API', label: 'Google Gemini' });
  }
  if (has('ollama')) {
    libs.push('Ollama');
    infraTargets.push({ tech: 'ollama', protocol: 'Local LLM', label: 'Ollama', port: '11434' });
  }
  if ((has('langchain') || has('langgraph')) && tech !== 'langchain') {
    libs.push('LangChain');
    infraTargets.push({ tech: 'langchain', protocol: 'Agent Flow', label: 'Agente LangChain' });
  }
  if (has('temporalio')) {
    libs.push('Temporal');
    infraTargets.push({ tech: 'temporal', protocol: 'Workflow', label: 'Temporal.io', port: '7233' });
  }
  if (has('celery') && tech !== 'celery') {
    infraTargets.push({ tech: 'celery', protocol: 'Async Task', label: 'Celery Worker' });
  }
  if (has('chromadb') || has('qdrant') || has('pinecone') || has('pgvector')) {
    libs.push('Vector DB');
    infraTargets.push({ tech: 'vector-db', protocol: 'RAG', label: 'Vector DB' });
  }
  if (has('boto3')) {
    libs.push('Boto3');
    infraTargets.push({ tech: 'object-storage', protocol: 'S3', label: 'AWS S3' });
  }

  return [
    {
      id: sanitizeId(label, 'py'),
      label,
      tech,
      role,
      subtitle: libs.slice(0, 3).join(', '),
      port: tech === 'fastapi' || tech === 'django' ? '8000' : undefined,
      libraries: libs,
      infraTargets,
    },
  ];
}

function analyzeGoMod(file: SolutionFileInput): DetectedServiceSpec[] {
  const text = file.content.toLowerCase();
  const has = (kw: string) => text.includes(kw);
  const moduleMatch = file.content.match(/^module\s+([^\s]+)/m);
  const rawMod = moduleMatch?.[1]?.split('/').pop() || getServiceDisplayName(file);
  const libs: string[] = ['Go'];
  const infraTargets: DetectedServiceSpec['infraTargets'] = [];

  if (has('gin-gonic/gin')) libs.push('Gin');
  if (has('gofiber/fiber')) libs.push('Fiber');
  if (has('labstack/echo')) libs.push('Echo');
  if (has('google.golang.org/grpc')) libs.push('gRPC');

  if (has('pgx') || has('lib/pq') || has('gorm.io/driver/postgres')) {
    infraTargets.push({ tech: 'postgresql', protocol: 'SQL', label: 'PostgreSQL', port: '5432' });
  }
  if (has('go-redis')) {
    infraTargets.push({ tech: 'redis', protocol: 'Cache', label: 'Redis', port: '6379' });
  }
  if (has('kafka')) {
    infraTargets.push({ tech: 'kafka', protocol: 'Events', label: 'Apache Kafka', port: '9092' });
  }
  if (has('mongo-driver')) {
    infraTargets.push({ tech: 'mongodb', protocol: 'Query', label: 'MongoDB', port: '27017' });
  }

  return [
    {
      id: sanitizeId(rawMod, 'go'),
      label: rawMod,
      tech: 'go',
      role: 'backend',
      subtitle: libs.join(', '),
      port: '8080',
      libraries: libs,
      infraTargets,
    },
  ];
}

function analyzePomXml(file: SolutionFileInput): DetectedServiceSpec[] {
  const text = file.content.toLowerCase();
  const has = (kw: string) => text.includes(kw);
  const artifactMatch = file.content.match(/<artifactId>([^<]+)<\/artifactId>/);
  const label = artifactMatch?.[1] || getServiceDisplayName(file);
  const libs: string[] = [];
  const infraTargets: DetectedServiceSpec['infraTargets'] = [];

  const isLegacyJava = has('javax.servlet') || has('jakarta.servlet') || has('jaxws') || !has('spring-boot');
  if (has('spring-boot')) libs.push('Spring Boot');
  else if (has('javax.servlet') || has('jakarta')) libs.push('Jakarta EE / Tomcat');

  if (has('postgresql')) {
    libs.push('PostgreSQL');
    infraTargets.push({ tech: 'postgresql', protocol: 'JDBC/SQL', label: 'PostgreSQL', port: '5432' });
  }
  if (has('mysql')) {
    libs.push('MySQL');
    infraTargets.push({ tech: 'mysql', protocol: 'JDBC/SQL', label: 'MySQL', port: '3306' });
  }
  if (has('mariadb')) {
    libs.push('MariaDB');
    infraTargets.push({ tech: 'mariadb', protocol: 'JDBC/SQL', label: 'MariaDB', port: '3306' });
  }
  if (has('ojdbc') || has('oracle')) {
    libs.push('Oracle JDBC');
    infraTargets.push({ tech: 'oracle', protocol: 'JDBC / PL-SQL', label: 'Oracle Database', port: '1521' });
  }
  if (has('mssql-jdbc') || has('sqlserver')) {
    libs.push('SQL Server JDBC');
    infraTargets.push({ tech: 'mssql', protocol: 'JDBC / T-SQL', label: 'SQL Server', port: '1433' });
  }
  if (has('redis') || has('jedis') || has('lettuce')) {
    libs.push('Redis');
    infraTargets.push({ tech: 'redis', protocol: 'Cache', label: 'Redis', port: '6379' });
  }
  if (has('kafka')) {
    libs.push('Kafka');
    infraTargets.push({ tech: 'kafka', protocol: 'Events', label: 'Apache Kafka', port: '9092' });
  }
  if (has('activemq') || has('ibm.mq') || has('jms')) {
    libs.push('ActiveMQ / JMS');
    infraTargets.push({ tech: 'legacy-mq', protocol: 'JMS / MQ', label: 'Enterprise MQ', port: '61616' });
  }
  if (has('jaxws') || has('cxf') || has('axis')) {
    libs.push('SOAP / JAX-WS');
    infraTargets.push({ tech: 'soap-xml', protocol: 'SOAP / WSDL', label: 'SOAP Gateway' });
  }
  if (has('mongodb')) {
    libs.push('MongoDB');
    infraTargets.push({ tech: 'mongodb', protocol: 'Query', label: 'MongoDB', port: '27017' });
  }

  return [
    {
      id: sanitizeId(label, 'java'),
      label,
      tech: has('spring-boot') ? 'springboot' : isLegacyJava ? 'tomcat' : 'java',
      role: 'backend',
      subtitle: libs.slice(0, 3).join(', ') || 'Java Service',
      port: '8080',
      libraries: libs,
      infraTargets,
    },
  ];
}

function analyzeDotNetFile(file: SolutionFileInput): DetectedServiceSpec[] {
  const text = file.content.toLowerCase();
  const has = (kw: string) => text.includes(kw);
  const rawBase = file.name.replace(/\.(csproj|config|json)$/i, '');
  const label = rawBase === 'packages' || rawBase === 'appsettings' ? getServiceDisplayName(file) : rawBase;

  const isLegacyNet =
    has('net4') ||
    has('system.web') ||
    has('system.servicemodel') ||
    has('wcf') ||
    file.name.toLowerCase() === 'packages.config';

  const libs: string[] = [isLegacyNet ? '.NET Framework' : '.NET / ASP.NET Core'];
  const infraTargets: DetectedServiceSpec['infraTargets'] = [];

  if (has('entityframework')) libs.push('Entity Framework');
  if (has('dapper')) libs.push('Dapper');
  if (has('system.servicemodel') || has('wcf') || has('soap')) {
    libs.push('WCF / SOAP');
    infraTargets.push({ tech: 'soap-xml', protocol: 'WCF / SOAP', label: 'SOAP / WSDL' });
  }
  if (has('sqlclient') || has('sqlserver') || has('initial catalog=') || has('data source=')) {
    libs.push('SQL Server');
    infraTargets.push({ tech: 'mssql', protocol: 'T-SQL / ADO.NET', label: 'SQL Server', port: '1433' });
  }
  if (has('npgsql') || has('host=') && has('postgres')) {
    libs.push('Npgsql');
    infraTargets.push({ tech: 'postgresql', protocol: 'SQL', label: 'PostgreSQL', port: '5432' });
  }
  if (has('oracle.manageddataaccess') || has('oracle')) {
    libs.push('Oracle ODP.NET');
    infraTargets.push({ tech: 'oracle', protocol: 'SQL*Net', label: 'Oracle Database', port: '1521' });
  }
  if (has('pomelo') || has('mysqlconnector') || has('mysql.data')) {
    libs.push('MySQL');
    infraTargets.push({ tech: 'mysql', protocol: 'SQL', label: 'MySQL', port: '3306' });
  }
  if (has('stackexchange.redis') || has('redis')) {
    libs.push('StackExchange.Redis');
    infraTargets.push({ tech: 'redis', protocol: 'Cache', label: 'Redis', port: '6379' });
  }
  if (has('masstransit') || has('rabbitmq')) {
    libs.push(has('masstransit') ? 'MassTransit' : 'RabbitMQ');
    infraTargets.push({ tech: 'rabbitmq', protocol: 'AMQP', label: 'RabbitMQ', port: '5672' });
  }
  if (has('confluent.kafka')) {
    libs.push('Kafka');
    infraTargets.push({ tech: 'kafka', protocol: 'Events', label: 'Apache Kafka', port: '9092' });
  }
  if (has('azure.storage.blobs')) {
    libs.push('Azure Blob');
    infraTargets.push({ tech: 'object-storage', protocol: 'Blob SDK', label: 'Azure Blob Storage' });
  }
  if (has('serilog') || has('opentelemetry')) {
    libs.push('Telemetry');
    infraTargets.push({ tech: 'prometheus', protocol: 'Metrics / Logs', label: 'Observabilidad' });
  }
  if (has('directoryservices') || has('ldap')) {
    libs.push('Active Directory');
    infraTargets.push({ tech: 'ldap-ad', protocol: 'LDAP / Kerberos', label: 'Active Directory', port: '389' });
  }

  return [
    {
      id: sanitizeId(label, 'dotnet'),
      label,
      tech: isLegacyNet ? 'dotnet-framework' : 'dotnet',
      role: 'backend',
      subtitle: libs.slice(0, 3).join(', '),
      port: isLegacyNet ? '80' : '5000',
      libraries: libs,
      infraTargets,
    },
  ];
}

function analyzeComposerJson(file: SolutionFileInput): DetectedServiceSpec[] {
  const parsed = JSON.parse(file.content) as Record<string, unknown>;
  const req = {
    ...(typeof parsed.require === 'object' && parsed.require ? parsed.require : {}),
    ...(typeof parsed['require-dev'] === 'object' && parsed['require-dev'] ? parsed['require-dev'] : {}),
  } as Record<string, string>;
  const keys = Object.keys(req).map((k) => k.toLowerCase());
  const has = (kw: string) => keys.some((k) => k.includes(kw));

  const name = typeof parsed.name === 'string' ? parsed.name.split('/').pop() : undefined;
  const label = getServiceDisplayName(file, name);
  const libs: string[] = [];
  const infraTargets: DetectedServiceSpec['infraTargets'] = [];

  let tech = 'php';
  if (has('laravel/framework')) {
    tech = 'laravel';
    libs.push('Laravel');
  } else if (has('symfony/')) {
    tech = 'symfony';
    libs.push('Symfony');
  } else {
    libs.push('PHP');
  }

  if (has('doctrine')) libs.push('Doctrine ORM');
  if (has('predis') || has('phpredis')) {
    libs.push('Redis');
    infraTargets.push({ tech: 'redis', protocol: 'Cache', label: 'Redis', port: '6379' });
  }
  if (has('php-amqplib')) {
    libs.push('RabbitMQ');
    infraTargets.push({ tech: 'rabbitmq', protocol: 'AMQP', label: 'RabbitMQ', port: '5672' });
  }
  if (has('ext-soap') || has('soap')) {
    libs.push('SOAP');
    infraTargets.push({ tech: 'soap-xml', protocol: 'SOAP / XML', label: 'SOAP Service' });
  }
  if (has('mongodb')) {
    libs.push('MongoDB');
    infraTargets.push({ tech: 'mongodb', protocol: 'Query', label: 'MongoDB', port: '27017' });
  }
  if (has('ext-pdo_pgsql') || has('pgsql')) {
    infraTargets.push({ tech: 'postgresql', protocol: 'PDO / SQL', label: 'PostgreSQL', port: '5432' });
  } else {
    infraTargets.push({ tech: 'mysql', protocol: 'PDO / SQL', label: 'MySQL / MariaDB', port: '3306' });
  }

  return [
    {
      id: sanitizeId(label, 'php'),
      label,
      tech,
      role: 'backend',
      subtitle: libs.join(', '),
      port: '8000',
      libraries: libs,
      infraTargets,
    },
  ];
}

function analyzeGemfile(file: SolutionFileInput): DetectedServiceSpec[] {
  const text = file.content.toLowerCase();
  const has = (kw: string) => text.includes(kw);
  const label = getServiceDisplayName(file, 'Rails App');
  const libs: string[] = [has('rails') ? 'Ruby on Rails' : 'Ruby'];
  const infraTargets: DetectedServiceSpec['infraTargets'] = [];

  if (has('pg')) {
    libs.push('PostgreSQL');
    infraTargets.push({ tech: 'postgresql', protocol: 'ActiveRecord', label: 'PostgreSQL', port: '5432' });
  }
  if (has('mysql2')) {
    libs.push('MySQL');
    infraTargets.push({ tech: 'mysql', protocol: 'ActiveRecord', label: 'MySQL', port: '3306' });
  }
  if (has('sidekiq') || has('redis')) {
    libs.push(has('sidekiq') ? 'Sidekiq' : 'Redis');
    infraTargets.push({ tech: 'redis', protocol: 'Jobs / Cache', label: 'Redis', port: '6379' });
  }
  if (has('mongoid')) {
    libs.push('Mongoid');
    infraTargets.push({ tech: 'mongodb', protocol: 'Query', label: 'MongoDB', port: '27017' });
  }

  return [
    {
      id: sanitizeId(label, 'rb'),
      label,
      tech: 'rails',
      role: 'backend',
      subtitle: libs.join(', '),
      port: '3000',
      libraries: libs,
      infraTargets,
    },
  ];
}

interface ComposeParsed {
  services: Array<{
    name: string;
    image?: string;
    port?: string;
    dependsOn: string[];
  }>;
}

function parseDockerCompose(content: string): ComposeParsed {
  const lines = content.split(/\r?\n/);
  const services: ComposeParsed['services'] = [];
  let inServices = false;
  let servicesIndent = -1;
  let currentService: ComposeParsed['services'][number] | null = null;
  let serviceIndent = -1;
  let inDependsOn = false;
  let inPorts = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const indent = rawLine.search(/\S/);

    if (trimmed === 'services:' || trimmed.startsWith('services:')) {
      inServices = true;
      servicesIndent = indent;
      continue;
    }

    if (inServices && indent <= servicesIndent && !trimmed.startsWith('-')) {
      inServices = false;
      currentService = null;
      continue;
    }

    if (!inServices) continue;

    // Top-level service key inside services:
    if (
      (serviceIndent === -1 || indent === serviceIndent) &&
      trimmed.endsWith(':') &&
      !trimmed.startsWith('-')
    ) {
      serviceIndent = indent;
      const name = trimmed.slice(0, -1).trim();
      currentService = { name, dependsOn: [] };
      services.push(currentService);
      inDependsOn = false;
      inPorts = false;
      continue;
    }

    if (!currentService) continue;

    if (indent <= serviceIndent + 2 && !trimmed.startsWith('-')) {
      inDependsOn = false;
      inPorts = false;
    }

    if (trimmed.startsWith('image:')) {
      currentService.image = trimmed.slice('image:'.length).trim().replace(/["']/g, '');
    } else if (trimmed.startsWith('depends_on:')) {
      const inline = trimmed.match(/^depends_on:\s*\[(.*)\]/);
      if (inline) {
        currentService.dependsOn.push(
          ...inline[1].split(',').map((d) => d.trim().replace(/["']/g, '')).filter(Boolean)
        );
      }
      inDependsOn = !inline;
      inPorts = false;
    } else if (trimmed.startsWith('ports:')) {
      inPorts = true;
      inDependsOn = false;
    } else if (inDependsOn && trimmed.startsWith('-')) {
      const dep = trimmed.slice(1).trim().replace(/["']/g, '');
      if (dep) currentService.dependsOn.push(dep);
    } else if (inDependsOn && trimmed.endsWith(':')) {
      currentService.dependsOn.push(trimmed.slice(0, -1).trim());
    } else if (inPorts && trimmed.startsWith('-') && !currentService.port) {
      const portRaw = trimmed.slice(1).trim().replace(/["']/g, '');
      // "puerto", "host:contenedor" o "ip:host:contenedor"
      const parts = portRaw.split(':');
      const hostPort = parts[Math.max(0, parts.length - 2)];
      if (/^\d+$/.test(hostPort)) currentService.port = hostPort;
    }
  }

  return { services };
}

function guessTechFromCompose(name: string, image?: string): string {
  const hay = `${name} ${image ?? ''}`.toLowerCase();
  if (hay.includes('postgres')) return 'postgresql';
  if (hay.includes('mariadb')) return 'mariadb';
  if (hay.includes('mysql')) return 'mysql';
  if (hay.includes('mssql') || hay.includes('sqlserver')) return 'mssql';
  if (hay.includes('oracle')) return 'oracle';
  if (hay.includes('mongo')) return 'mongodb';
  if (hay.includes('redis')) return 'redis';
  if (hay.includes('kafka')) return 'kafka';
  if (hay.includes('activemq')) return 'legacy-mq';
  if (hay.includes('rabbit')) return 'rabbitmq';
  if (hay.includes('elastic')) return 'elasticsearch';
  if (hay.includes('tomcat')) return 'tomcat';
  if (hay.includes('httpd') || hay.includes('apache')) return 'apache-http';
  if (hay.includes('nginx')) return 'nginx';
  if (hay.includes('dotnet') || hay.includes('aspnet')) return 'dotnet';
  if (hay.includes('php')) return 'php';
  if (hay.includes('grafana')) return 'grafana';
  if (hay.includes('prom')) return 'prometheus';
  if (hay.includes('n8n')) return 'n8n';
  if (hay.includes('airflow')) return 'airflow';
  if (hay.includes('temporal')) return 'temporal';
  if (hay.includes('celery')) return 'celery';
  if (hay.includes('ollama')) return 'ollama';
  if (hay.includes('vllm') || hay.includes('text-generation-inference')) return 'vllm';
  if (hay.includes('qwen')) return 'qwen';
  if (hay.includes('dgx')) return 'dgx-spark';
  if (hay.includes('keycloak')) return 'keycloak';
  if (hay.includes('minio') || hay.includes('localstack')) return 'object-storage';
  if (hay.includes('web') || hay.includes('front') || hay.includes('client')) return 'react';
  if (hay.includes('api') || hay.includes('back') || hay.includes('server')) return 'nodejs';
  return 'docker';
}

/**
 * Une los manifiestos que describen un mismo servicio: los .NET (.csproj + appsettings.json +
 * packages.config) y los Python (requirements.txt + pyproject.toml) de una misma carpeta.
 * Dos .csproj siguen siendo dos servicios.
 */
function mergeSameFolderSpecs(
  entries: Array<{ dir: string; base: string; spec: DetectedServiceSpec }>
): DetectedServiceSpec[] {
  const isCompanion = (base: string) =>
    base === 'appsettings.json' ||
    base === 'packages.config' ||
    base === 'requirements.txt' ||
    base === 'pyproject.toml';
  const familyOf = (base: string) =>
    base === 'requirements.txt' || base === 'pyproject.toml'
      ? 'python'
      : base.endsWith('.csproj') || isCompanion(base)
      ? 'dotnet'
      : null;

  const result: DetectedServiceSpec[] = [];
  const primaryByKey = new Map<string, DetectedServiceSpec>();
  // Los .csproj primero, para que aporten el nombre del servicio
  const ordered = [...entries].sort((a, b) => Number(isCompanion(a.base)) - Number(isCompanion(b.base)));

  for (const { dir, base, spec } of ordered) {
    const family = familyOf(base);
    const key = `${family}:${dir}`;
    const primary = family ? primaryByKey.get(key) : undefined;
    if (!primary || !isCompanion(base)) {
      if (family && !primary) primaryByKey.set(key, spec);
      result.push(spec);
      continue;
    }

    if (primary.tech === 'worker-generic' || spec.tech === 'dotnet-framework') {
      primary.tech = spec.tech;
      primary.role = spec.role;
      primary.port = spec.port;
    }
    const generic = new Set(
      [
        primary.tech === 'dotnet-framework' ? '.NET / ASP.NET Core' : '',
        primary.tech !== 'worker-generic' ? 'Python' : '',
      ].filter(Boolean)
    );
    primary.libraries = [...new Set([...primary.libraries, ...spec.libraries])].filter(
      (lib) => !generic.has(lib)
    );
    primary.subtitle = primary.libraries.slice(0, 3).join(', ');
    for (const target of spec.infraTargets) {
      if (!primary.infraTargets.some((t) => t.tech === target.tech)) {
        primary.infraTargets.push(target);
      }
    }
  }
  return result;
}

/**
 * Analyzes one or more real solution manifest files (`package.json`, `docker-compose.yml`,
 * `requirements.txt`, `pyproject.toml`, `go.mod`, `pom.xml`) and constructs a complete
 * fullstack ArchitectureBlueprint ready to render and animate.
 */
export function analyzeSolutionFiles(files: SolutionFileInput[]): SolutionAnalysisResult {
  const validFiles = files.filter((f) => isSupportedSolutionFile(f.relativePath || f.name));
  if (validFiles.length === 0) {
    throw new Error(
      'No se encontraron archivos compatibles (package.json, docker-compose.yml, requirements.txt, go.mod, pom.xml).'
    );
  }

  const entries: Array<{ dir: string; base: string; spec: DetectedServiceSpec }> = [];
  const composeServices: ComposeParsed['services'] = [];
  const analyzedFiles: string[] = [];

  for (const file of validFiles) {
    const pathParts = (file.relativePath || file.name).replace(/\\/g, '/').split('/');
    const base = pathParts.pop()!.toLowerCase();
    const dir = pathParts.join('/');
    const addSpecs = (specs: DetectedServiceSpec[]) =>
      entries.push(...specs.map((spec) => ({ dir, base, spec })));

    try {
      if (base === 'package.json') {
        addSpecs(analyzePackageJson(file));
      } else if (base === 'requirements.txt' || base === 'pyproject.toml') {
        addSpecs(analyzePythonManifest(file));
      } else if (base === 'go.mod') {
        addSpecs(analyzeGoMod(file));
      } else if (base === 'pom.xml' || base === 'build.gradle' || base === 'build.gradle.kts') {
        addSpecs(analyzePomXml(file));
      } else if (base.endsWith('.csproj') || base === 'packages.config' || base === 'appsettings.json') {
        addSpecs(analyzeDotNetFile(file));
      } else if (base === 'composer.json') {
        addSpecs(analyzeComposerJson(file));
      } else if (base === 'gemfile') {
        addSpecs(analyzeGemfile(file));
      } else if (
        base === 'docker-compose.yml' ||
        base === 'docker-compose.yaml' ||
        base === 'compose.yml' ||
        base === 'compose.yaml'
      ) {
        composeServices.push(...parseDockerCompose(file.content).services);
      }
      analyzedFiles.push(file.relativePath || file.name);
    } catch (err) {
      console.warn(`No se pudo analizar ${file.relativePath || file.name}; omitiendo.`, err);
    }
  }

  const services = mergeSameFolderSpecs(entries);

  // Deduplicate service IDs when multiple subfolders share the same name
  const usedServiceIds = new Set<string>();
  for (const svc of services) {
    let uniqueId = svc.id;
    let suffix = 2;
    while (usedServiceIds.has(uniqueId)) {
      uniqueId = `${svc.id}_${suffix++}`;
    }
    svc.id = uniqueId;
    usedServiceIds.add(uniqueId);
  }

  const apps: BlueprintApp[] = [];
  const connections: BlueprintConnection[] = [];
  const allDetectedLibs = new Set<string>();
  const addedAppIds = new Set<string>();

  if (services.length > 0) {
    apps.push({
      id: 'sol_client',
      tech: 'web-browser',
      label: 'Navegador',
      subtitle: 'HTTPS',
      port: '443',
    });
    addedAppIds.add('sol_client');
  }

  // Add application services
  for (const svc of services) {
    svc.libraries.forEach((l) => allDetectedLibs.add(l));
    apps.push({
      id: svc.id,
      tech: svc.tech,
      label: svc.label,
      subtitle: svc.subtitle || svc.tech,
      port: svc.port,
      notes: svc.libraries.length > 0 ? svc.libraries.join(', ') : undefined,
      zone: svc.role === 'backend' || svc.role === 'worker' ? 'zone_apps' : undefined,
    });
    addedAppIds.add(svc.id);
  }

  // Connect Client -> Frontends (or Backends if no frontend)
  const frontends = services.filter((s) => s.role === 'frontend' || s.role === 'fullstack');
  const backends = services.filter((s) => s.role === 'backend' || s.role === 'worker');

  if (frontends.length > 0) {
    for (const fe of frontends) {
      connections.push({ from: 'sol_client', to: fe.id, protocol: 'HTTPS', direction: 'forward' });
      for (const be of backends) {
        connections.push({
          from: fe.id,
          to: be.id,
          protocol: be.libraries.includes('GraphQL') ? 'GraphQL' : 'REST / JSON',
          direction: 'bidirectional',
        });
      }
    }
  } else {
    for (const be of backends) {
      connections.push({ from: 'sol_client', to: be.id, protocol: 'REST / API', direction: 'bidirectional' });
    }
  }

  // Deduplicate shared infrastructure nodes across all services
  const infraByTech = new Map<string, string>();
  for (const svc of services) {
    for (const target of svc.infraTargets) {
      let infraId = infraByTech.get(target.tech);
      if (!infraId) {
        infraId = `infra_${target.tech}`;
        infraByTech.set(target.tech, infraId);
        if (!addedAppIds.has(infraId)) {
          apps.push({
            id: infraId,
            tech: target.tech,
            label: target.label || target.tech,
            port: target.port,
            zone: 'zone_data',
          });
          addedAppIds.add(infraId);
        }
      }
      connections.push({
        from: svc.id,
        to: infraId,
        protocol: target.protocol,
        direction: target.tech === 'prometheus' || target.tech === 'email-service' ? 'forward' : 'bidirectional',
      });
    }
  }

  // Merge docker-compose services if present
  const composeIdMap = new Map<string, string>();
  for (const cs of composeServices) {
    const guessedTech = guessTechFromCompose(cs.name, cs.image);
    allDetectedLibs.add(cs.image || guessedTech);

    // Reuse existing infra node if docker-compose declares the same DB/cache
    const existingInfraId = infraByTech.get(guessedTech);
    if (existingInfraId) {
      composeIdMap.set(cs.name, existingInfraId);
      continue;
    }

    const cid = sanitizeId(cs.name, 'dc');
    composeIdMap.set(cs.name, cid);
    if (!addedAppIds.has(cid)) {
      apps.push({
        id: cid,
        tech: guessedTech,
        label: cs.name,
        subtitle: cs.image || 'Docker Service',
        port: cs.port,
        zone: [
          'postgresql',
          'mysql',
          'mariadb',
          'mssql',
          'oracle',
          'mongodb',
          'redis',
          'kafka',
          'rabbitmq',
          'legacy-mq',
          'elasticsearch',
        ].includes(guessedTech)
          ? 'zone_data'
          : 'zone_apps',
      });
      addedAppIds.add(cid);
    }
  }

  for (const cs of composeServices) {
    const fromId = composeIdMap.get(cs.name);
    if (!fromId) continue;
    for (const dep of cs.dependsOn) {
      const toId = composeIdMap.get(dep);
      if (toId && toId !== fromId) {
        const exists = connections.some((c) => c.from === fromId && c.to === toId);
        if (!exists) {
          connections.push({
            from: fromId,
            to: toId,
            protocol: 'Docker Net',
            direction: 'bidirectional',
          });
        }
      }
    }
  }

  if (apps.length === 0 || (apps.length === 1 && apps[0].id === 'sol_client')) {
    throw new Error(
      'Se leyeron los archivos pero no se detectaron tecnologías o servicios reconocidos.'
    );
  }

  const zones = [];
  if (apps.some((a) => a.zone === 'zone_apps')) {
    zones.push({
      id: 'zone_apps',
      label: 'Backend',
      subtitle: 'Servicios y contenedores',
      color: '#22c55e',
    });
  }
  if (apps.some((a) => a.zone === 'zone_data')) {
    zones.push({
      id: 'zone_data',
      label: 'Datos y servicios externos',
      subtitle: 'Infraestructura',
      color: '#0284c7',
    });
  }

  const titleSuffix =
    analyzedFiles.length === 1 ? analyzedFiles[0] : `${analyzedFiles.length} archivos de solución`;

  return {
    blueprint: {
      name: `Solución (${titleSuffix})`,
      description: `Generado a partir de ${analyzedFiles.join(', ')}`,
      layout: 'LR',
      zones: zones.length > 0 ? zones : undefined,
      apps,
      connections,
    },
    analyzedFiles,
    detectedLibraries: Array.from(allDetectedLibs),
  };
}
