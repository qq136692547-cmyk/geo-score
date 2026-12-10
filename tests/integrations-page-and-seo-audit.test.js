import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { alternates } from '../src/lib/hreflang.js';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const PAGES = join(ROOT, 'src', 'pages');

function walkAstro(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walkAstro(p));
    else if (name.endsWith('.astro')) out.push(p);
  }
  return out;
}

function extractProp(src, prop) {
  const m = src.match(new RegExp(`<Layout(?:Zh)?\\b[^>]*\\b${prop}="([^"]+)"`, 's'));
  return m ? m[1] : null;
}

describe('Integrations BOFU pages & SEO audit hygiene contracts', () => {
  const targets = [
    { rel: 'src/pages/integrations.astro', abs: join(PAGES, 'integrations.astro'), isEn: true },
    { rel: 'src/pages/zh/integrations.astro', abs: join(PAGES, 'zh', 'integrations.astro'), isEn: false },
  ];

  for (const t of targets) {
    it(`${t.rel} satisfies title <=60, meta 140-160 (no >), CLI/MCP traceability, FAQPage, and hygiene`, () => {
      expect(existsSync(t.abs)).toBe(true);
      const src = readFileSync(t.abs, 'utf8');

      const title = extractProp(src, 'title');
      expect(title, `${t.rel} missing title`).not.toBeNull();
      expect(title.length, `${t.rel} title length ${title.length}`).toBeLessThanOrEqual(60);

      const desc = extractProp(src, 'description');
      expect(desc, `${t.rel} missing description`).not.toBeNull();
      expect(desc.includes('>'), `${t.rel} description must not contain raw >`).toBe(false);
      expect(desc.length, `${t.rel} description length ${desc.length}`).toBeGreaterThanOrEqual(140);
      expect(desc.length, `${t.rel} description length ${desc.length}`).toBeLessThanOrEqual(160);

      // Source-verified CLI & MCP identifiers
      expect(src).toContain('npx -y geoscore');
      expect(src).toContain('geoscore-mcp');
      expect(src).toContain('audit_url');
      expect(src).toContain('generate_fixes');
      expect(src).toContain('2024-11-05');
      expect(src).toContain('/.well-known/integrations.json');
      expect(src).toContain("'@type': 'FAQPage'");

      // Hygiene & red lines
      expect(src).not.toMatch(/v1\.8/i);
      expect(src).not.toMatch(/\breddit\b|reddit\.com/i);
      if (t.isEn) {
        expect(src).not.toMatch(/[\u4e00-\u9fff]/);
      }
    });
  }

  it('pairs /integrations/ and /zh/integrations/ via hreflang and registers in sitemap.xml and llms.txt', () => {
    const alt = alternates('https://geoscore.help', '/integrations/');
    expect(alt).toEqual({
      en: 'https://geoscore.help/integrations/',
      zh: 'https://geoscore.help/zh/integrations/',
      xDefault: 'https://geoscore.help/integrations/',
    });

    const sitemap = readFileSync(join(ROOT, 'public', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('<loc>https://geoscore.help/integrations/</loc>');
    expect(sitemap).toContain('<loc>https://geoscore.help/zh/integrations/</loc>');
    const locCount = (sitemap.match(/<loc>/g) || []).length;
    expect(locCount).toBe(54);

    const llms = readFileSync(join(ROOT, 'public', 'llms.txt'), 'utf8');
    expect(llms).toContain('https://geoscore.help/integrations/');
    expect(llms).toContain('https://geoscore.help/zh/integrations/');
  });

  it('enforces 0-Reddit, <=60-char titles, and no raw > inside meta descriptions across all src/pages', () => {
    const files = walkAstro(PAGES);
    const redditHits = [];
    const titleOvers = [];
    const metaGtHits = [];

    for (const f of files) {
      const rel = relative(ROOT, f).replace(/\\/g, '/');
      if (rel.endsWith('/404.astro')) continue;
      const src = readFileSync(f, 'utf8');

      if (/\breddit\b|reddit\.com/i.test(src)) redditHits.push(rel);
      const title = extractProp(src, 'title');
      if (title && title.length > 60) titleOvers.push(`${rel} (${title.length})`);
      const desc = extractProp(src, 'description');
      if (desc && desc.includes('>')) metaGtHits.push(rel);
    }

    expect(redditHits).toEqual([]);
    expect(titleOvers).toEqual([]);
    expect(metaGtHits).toEqual([]);
  });
});
