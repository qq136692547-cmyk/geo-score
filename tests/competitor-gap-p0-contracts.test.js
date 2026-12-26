import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const PAGES = join(ROOT, 'src', 'pages');

function extractProp(src, prop) {
  const m = src.match(new RegExp(`<Layout(?:Zh)?\\b[^>]*\\b${prop}="([^"]+)"`, 's'));
  return m ? m[1] : null;
}

function norm(s) {
  return s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
}

const targets = [
  {
    rel: 'src/pages/mcp-use-cases.astro',
    abs: join(PAGES, 'mcp-use-cases.astro'),
    route: '/mcp-use-cases/',
    requiredTokens: ['geoscore-mcp', 'audit_url', 'generate_fixes', '2024-11-05', 'RFC 9309', 'Allow:', 'Disallow:'],
  },
  {
    rel: 'src/pages/vs/profound.astro',
    abs: join(PAGES, 'vs', 'profound.astro'),
    route: '/vs/profound/',
    requiredTokens: ['Profound', 'MIT', '11 weighted dimensions', '$49', 'RFC 9309', 'Allow:', 'Disallow:'],
    isComparison: true,
  },
];

describe('Competitor-gap P0 pages (/mcp-use-cases/ and /vs/profound/)', () => {
  for (const t of targets) {
    it(`${t.rel} satisfies title/meta, single H1, table, FAQPage sync, and GEO red lines`, () => {
      expect(existsSync(t.abs)).toBe(true);
      const src = readFileSync(t.abs, 'utf8');

      const title = extractProp(src, 'title');
      expect(title).not.toBeNull();
      expect(title.length, `title length ${title.length}`).toBeLessThanOrEqual(60);

      const desc = extractProp(src, 'description');
      expect(desc).not.toBeNull();
      expect(desc.includes('>')).toBe(false);
      expect(desc.length, `description length ${desc.length}`).toBeGreaterThanOrEqual(140);
      expect(desc.length, `description length ${desc.length}`).toBeLessThanOrEqual(160);

      expect((src.match(/<h1\b/gi) || []).length).toBe(1);
      expect(src).toContain('<table');
      expect(src).toContain("'@type': 'FAQPage'");
      expect(src).toContain('dateModified');
      expect(src).toContain('2026-12-20');

      for (const token of t.requiredTokens) {
        expect(src, `${t.rel} missing token: ${token}`).toContain(token);
      }

      // FAQ questions must have matching visible headings
      const qs = [...src.matchAll(/'@type':\s*'Question',\s*name:\s*'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'"));
      expect(qs.length).toBeGreaterThanOrEqual(4);
      const hs = [...src.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)].map((m) =>
        m[1]
          .replace(/<[^>]+>/g, '')
          .replace(/&mdash;/g, '—')
          .replace(/&rsquo;|&#39;/g, "'")
          .replace(/&amp;/g, '&')
          .replace(/\s+/g, ' ')
          .trim()
      );
      const normHeadings = hs.map(norm);
      for (const q of qs) {
        expect(
          normHeadings.some((h) => h === norm(q) || h.includes(norm(q))),
          `${t.rel} FAQ question not visible as heading: ${q}`
        ).toBe(true);
      }

      if (t.isComparison) {
        expect(src).toMatch(/when\s+profound\s+wins|limitations|trade-?offs/i);
      }

      // Red lines
      expect(src).not.toMatch(/[\u4e00-\u9fff]/);
      expect(src).not.toMatch(/\breddit\b|reddit\.com/i);
      expect(src).not.toContain('[CHECK]');
      expect(src).not.toMatch(/v1\.8/i);
      expect(src).not.toContain('$6.75');
      expect(src).not.toContain('99.98%');
      expect(src).not.toMatch(/\b(?:3\.4x|6\.1x|3\.8x|80%|citation\s+lift)\b/i);

      const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]|\u2630|\u2713/gu;
      expect(src.match(emoji) || []).toEqual([]);

      // Strong outbound internal linking (>=5)
      expect((src.match(/href="\//g) || []).length).toBeGreaterThanOrEqual(5);
    });
  }

  it('registers both routes in sitemap.xml, llms.txt, and llms-full.txt', () => {
    const sitemap = readFileSync(join(ROOT, 'public', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('<loc>https://geoscore.help/mcp-use-cases/</loc>');
    expect(sitemap).toContain('<loc>https://geoscore.help/vs/profound/</loc>');
    expect((sitemap.match(/<loc>/g) || []).length).toBe(64);

    const llms = readFileSync(join(ROOT, 'public', 'llms.txt'), 'utf8');
    expect(llms).toContain('https://geoscore.help/mcp-use-cases/');
    expect(llms).toContain('https://geoscore.help/vs/profound/');

    const llmsFull = readFileSync(join(ROOT, 'public', 'llms-full.txt'), 'utf8');
    expect(llmsFull).toContain('https://geoscore.help/mcp-use-cases/');
    expect(llmsFull).toContain('https://geoscore.help/vs/profound/');
    expect(llmsFull).not.toMatch(/[\u4e00-\u9fff]/);
  });

  it('adds body inbound links from unfrozen pages to eliminate orphans', () => {
    const sources = [
      'src/pages/blog/index.astro',
      'src/pages/fixpack.astro',
      'src/pages/report/demo.astro',
      'src/pages/zh/integrations.astro',
      'src/pages/zh/use-cases.astro',
    ];
    for (const rel of sources) {
      const src = readFileSync(join(ROOT, rel), 'utf8');
      expect(src, `${rel} missing /mcp-use-cases/ inbound link`).toContain('href="/mcp-use-cases/"');
      expect(src, `${rel} missing /vs/profound/ inbound link`).toContain('href="/vs/profound/"');
    }
    // Cross-links between both new pages
    const mcp = readFileSync(join(PAGES, 'mcp-use-cases.astro'), 'utf8');
    expect(mcp).toContain('href="/vs/profound/"');
    const vs = readFileSync(join(PAGES, 'vs', 'profound.astro'), 'utf8');
    expect(vs).toContain('href="/mcp-use-cases/"');
  });
});
