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
    rel: 'src/pages/vs/otterly.astro',
    abs: join(PAGES, 'vs', 'otterly.astro'),
    route: '/vs/otterly/',
    requiredTokens: ['OtterlyAI', 'MIT', '11 weighted dimensions', '$49', 'RFC 9309', 'Allow:', 'Disallow:', 'geoscore-mcp'],
    limitRegex: /when\s+otterlyai\s+wins|limitations|trade-?offs/i,
  },
  {
    rel: 'src/pages/vs/peec.astro',
    abs: join(PAGES, 'vs', 'peec.astro'),
    route: '/vs/peec/',
    requiredTokens: ['Peec AI', 'MIT', '11 weighted dimensions', '$49', 'RFC 9309', 'Allow:', 'Disallow:', 'geoscore-mcp'],
    limitRegex: /when\s+peec\s+ai\s+wins|limitations|trade-?offs/i,
  },
];

describe('Route C comparison pages (/vs/otterly/ and /vs/peec/)', () => {
  for (const t of targets) {
    it(`${t.rel} satisfies title/meta, single H1, >=2 tables, FAQPage sync, and GEO red lines`, () => {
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
      expect((src.match(/<table\b/gi) || []).length).toBeGreaterThanOrEqual(2);
      expect(src).toContain("'@type': 'FAQPage'");
      expect(src).toContain('dateModified');
      expect(src).toContain('2026-12-26');
      expect(src).toMatch(t.limitRegex);

      for (const token of t.requiredTokens) {
        expect(src, `${t.rel} missing token: ${token}`).toContain(token);
      }

      const qs = [...src.matchAll(/'@type':\s*'Question',\s*name:\s*'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'"));
      expect(qs.length).toBeGreaterThanOrEqual(5);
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
          hs.includes(q) && normHeadings.some((h) => h === norm(q)),
          `${t.rel} FAQ question not verbatim visible as heading: ${q}`
        ).toBe(true);
      }

      expect(src).not.toMatch(/[\u4e00-\u9fff\u3000-\u303f\uff01-\uff60\uffe0-\uffe6]/);
      expect(src).not.toMatch(/\breddit\b|reddit\.com/i);
      expect(src).not.toContain('[CHECK]');
      expect(src).not.toMatch(/v1\.8/i);
      expect(src).not.toContain('$6.75');
      expect(src).not.toContain('99.98%');
      expect(src).not.toMatch(/\b(?:3\.4x|6\.1x|3\.8x|80%|citation\s+lift)\b/i);

      const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]|\u2630|\u2713/gu;
      expect(src.match(emoji) || []).toEqual([]);

      expect((src.match(/href="\//g) || []).length).toBeGreaterThanOrEqual(5);
    });
  }

  it('registers both routes in sitemap.xml (64 URLs), llms.txt, and pure-EN llms-full.txt', () => {
    const sitemap = readFileSync(join(ROOT, 'public', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('<loc>https://geoscore.help/vs/otterly/</loc>');
    expect(sitemap).toContain('<loc>https://geoscore.help/vs/peec/</loc>');
    expect((sitemap.match(/<loc>/g) || []).length).toBe(64);

    const llms = readFileSync(join(ROOT, 'public', 'llms.txt'), 'utf8');
    expect(llms).toContain('https://geoscore.help/vs/otterly/');
    expect(llms).toContain('https://geoscore.help/vs/peec/');

    const llmsFull = readFileSync(join(ROOT, 'public', 'llms-full.txt'), 'utf8');
    expect(llmsFull).toContain('https://geoscore.help/vs/otterly/');
    expect(llmsFull).toContain('https://geoscore.help/vs/peec/');
    expect(llmsFull).not.toMatch(/[\u4e00-\u9fff\u3000-\u303f\uff01-\uff60\uffe0-\uffe6]/);
  });

  it('adds body inbound links from 5 unfrozen pages plus mutual cross-links', () => {
    const sources = [
      'src/pages/zh/blog/best-geo-audit-tools-2027.astro',
      'src/pages/zh/blog/index.astro',
      'src/pages/zh/pricing.astro',
      'src/pages/zh/fixpack.astro',
      'src/pages/zh/methodology.astro',
    ];
    for (const rel of sources) {
      const src = readFileSync(join(ROOT, rel), 'utf8');
      expect(src, `${rel} missing /vs/otterly/ inbound link`).toContain('href="/vs/otterly/"');
      expect(src, `${rel} missing /vs/peec/ inbound link`).toContain('href="/vs/peec/"');
    }
    const otterly = readFileSync(join(PAGES, 'vs', 'otterly.astro'), 'utf8');
    expect(otterly).toContain('href="/vs/peec/"');
    const peec = readFileSync(join(PAGES, 'vs', 'peec.astro'), 'utf8');
    expect(peec).toContain('href="/vs/otterly/"');
  });
});
