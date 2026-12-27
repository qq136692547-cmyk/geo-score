import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildNpmPackages, REPO_ROOT } from '../scripts/build-npm-packages.mjs';

const TEST_OUT_DIR = resolve(REPO_ROOT, '.npm-dist-registry-test');
const CJK_REGEX = /[\u4E00-\u9FFF\u3000-\u303F\uFF01-\uFF60\uFFE0-\uFFE6]/;
const BANNED_CLAIM_REGEX = /(3\.4x|6\.1x|3\.8x|80%|citation lift)/i;
const REDDIT_REGEX = /\breddit\b|reddit\.com|redd\.it|subreddit/i;
const CHECK_REGEX = /\[CHECK\]/i;

describe('MCP Registry & Smithery Compatibility Configs', () => {
  let built;

  beforeAll(() => {
    built = buildNpmPackages(TEST_OUT_DIR);
  });

  afterAll(() => {
    rmSync(TEST_OUT_DIR, { recursive: true, force: true });
  });

  it('validates server.json against Official MCP Registry 2025-12-11 contract', () => {
    const serverPath = join(REPO_ROOT, 'server.json');
    expect(existsSync(serverPath)).toBe(true);

    const raw = readFileSync(serverPath, 'utf8');
    const server = JSON.parse(raw);
    const rootPkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'));

    expect(server.$schema).toBe('https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json');
    expect(server.name).toBe('io.github.qq136692547-cmyk/geo-score');
    expect(server.name).toMatch(/^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/);
    expect(server.description.length).toBeGreaterThanOrEqual(1);
    expect(server.description.length).toBeLessThanOrEqual(100);
    expect(server.version).toBe(rootPkg.version);
    expect(server.websiteUrl).toBe('https://geoscore.help/');

    expect(server.repository).toEqual({
      url: 'https://github.com/qq136692547-cmyk/geo-score',
      source: 'github',
      id: '1303141946',
    });

    expect(Array.isArray(server.packages)).toBe(true);
    expect(server.packages.length).toBeGreaterThanOrEqual(1);
    expect(server.packages[0]).toMatchObject({
      registryType: 'npm',
      registryBaseUrl: 'https://registry.npmjs.org',
      identifier: 'geoscore-mcp-server',
      version: rootPkg.version,
      runtimeHint: 'npx',
      transport: { type: 'stdio' },
    });

    expect(CJK_REGEX.test(raw)).toBe(false);
    expect(BANNED_CLAIM_REGEX.test(raw)).toBe(false);
    expect(REDDIT_REGEX.test(raw)).toBe(false);
    expect(CHECK_REGEX.test(raw)).toBe(false);
  });

  it('keeps mcpName synchronized across root package.json and both built npm packages', () => {
    const server = JSON.parse(readFileSync(join(REPO_ROOT, 'server.json'), 'utf8'));
    const rootPkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'));

    expect(rootPkg.mcpName).toBe(server.name);

    for (const pkgName of ['geoscore', 'geoscore-mcp-server']) {
      const pkg = JSON.parse(readFileSync(join(built.packages[pkgName].dir, 'package.json'), 'utf8'));
      expect(pkg.mcpName).toBe(server.name);
      expect(pkg.version).toBe(server.version);
    }
  });

  it('validates smithery.yaml as a pure local stdio manifest with no container runtime conflict', () => {
    const smitheryPath = join(REPO_ROOT, 'smithery.yaml');
    expect(existsSync(smitheryPath)).toBe(true);

    const raw = readFileSync(smitheryPath, 'utf8');
    expect(raw).toContain('type: "stdio"');
    expect(raw).toContain('commandFunction:');
    expect(raw).toContain('geoscore-mcp-server');
    expect(raw).not.toMatch(/runtime:\s*["']?container["']?/i);
    expect(raw).not.toMatch(/\bdockerfile:/i);

    expect(CJK_REGEX.test(raw)).toBe(false);
    expect(BANNED_CLAIM_REGEX.test(raw)).toBe(false);
    expect(REDDIT_REGEX.test(raw)).toBe(false);
    expect(CHECK_REGEX.test(raw)).toBe(false);
  });
});
