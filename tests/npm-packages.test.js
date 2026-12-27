import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildNpmPackages, REPO_ROOT } from '../scripts/build-npm-packages.mjs';

const TEST_OUT_DIR = resolve(REPO_ROOT, '.npm-dist-test');
const CJK_REGEX = /[\u4E00-\u9FFF\u3000-\u303F\uFF00-\uFFEF]/;
const BANNED_CLAIM_REGEX = /(3\.4x|6\.1x|3\.8x|80%|citation lift)/i;

function runMcpHandshake(binPath, cwd) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, [binPath], {
      cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`MCP handshake timed out. stderr=${stderr}`));
    }, 10_000);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
      const lines = stdout
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      if (lines.length >= 2) {
        clearTimeout(timer);
        child.kill();
        try {
          resolvePromise(lines.slice(0, 2).map((line) => JSON.parse(line)));
        } catch (err) {
          reject(err);
        }
      }
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });

    child.stdin.write(
      `${JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2024-11-05',
          capabilities: {},
          clientInfo: { name: 'vitest-smoke', version: '1.0.0' },
        },
      })}\n`
    );
    child.stdin.write(
      `${JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/list',
        params: {},
      })}\n`
    );
    child.stdin.end();
  });
}

describe('Zero-Dependency npm Packages (`geoscore` & `geoscore-mcp-server`)', () => {
  let built;

  beforeAll(() => {
    built = buildNpmPackages(TEST_OUT_DIR);
  });

  afterAll(() => {
    rmSync(TEST_OUT_DIR, { recursive: true, force: true });
  });

  it('produces valid zero-dependency manifests, shebangs, and English-only READMEs', () => {
    const rootPkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'));

    for (const pkgName of ['geoscore', 'geoscore-mcp-server']) {
      const pkgDir = built.packages[pkgName].dir;
      const pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
      const readme = readFileSync(join(pkgDir, 'README.md'), 'utf8');

      expect(pkg.name).toBe(pkgName);
      expect(pkg.version).toBe(rootPkg.version);
      expect(pkg.type).toBe('module');
      expect(pkg.license).toBe('MIT');
      expect(pkg.engines?.node).toBe('>=18.0.0');
      expect(pkg.dependencies).toEqual({});
      expect(pkg.files).not.toContain('public');
      expect(existsSync(join(pkgDir, 'public'))).toBe(false);
      expect(existsSync(join(pkgDir, 'node_modules'))).toBe(false);
      expect(JSON.stringify(pkg)).not.toMatch(/astro|tailwindcss|chart\.js/i);

      for (const binRelPath of Object.values(pkg.bin)) {
        const binContent = readFileSync(join(pkgDir, binRelPath), 'utf8');
        expect(/^#!\/usr\/bin\/env node\n/.test(binContent)).toBe(true);
      }

      expect(CJK_REGEX.test(readme)).toBe(false);
      expect(BANNED_CLAIM_REGEX.test(readme)).toBe(false);
    }

    expect(existsSync(join(built.packages.geoscore.dir, 'src/lib/cli.js'))).toBe(true);
    expect(existsSync(join(built.packages['geoscore-mcp-server'].dir, 'src/lib/cli.js'))).toBe(false);
  });

  it('executes `geoscore --help` cleanly without node_modules', () => {
    const cliPkgDir = built.packages.geoscore.dir;
    const res = spawnSync(process.execPath, [join(cliPkgDir, 'bin/geoscore.mjs'), '--help'], {
      cwd: cliPkgDir,
      encoding: 'utf8',
    });
    expect(res.status).toBe(0);
    expect(res.stdout).toContain('GeoScore CLI');
  });

  it('completes MCP stdio JSON-RPC handshake (`initialize` & `tools/list`) cleanly from both packages', async () => {
    const rootPkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'));

    for (const pkgName of ['geoscore', 'geoscore-mcp-server']) {
      const pkgDir = built.packages[pkgName].dir;
      const responses = await runMcpHandshake(join(pkgDir, 'bin/geoscore-mcp.mjs'), pkgDir);

      expect(responses).toHaveLength(2);
      expect(responses[0].result.serverInfo.name).toBe('geoscore');
      expect(responses[0].result.serverInfo.version).toBe(rootPkg.version);

      const toolNames = responses[1].result.tools.map((tool) => tool.name);
      expect(toolNames).toContain('audit_url');
      expect(toolNames).toContain('generate_fixes');
    }
  });
});
