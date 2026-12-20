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

describe('Plan A 2026-12-13 edge cache, GSC surgery & Best 2027 BOFU contracts', () => {
  it('public/_headers configures HTML edge cache + /_astro/* immutable + preserves integrations.json cache', () => {
    const raw = readFileSync(join(ROOT, 'public', '_headers'), 'utf8');
    const blocks = raw
      .split(/\r?\n\s*\r?\n/)
      .map((b) => b.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#')))
      .filter((lines) => lines.length > 0);
    const byRoute = Object.fromEntries(blocks.map((lines) => [lines[0].trim(), lines.slice(1).map((l) => l.trim())]));

    expect(byRoute['/*']).toContain('Cache-Control: public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
    expect(byRoute['/*']).toContain('CDN-Cache-Control: public, max-age=3600, stale-while-revalidate=86400');

    expect(byRoute['/_astro/*']).toContain('! Cache-Control');
    expect(byRoute['/_astro/*']).toContain('! CDN-Cache-Control');
    expect(byRoute['/_astro/*']).toContain('Cache-Control: public, max-age=31536000, immutable');

    expect(byRoute['/.well-known/integrations.json']).toContain('! Cache-Control');
    expect(byRoute['/.well-known/integrations.json']).toContain('! CDN-Cache-Control');
    expect(byRoute['/.well-known/integrations.json']).toContain('Cache-Control: public, max-age=3600');
  });

  it('consolidates geo score cannibalization off /blog/ and /methodology/ onto /', () => {
    const blogIdx = readFileSync(join(PAGES, 'blog', 'index.astro'), 'utf8');
    const meth = readFileSync(join(PAGES, 'methodology.astro'), 'utf8');

    const blogTitle = extractProp(blogIdx, 'title');
    const methTitle = extractProp(meth, 'title');
    expect(blogTitle).not.toBeNull();
    expect(methTitle).not.toBeNull();
    expect(blogTitle.length).toBeLessThanOrEqual(60);
    expect(methTitle.length).toBeLessThanOrEqual(60);
    expect(blogTitle).not.toMatch(/GeoScore/i);
    expect(methTitle).not.toMatch(/GeoScore/i);

    expect(blogIdx).toContain('href="/"');
    expect(blogIdx).toContain('All (20)');
    expect(meth).toContain('href="/"');
  });

  it('updates /blog/geo-tracking-ai-visibility/ for AI GEO monitoring & multi-run prompts', () => {
    const src = readFileSync(join(PAGES, 'blog', 'geo-tracking-ai-visibility.astro'), 'utf8');
    const title = extractProp(src, 'title');
    const desc = extractProp(src, 'description');

    expect(title.length).toBeLessThanOrEqual(60);
    expect(desc.length).toBeGreaterThanOrEqual(140);
    expect(desc.length).toBeLessThanOrEqual(160);
    expect(desc.includes('>')).toBe(false);
    expect(src).toContain('AI GEO Monitoring');
    expect(src).toContain('run prompts multiple times');
    expect(src).toContain("'@type': 'FAQPage'");
    expect(src).toContain("dateModified: '2026-12-13'");
  });

  it('aligns /tools/ai-readiness-score/ hero and meta with AI Readiness Audit Tool', () => {
    const src = readFileSync(join(PAGES, 'tools', 'ai-readiness-score.astro'), 'utf8');
    const title = extractProp(src, 'title');
    const desc = extractProp(src, 'description');

    expect(title.length).toBeLessThanOrEqual(60);
    expect(desc.length).toBeGreaterThanOrEqual(140);
    expect(desc.length).toBeLessThanOrEqual(160);
    expect(desc.includes('>')).toBe(false);
    expect(title).toMatch(/AI Readiness Audit Tool/i);
    expect(src).toContain('Website AI Readiness Audit Tool &amp; Score');
  });

  const bestTargets = [
    { rel: 'src/pages/blog/best-geo-audit-tools-2027.astro', abs: join(PAGES, 'blog', 'best-geo-audit-tools-2027.astro'), isEn: true },
    { rel: 'src/pages/zh/blog/best-geo-audit-tools-2027.astro', abs: join(PAGES, 'zh', 'blog', 'best-geo-audit-tools-2027.astro'), isEn: false },
  ];

  for (const t of bestTargets) {
    it(`${t.rel} satisfies title <=60, meta 140-160 (no >), FAQPage, hreflang, and red lines`, () => {
      expect(existsSync(t.abs)).toBe(true);
      const src = readFileSync(t.abs, 'utf8');

      const title = extractProp(src, 'title');
      const desc = extractProp(src, 'description');
      expect(title, `${t.rel} missing title`).not.toBeNull();
      expect(desc, `${t.rel} missing desc`).not.toBeNull();
      expect(title.length, `${t.rel} titleLen=${title.length}`).toBeLessThanOrEqual(60);
      expect(desc.includes('>')).toBe(false);
      expect(desc.length, `${t.rel} descLen=${desc.length}`).toBeGreaterThanOrEqual(140);
      expect(desc.length, `${t.rel} descLen=${desc.length}`).toBeLessThanOrEqual(160);

      expect(src).toContain("'@type': 'FAQPage'");
      expect(src).toContain('324');
      expect(src).toContain('44');
      expect(src).not.toMatch(/v1\.8/i);
      expect(src).not.toContain('$6.75');
      expect(src).not.toContain('99.98%');
      expect(src).not.toMatch(/\breddit\b|reddit\.com/i);
      expect(src).not.toContain('[CHECK]');
      expect(src).not.toMatch(/citation\s+lift/i);
      if (t.isEn) {
        expect(src).not.toMatch(/[\u4e00-\u9fff]/);
      }
    });
  }

  it('pairs Best 2027 pages via hreflang and registers them in sitemap.xml, llms.txt, and zh blog index', () => {
    const alt = alternates('https://geoscore.help', '/blog/best-geo-audit-tools-2027/');
    expect(alt).toEqual({
      en: 'https://geoscore.help/blog/best-geo-audit-tools-2027/',
      zh: 'https://geoscore.help/zh/blog/best-geo-audit-tools-2027/',
      xDefault: 'https://geoscore.help/blog/best-geo-audit-tools-2027/',
    });

    const sitemap = readFileSync(join(ROOT, 'public', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('<loc>https://geoscore.help/blog/best-geo-audit-tools-2027/</loc>');
    expect(sitemap).toContain('<loc>https://geoscore.help/zh/blog/best-geo-audit-tools-2027/</loc>');
    expect((sitemap.match(/<loc>/g) || []).length).toBe(60);

    const llms = readFileSync(join(ROOT, 'public', 'llms.txt'), 'utf8');
    expect(llms).toContain('https://geoscore.help/blog/best-geo-audit-tools-2027/');
    expect(llms).toContain('https://geoscore.help/zh/blog/best-geo-audit-tools-2027/');

    const zhBlog = readFileSync(join(PAGES, 'zh', 'blog', 'index.astro'), 'utf8');
    expect(zhBlog).toContain('/zh/blog/best-geo-audit-tools-2027/');
    expect(zhBlog).toContain('全部 (6)');
  });
});
