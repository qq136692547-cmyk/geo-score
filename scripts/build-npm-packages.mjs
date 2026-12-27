/**
 * Build standalone zero-dependency npm packages (`geoscore` and `geoscore-mcp-server`)
 * into `<repo>/.npm-dist/` (or a custom output directory) without mixing Astro
 * or frontend dependencies from the root website package.json.
 */
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
export const REPO_ROOT = resolve(__dirname, '..');

export const CORE_LIB_FILES = [
  'auditEngine.js',
  'scoring.js',
  'recommendations.js',
  'text-utils.js',
  'node-fetcher.js',
  'node-scanner.js',
  'fixGenerator.js',
];

export const CLI_ONLY_FILES = ['cli.js'];

const REPO_URL = 'https://github.com/qq136692547-cmyk/geo-score';
const HOMEPAGE_URL = 'https://geoscore.help/';
const MCP_REGISTRY_NAME = 'io.github.qq136692547-cmyk/geo-score';

function buildCliReadme() {
  return `# GeoScore CLI & MCP Server

Deterministic, zero-LLM **Generative Engine Optimization (GEO)** technical auditor that scores website readiness for AI search engines (0–100 across **11 weighted dimensions and 85 deterministic checks**), plus **8 negative content signal checks** and **6 adversarial prompt-injection checks**.

- Website & free online analyzer: ${HOMEPAGE_URL}
- Source repository (MIT): ${REPO_URL}

## Quick Start

\`\`\`bash
# Run a terminal GEO audit
npx -y geoscore https://example.com

# Output structured JSON or an HTML report
npx -y geoscore https://example.com --json
npx -y geoscore https://example.com --html

# Generate deployable fix files into ./geo-fixes/ (llms.txt, robots.txt, json-ld-schema.html)
npx -y geoscore https://example.com --fix

# Print numeric score only (for CI pipelines)
npx -y geoscore https://example.com --quiet
\`\`\`

Or install globally:

\`\`\`bash
npm install -g geoscore
geoscore https://example.com
\`\`\`

## Stdio MCP Server

This package also exposes the \`geoscore-mcp\` binary over stdio JSON-RPC 2.0 (MCP \`2024-11-05\`). For the standalone MCP server package, use \`geoscore-mcp-server\`:

\`\`\`json
{
  "mcpServers": {
    "geoscore": {
      "command": "npx",
      "args": ["-y", "geoscore-mcp-server"]
    }
  }
}
\`\`\`

Tools provided:
- \`audit_url\` — Audit any URL across 11 weighted dimensions (85 checks), 8 negative content checks, and 6 prompt-injection checks (\`format\`: \`"full"\` | \`"summary"\` | \`"json"\`).
- \`generate_fixes\` — Generate tailored \`llms.txt\`, \`robots.txt\`, and JSON-LD fix drafts for the target site.

## What It Checks

- **RFC 9309 \`robots.txt\` specificity** across 20 AI bots (\`GPTBot\`, \`OAI-SearchBot\`, \`ChatGPT-User\`, \`ClaudeBot\`, \`Claude-SearchBot\`, \`PerplexityBot\`, \`Google-Extended\`, \`CCBot\`, and more).
- **\`/llms.txt\`, \`/sitemap.xml\`, and AI discovery endpoints** (\`/.well-known/ai.txt\`, \`/ai/summary.json\`, \`/ai/faq.json\`).
- **JSON-LD schema parsing** (\`Organization\`, \`Article\`/\`NewsArticle\`/\`BlogPosting\`, \`FAQPage\`, \`HowTo\` and property depth).
- **Content quality, E-E-A-T, citation readiness, freshness, negative signals, and prompt-injection checks**.

## Requirements & License

- Requires **Node.js 18+** (uses native \`fetch\` and Node built-ins; **zero third-party runtime dependencies**).
- Core CLI, MCP server, Chrome MV3 Side Panel extension, and single-page web analyzer are **free and MIT open-source**; optional scheduled cloud monitoring plans start at \`$9/mo\` alongside a \`$49\` one-time Fix Pack on ${HOMEPAGE_URL}.
`;
}

function buildMcpReadme() {
  return `# GeoScore MCP Server (\`geoscore-mcp-server\`)

Zero-dependency **Model Context Protocol (MCP)** stdio server (\`2024-11-05\`, JSON-RPC 2.0) for **Generative Engine Optimization (GEO)** technical auditing and fix-file generation.

- Website & free online analyzer: ${HOMEPAGE_URL}
- Source repository (MIT): ${REPO_URL}

## Quick Setup (Cursor, Claude Desktop, Claude Code, Windsurf, LobeHub)

Add \`geoscore-mcp-server\` to your MCP client configuration:

\`\`\`json
{
  "mcpServers": {
    "geoscore": {
      "command": "npx",
      "args": ["-y", "geoscore-mcp-server"]
    }
  }
}
\`\`\`

Or run directly from the command line:

\`\`\`bash
npx -y geoscore-mcp-server
\`\`\`

## Exposed MCP Tools

### 1. \`audit_url\`
Runs a deterministic, zero-LLM technical GEO audit on a target URL and returns a 0–100 score across **11 weighted dimensions (85 checks)**, plus **8 negative content signal checks**, **6 adversarial prompt-injection checks**, and prioritized recommendations.

- \`url\` *(string, required)*: Target URL to audit (e.g. \`https://example.com\`).
- \`format\` *(string, optional)*: \`"full"\` (default), \`"summary"\`, or \`"json"\`.

### 2. \`generate_fixes\`
Audits the target site and returns tailored, ready-to-deploy fix drafts for:
- \`llms.txt\`
- \`robots.txt\` (RFC 9309 rules for 20 AI crawlers)
- JSON-LD structured data (\`json-ld-schema.html\`)

## Requirements & License

- Requires **Node.js 18+** (zero third-party runtime dependencies).
- Free **MIT open-source** MCP server, CLI, Chrome MV3 extension, and single-page web analyzer, alongside optional paid cloud monitoring plans starting at \`$9/mo\` and a \`$49\` one-time Fix Pack on ${HOMEPAGE_URL}.
`;
}

