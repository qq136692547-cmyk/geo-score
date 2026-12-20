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

describe('Use-Cases BOFU commercial pages (/use-cases/ + /zh/use-cases/)', () => {
  const targets = [
    { rel: 'src/pages/use-cases.astro', abs: join(PAGES, 'use-cases.astro'), isEn: true },
    { rel: 'src/pages/zh/use-cases.astro', abs: join(PAGES, 'zh', 'use-cases.astro'), isEn: false },
  ];

  for (const t of targets) {
    it(`${t.rel} satisfies title <=60, meta 140-160 (no >), table, FAQPage, targeted links, and red lines`, () => {
      expect(existsSync(t.abs)).toBe(true);
      const src = readFileSync(t.abs, 'utf8');

      const title = extractProp(src, 'title');
      expect(title).not.toBeNull();
      expect(title.length, `${t.rel} title length ${title.length}`).toBeLessThanOrEqual(60);

      const desc = extractProp(src, 'description');
      expect(desc).not.toBeNull();
      expect(desc.includes('>')).toBe(false);
      expect(desc.length, `${t.rel} description length ${desc.length}`).toBeGreaterThanOrEqual(140);
      expect(desc.length, `${t.rel} description length ${desc.length}`).toBeLessThanOrEqual(160);

      expect(src).toContain('<table');
      expect(src).toContain("'@type': 'FAQPage'");
      expect(src).toContain('RFC 9309');
      expect(src).toContain('Allow:');
      expect(src).toContain('Disallow:');

      // Hygiene & site red lines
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
        expect(src).toContain('href="/blog/geo-tracking-ai-visibility/"');
        expect(src).toContain('href="/blog/what-is-geo/"');
      } else {
        expect(src).toContain('href="/zh/"');
        expect(src).toContain('href="/zh/tools/ai-readiness-score/"');
        expect(src).toContain('href="/zh/integrations/"');
      }
    });
  }

  it('pairs /use-cases/ and /zh/use-cases/ via hreflang and registers in sitemap.xml, llms.txt, and llms-full.txt', () => {
    const alt = alternates('https://geoscore.help', '/use-cases/');
    expect(alt).toEqual({
      en: 'https://geoscore.help/use-cases/',
      zh: 'https://geoscore.help/zh/use-cases/',
      xDefault: 'https://geoscore.help/use-cases/',
    });

    const sitemap = readFileSync(join(ROOT, 'public', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('<loc>https://geoscore.help/use-cases/</loc>');
    expect(sitemap).toContain('<loc>https://geoscore.help/zh/use-cases/</loc>');
    expect((sitemap.match(/<loc>/g) || []).length).toBe(62);

    const llms = readFileSync(join(ROOT, 'public', 'llms.txt'), 'utf8');
    expect(llms).toContain('https://geoscore.help/use-cases/');
    expect(llms).toContain('https://geoscore.help/zh/use-cases/');

    const llmsFull = readFileSync(join(ROOT, 'public', 'llms-full.txt'), 'utf8');
    expect(llmsFull).toContain('https://geoscore.help/use-cases/');
    expect(llmsFull).toContain('https://geoscore.help/zh/use-cases/');
    expect(llmsFull).not.toMatch(/[\u4e00-\u9fff]/);
  });
});
