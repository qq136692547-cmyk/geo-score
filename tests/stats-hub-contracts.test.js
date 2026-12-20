import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { alternates } from '../src/lib/hreflang.js';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const PAGES = join(ROOT, 'src', 'pages');

function extractProp(src, prop) {
  const m = src.match(new RegExp(`<Layout(?:Zh)?\\b[^>]*\\b${prop}="([^"]+)"`, 's'));
  return m ? m[1] : null;
}

describe('Dated Stats Hub (/geo-statistics-2026/ + /zh/geo-statistics-2026/)', () => {
  const targets = [
    { rel: 'src/pages/geo-statistics-2026.astro', abs: join(PAGES, 'geo-statistics-2026.astro'), isEn: true },
    { rel: 'src/pages/zh/geo-statistics-2026.astro', abs: join(PAGES, 'zh', 'geo-statistics-2026.astro'), isEn: false },
  ];

  for (const t of targets) {
    it(`${t.rel} satisfies title <=60, meta rules, tables, Dataset + FAQPage, RFC 9309, and red lines`, () => {
      expect(existsSync(t.abs)).toBe(true);
      const src = readFileSync(t.abs, 'utf8');

      const title = extractProp(src, 'title');
      expect(title, `${t.rel} missing title`).not.toBeNull();
      expect(title.length, `${t.rel} title length ${title.length}`).toBeLessThanOrEqual(60);

      const desc = extractProp(src, 'description');
      expect(desc, `${t.rel} missing description`).not.toBeNull();
      expect(desc.includes('>')).toBe(false);
      expect(desc.length, `${t.rel} desc length ${desc.length}`).toBeGreaterThanOrEqual(140);
      expect(desc.length, `${t.rel} desc length ${desc.length}`).toBeLessThanOrEqual(160);

      expect(src).toContain('<table');
      expect(src).toContain("'@type': 'Dataset'");
      expect(src).toContain("'@type': 'FAQPage'");
      expect(src).toContain('RFC 9309');
      expect(src).toContain('Allow:');
      expect(src).toContain('Disallow:');
      expect(src).toContain('324');
      expect(src).toContain('44');
      expect(src).toContain('2611.02643');

      // Red lines
      expect(src).not.toMatch(/v1\.8/i);
      expect(src).not.toContain('$6.75');
      expect(src).not.toContain('99.98%');
      expect(src).not.toContain('[CHECK]');
      expect(src).not.toMatch(/\b(?:3\.4x|6\.1x|3\.8x|80%|citation\s+lift)\b/i);
      expect(src).not.toMatch(/\breddit\b|reddit\.com/i);

      if (t.isEn) {
        expect(src).not.toMatch(/[\u4e00-\u9fff]/);
        expect(src).toContain('href="/"');
        expect(src).toContain('href="/tools/ai-readiness-score/"');
        expect(src).toContain('href="/tools/llms-txt-checker/"');
        expect(src).toContain('href="/pricing/"');
        expect(src).toContain('href="/fixpack/"');
        expect(src).toContain('href="/integrations/"');
        expect(src).toContain('href="/methodology/"');
      } else {
        expect(src).toContain('href="/zh/"');
        expect(src).toContain('href="/zh/tools/ai-readiness-score/"');
        expect(src).toContain('href="/zh/tools/llms-txt-checker/"');
        expect(src).toContain('href="/zh/pricing/"');
        expect(src).toContain('href="/zh/fixpack/"');
        expect(src).toContain('href="/zh/integrations/"');
        expect(src).toContain('href="/zh/methodology/"');
      }
    });
  }

  it('auto-discovers hreflang pair and registers in sitemap.xml, llms.txt, and llms-full.txt', () => {
    const alt = alternates('https://geoscore.help', '/geo-statistics-2026/');
    expect(alt).toEqual({
      en: 'https://geoscore.help/geo-statistics-2026/',
      zh: 'https://geoscore.help/zh/geo-statistics-2026/',
      xDefault: 'https://geoscore.help/geo-statistics-2026/',
    });

    const sitemap = readFileSync(join(ROOT, 'public', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('<loc>https://geoscore.help/geo-statistics-2026/</loc>');
    expect(sitemap).toContain('<loc>https://geoscore.help/zh/geo-statistics-2026/</loc>');
    expect((sitemap.match(/<loc>/g) || []).length).toBe(62);

    const llms = readFileSync(join(ROOT, 'public', 'llms.txt'), 'utf8');
    expect(llms).toContain('https://geoscore.help/geo-statistics-2026/');
    expect(llms).toContain('https://geoscore.help/zh/geo-statistics-2026/');

    const llmsFull = readFileSync(join(ROOT, 'public', 'llms-full.txt'), 'utf8');
    expect(llmsFull).toContain('https://geoscore.help/geo-statistics-2026/');
    expect(llmsFull).toContain('https://geoscore.help/zh/geo-statistics-2026/');
    expect(llmsFull).not.toMatch(/[\u4e00-\u9fff]/);
  });
});
