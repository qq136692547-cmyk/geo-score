import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

const CJK_RE = /[\p{Script=Han}\u3000-\u303f\uff01-\uff60\uffe0-\uffe6]/u;
const RETRACTED_RE = /\b(?:3\.4x|6\.1x|3\.8x|80%|citation lift)\b/i;

describe('AI discovery endpoints & root docs hygiene (pure EN, accurate live commands)', () => {
  it('validates public/ai/summary.json freshness, December pages, endpoints, and red lines', () => {
    const raw = readFileSync(join(ROOT, 'public', 'ai', 'summary.json'), 'utf8');
    const json = JSON.parse(raw);

    expect(json.version).toBe('1.9.0');
    expect(json.last_updated).toBe('2026-12-28');
    expect(raw).not.toMatch(CJK_RE);
    expect(raw).not.toMatch(RETRACTED_RE);
    expect(raw).not.toContain('[CHECK]');
    expect(raw).not.toMatch(/\breddit\b|reddit\.com/i);

    const keyUrls = json.key_pages.map((p) => p.url);
    for (const url of [
      'https://geoscore.help/geo-statistics-2026/',
      'https://geoscore.help/integrations/',
      'https://geoscore.help/mcp-use-cases/',
      'https://geoscore.help/use-cases/',
      'https://geoscore.help/vs/profound/',
      'https://geoscore.help/vs/otterly/',
      'https://geoscore.help/vs/peec/',
    ]) {
      expect(keyUrls).toContain(url);
    }

    const blogUrls = json.blog_topics.map((b) => b.url);
    expect(blogUrls).toContain('https://geoscore.help/blog/nano-banana-3-geo-benchmark/');
    expect(blogUrls).toContain('https://geoscore.help/blog/best-geo-audit-tools-2027/');

    expect(json.endpoints.llms_full_txt).toBe('https://geoscore.help/llms-full.txt');
    expect(json.endpoints.integrations_json).toBe('https://geoscore.help/.well-known/integrations.json');
    expect(raw).toContain('npx -y geoscore-mcp-server');
  });

  it('validates public/ai/faq.json preserves existing IDs and adds source-verified benchmark & comparison FAQs', () => {
    const raw = readFileSync(join(ROOT, 'public', 'ai', 'faq.json'), 'utf8');
    const json = JSON.parse(raw);

    expect(json.version).toBe('1.9.0');
    expect(json.last_updated).toBe('2026-12-28');
    expect(raw).not.toMatch(CJK_RE);
    expect(raw).not.toMatch(RETRACTED_RE);
    expect(raw).not.toContain('[CHECK]');
    expect(raw).not.toMatch(/\breddit\b|reddit\.com/i);

    const ids = json.faqs.map((f) => f.id);
    for (const id of [
      'what-is-geo',
      'geo-vs-seo',
      'what-is-llms-txt',
      'how-does-geoscore-work',
      'is-geoscore-free',
      'which-ai-crawlers',
      'live-svg-badges',
      'chrome-extension-v1-9',
      'platform-guides',
      'what-is-eeat',
      'ai-search-engines',
      'geoscore-vs-otterly-peec-profound',
      'geoscore-2026-benchmarks',
    ]) {
      expect(ids).toContain(id);
    }

    expect(raw).toContain('npx -y geoscore-mcp-server');
    expect(raw).toContain('324 scored');
    expect(raw).toContain('41/100');
    expect(raw).toContain('39 scored');
    expect(raw).toContain('67/100');
  });

  it('validates public/.well-known/ai.txt registers llms-full, integrations.json, and trailing slash methodology URLs', () => {
    const raw = readFileSync(join(ROOT, 'public', '.well-known', 'ai.txt'), 'utf8');
    expect(raw).toContain('/llms-full.txt');
    expect(raw).toContain('/.well-known/integrations.json');
    expect(raw).not.toMatch(/https:\/\/geoscore\.help\/methodology(?!\/)/);
    expect(raw).not.toMatch(CJK_RE);
    expect(raw).not.toMatch(RETRACTED_RE);
    expect(raw).not.toContain('[CHECK]');
    expect(raw).not.toMatch(/\breddit\b|reddit\.com/i);
  });

  it('validates README.md, MCP.md, and public/llms-full.txt contain live MCP command and no stale commercial claims', () => {
    const files = [
      readFileSync(join(ROOT, 'README.md'), 'utf8'),
      readFileSync(join(ROOT, 'MCP.md'), 'utf8'),
      readFileSync(join(ROOT, 'public', 'llms-full.txt'), 'utf8'),
    ];

    for (const content of files) {
      expect(content).not.toMatch(CJK_RE);
      expect(content).not.toMatch(RETRACTED_RE);
      expect(content).not.toContain('[CHECK]');
      expect(content).not.toMatch(/\breddit\b|reddit\.com/i);
      expect(content).not.toContain('`npx geoscore-mcp`');
      expect(content).not.toContain('"args": ["geoscore-mcp"]');
      expect(content).not.toMatch(/npx\s+-y\s+geoscore-mcp(?![\w-])/);
      expect(content).not.toMatch(/"args"\s*:\s*\[\s*"-y"\s*,\s*"geoscore-mcp"\s*\]/);
      expect(content).toContain('geoscore-mcp-server');
    }

    const readme = files[0];
    expect(readme).not.toContain('1-Click **$49 Automated Code Fix Pack**');
    expect(readme).not.toContain('Enterprise Cloud');
    expect(readme).not.toContain('Weekly automated queries on ChatGPT');
    expect(readme).toContain('Chrome_Web_Store-v1.9.0');
    expect(readme).toContain('Done-For-You AI Visibility Fix Pack');
    expect(readme).toContain('Pro ($9/mo or $79/yr, 5 domains)');
  });
});
