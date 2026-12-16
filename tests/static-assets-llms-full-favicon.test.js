import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

describe('Static discovery & browser fallback assets (favicon.ico + llms-full.txt)', () => {
  it('ships a valid multi-size public/favicon.ico with >= 3 icon entries', () => {
    const icoPath = join(ROOT, 'public', 'favicon.ico');
    expect(existsSync(icoPath)).toBe(true);

    const buf = readFileSync(icoPath);
    expect(buf.length).toBeGreaterThan(100);
    // ICO header: reserved=0 (LE uint16), type=1 (LE uint16)
    expect(buf.readUInt16LE(0)).toBe(0);
    expect(buf.readUInt16LE(2)).toBe(1);
    const count = buf.readUInt16LE(4);
    expect(count).toBeGreaterThanOrEqual(3);
  });

  it('ships a compliant pure-EN 0-CJK public/llms-full.txt registered in public/llms.txt', () => {
    const fullPath = join(ROOT, 'public', 'llms-full.txt');
    expect(existsSync(fullPath)).toBe(true);

    const full = readFileSync(fullPath, 'utf8');
    expect(full.startsWith('# GeoScore\n')).toBe(true);
    expect(full).toContain('npx geoscore');
    expect(full).toContain('geoscore-mcp');
    expect(full).toContain('$9/month');
    expect(full).toContain('$29/month');
    expect(full).toContain('$59/month');
    expect(full).toContain('$49');
    expect(full).toContain('https://geoscore.help/llms-full.txt');
    expect(full).toContain('https://geoscore.help/.well-known/integrations.json');
    expect(full).toContain('Allow:');

    for (const dim of [
      'AI Crawlability',
      'AI Guidance',
      'Structured Data',
      'Meta & Social',
      'Content Quality',
      'E-E-A-T',
      'Brand & Entity',
      'Citation Readiness',
      'Discovery Endpoints',
      'Agent-Friendliness',
      'Freshness & Maintenance',
    ]) {
      expect(full).toContain(dim);
    }

    // GeoScore red lines: 0-CJK, 0 retracted claims, 0 Reddit, 0 [CHECK]
    expect(full).not.toMatch(/[\u4e00-\u9fff]/);
    expect(full).not.toMatch(/\b(?:3\.4x|6\.1x|3\.8x|80%|citation lift)\b/i);
    expect(full).not.toMatch(/\breddit\b|reddit\.com/i);
    expect(full).not.toContain('[CHECK]');

    const llmsTxt = readFileSync(join(ROOT, 'public', 'llms.txt'), 'utf8');
    expect(llmsTxt).toContain('https://geoscore.help/llms-full.txt');
  });
});
