import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST_PATH = resolve(ROOT_DIR, 'public', '.well-known', 'integrations.json');
const HEADERS_PATH = resolve(ROOT_DIR, 'public', '_headers');
const SOURCE_URL = 'https://geoscore.help/.well-known/integrations.json';

describe('integrations.sh v3 discovery manifest', () => {
  it('exists, parses cleanly as v3 JSON, and contains no CJK characters', () => {
    expect(existsSync(MANIFEST_PATH)).toBe(true);
    const raw = readFileSync(MANIFEST_PATH, 'utf8');
    expect(raw).not.toMatch(/[\u4e00-\u9fff]/);

    const manifest = JSON.parse(raw);
    expect(manifest.version).toBe(3);
    expect(typeof manifest.summary).toBe('string');
    expect(manifest.summary.trim().length).toBeGreaterThan(20);
    expect(Array.isArray(manifest.surfaces)).toBe(true);
    expect(manifest.surfaces).toHaveLength(2);
    expect(manifest.surfaces.map((s) => s.slug)).toEqual(['geoscore-cli', 'geoscore-mcp']);

    for (const surface of manifest.surfaces) {
      expect(surface.type).toBe('cli');
      expect(surface.basis).toEqual({ via: 'declared', source: SOURCE_URL });
      expect(surface.auth).toEqual({
        status: 'none',
        basis: { via: 'declared', source: SOURCE_URL },
      });
      expect(surface.packages).toEqual([
        { registryType: 'npm', identifier: 'geoscore', runtimeHint: 'npx' },
      ]);
    }
  });

  it('serves /.well-known/integrations.json as public cacheable JSON in public/_headers', () => {
    const headers = readFileSync(HEADERS_PATH, 'utf8');
    expect(headers).toContain('/.well-known/integrations.json');
    expect(headers).toContain('Content-Type: application/json; charset=utf-8');
    expect(headers).toContain('Cache-Control: public, max-age=3600');
  });
});