function copyChecked(src, dest, makeExecutable = false) {
  if (!existsSync(src)) {
    throw new Error(`Missing required source file for npm package build: ${src}`);
  }
  mkdirSync(dirname(dest), { recursive: true });
  if (makeExecutable) {
    const normalized = readFileSync(src, 'utf8').replace(/\r\n/g, '\n');
    writeFileSync(dest, normalized, 'utf8');
    chmodSync(dest, 0o755);
  } else {
    copyFileSync(src, dest);
  }
}

/**
 * Assemble standalone zero-dependency npm package directories (`geoscore` and `geoscore-mcp-server`).
 *
 * @param {string} [outDir] Target staging directory (defaults to `<repo>/.npm-dist`)
 * @returns {{ outDir: string, packages: Record<string, { dir: string, files: string[] }> }}
 */
export function buildNpmPackages(outDir = resolve(REPO_ROOT, '.npm-dist')) {
  const rootPkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'));
  const version = rootPkg.version;
  const analyzersDir = join(REPO_ROOT, 'src', 'lib', 'analyzers');
  const analyzerFiles = readdirSync(analyzersDir)
    .filter((name) => name.endsWith('.js'))
    .sort();

  const packageDefs = [
    {
      name: 'geoscore',
      description:
        'Zero-dependency GEO audit CLI and stdio MCP server checking 85 deterministic AI search readiness signals across 11 dimensions',
      bin: {
        geoscore: 'bin/geoscore.mjs',
        'geoscore-mcp': 'bin/geoscore-mcp.mjs',
      },
      bins: ['geoscore.mjs', 'geoscore-mcp.mjs'],
      includeCli: true,
      keywords: [
        'geo',
        'seo',
        'ai-search',
        'llms-txt',
        'robots-txt',
        'json-ld',
        'mcp',
        'mcp-server',
        'audit',
        'cli',
      ],
      readme: buildCliReadme(),
    },
    {
      name: 'geoscore-mcp-server',
      description:
        'Zero-dependency stdio MCP server for Generative Engine Optimization (GEO) technical auditing and llms.txt/robots.txt/JSON-LD fix generation',
      bin: {
        'geoscore-mcp-server': 'bin/geoscore-mcp.mjs',
      },
      bins: ['geoscore-mcp.mjs'],
      includeCli: false,
      keywords: [
        'mcp',
        'mcp-server',
        'model-context-protocol',
        'geo',
        'seo',
        'ai-search',
        'llms-txt',
        'robots-txt',
        'audit',
      ],
      readme: buildMcpReadme(),
    },
  ];

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  const packages = {};

  for (const def of packageDefs) {
    const pkgDir = join(outDir, def.name);
    mkdirSync(pkgDir, { recursive: true });
    const copied = [];

    for (const binFile of def.bins) {
      copyChecked(
        join(REPO_ROOT, 'bin', binFile),
        join(pkgDir, 'bin', binFile),
        true
      );
      copied.push(`bin/${binFile}`);
    }

    const libFiles = def.includeCli
      ? [...CORE_LIB_FILES, ...CLI_ONLY_FILES]
      : CORE_LIB_FILES;

    for (const file of libFiles) {
      copyChecked(
        join(REPO_ROOT, 'src', 'lib', file),
        join(pkgDir, 'src', 'lib', file)
      );
      copied.push(`src/lib/${file}`);
    }

    for (const analyzer of analyzerFiles) {
      copyChecked(
        join(analyzersDir, analyzer),
        join(pkgDir, 'src', 'lib', 'analyzers', analyzer)
      );
      copied.push(`src/lib/analyzers/${analyzer}`);
    }

    copyChecked(join(REPO_ROOT, 'LICENSE'), join(pkgDir, 'LICENSE'));
    copied.push('LICENSE');

    writeFileSync(join(pkgDir, 'README.md'), def.readme, 'utf8');
    copied.push('README.md');

    const pkgJson = {
      name: def.name,
      version,
      description: def.description,
      type: 'module',
      license: 'MIT',
      mcpName: MCP_REGISTRY_NAME,
      homepage: HOMEPAGE_URL,
      repository: {
        type: 'git',
        url: `git+${REPO_URL}.git`,
      },
      bugs: {
        url: `${REPO_URL}/issues`,
      },
      engines: {
        node: '>=18.0.0',
      },
      bin: def.bin,
      files: ['bin', 'src/lib', 'LICENSE', 'README.md'],
      keywords: def.keywords,
      dependencies: {},
    };

    writeFileSync(
      join(pkgDir, 'package.json'),
      `${JSON.stringify(pkgJson, null, 2)}\n`,
      'utf8'
    );
    copied.push('package.json');

    packages[def.name] = { dir: pkgDir, files: copied };
  }

  return { outDir, packages };
}

const isMain =
  process.argv[1] && resolve(process.argv[1]) === resolve(__filename);

if (isMain) {
  const targetArg = process.argv[2];
  const outDir = targetArg ? resolve(targetArg) : resolve(REPO_ROOT, '.npm-dist');
  const result = buildNpmPackages(outDir);
  for (const [name, info] of Object.entries(result.packages)) {
    console.log(`Built ${name} (${info.files.length} files) -> ${info.dir}`);
  }
}
