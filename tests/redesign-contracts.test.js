import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const SRC = join(ROOT, 'src');

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

describe('Obsidian Telemetry redesign contracts', () => {
  it('global.css .pill-indicator avoids horizontal border inflation with width: 1px', () => {
    const css = readFileSync(join(SRC, 'styles', 'global.css'), 'utf8');
    const match = css.match(/\.pill-indicator\s*\{([\s\S]*?)\}/);
    expect(match, '.pill-indicator block missing').not.toBeNull();
    const block = match[1];

    // Shorthand `border:` adds horizontal borders and doubles offsetWidth on a 1px element under border-box.
    expect(block).not.toMatch(/(?:^|[;\s])border\s*:/i);

    for (const side of ['border-left', 'border-right']) {
      const sideMatch = block.match(new RegExp(`(?:^|[;\\s])${side}\\s*:\\s*([^;]+)`, 'i'));
      if (sideMatch) {
        const val = sideMatch[1].trim().toLowerCase();
        expect(['0', '0px', 'none'].includes(val), `.pill-indicator ${side} must be 0/none, got "${val}"`).toBe(true);
      }
    }
  });

  it('boot.js geoShowUrlError checks .sm\\:flex-row before .flex', () => {
    const boot = readFileSync(join(SRC, 'scripts', 'boot.js'), 'utf8');
    const fnMatch = boot.match(/function\s+geoShowUrlError\s*\([^)]*\)\s*\{([\s\S]*?)\n\}/);
    expect(fnMatch, 'geoShowUrlError function missing').not.toBeNull();
    const body = fnMatch[1];

    const smFlexIdx = body.indexOf('closest(".sm\\\\:flex-row")');
    const smFlexSingleIdx = body.indexOf("closest('.sm\\\\:flex-row')");
    const rowIdx = smFlexIdx !== -1 ? smFlexIdx : smFlexSingleIdx;

    const flexIdx = body.indexOf('closest(".flex")');
    const flexSingleIdx = body.indexOf("closest('.flex')");
    const fallbackIdx = flexIdx !== -1 ? flexIdx : flexSingleIdx;

    expect(rowIdx, 'geoShowUrlError must check .sm\\:flex-row').toBeGreaterThan(-1);
    expect(fallbackIdx, 'geoShowUrlError should retain .flex fallback').toBeGreaterThan(-1);
    expect(rowIdx, '.sm\\:flex-row must be checked before .flex').toBeLessThan(fallbackIdx);
  });

  it('src/ contains zero v1.8, $6.75, or 99.98% strings (excluding export.js and withdrawal notices)', () => {
    const files = walk(SRC).filter((f) => {
      const rel = relative(ROOT, f).replace(/\\/g, '/');
      return rel !== 'src/lib/export.js';
    });

    const violations = [];
    for (const file of files) {
      const rel = relative(ROOT, file).replace(/\\/g, '/');
      const content = readFileSync(file, 'utf8');
      if (/v1\.8/i.test(content)) violations.push(`${rel}: contains v1.8`);
      if (/\$6\.75/.test(content)) violations.push(`${rel}: contains $6.75`);
      if (/99\.98%/.test(content)) violations.push(`${rel}: contains 99.98%`);
    }
    expect(violations).toEqual([]);
  });

  it('src/{layouts,pages,components,scripts} contain zero pictorial emojis or raw checkmarks', () => {
    const dirs = ['layouts', 'pages', 'components', 'scripts'].map((d) => join(SRC, d));
    const emojiRx = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]|\u2630|\u2713/gu;

    const hits = [];
    for (const dir of dirs) {
      for (const file of walk(dir)) {
        const rel = relative(ROOT, file).replace(/\\/g, '/');
        const content = readFileSync(file, 'utf8');
        const matches = content.match(emojiRx);
        if (matches) {
          hits.push(`${rel}: ${matches.join(' ')}`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it('public/_redirects contains 301 rules for /zh/blog/multimodal-geo-2026 and /zh/blog/geo-metrics-2026', () => {
    const redirects = readFileSync(join(ROOT, 'public', '_redirects'), 'utf8');
    expect(redirects).toMatch(/^\/zh\/blog\/multimodal-geo-2026\/?\s+\/blog\/multimodal-geo-2026\/\s+301\b/m);
    expect(redirects).toMatch(/^\/zh\/blog\/geo-metrics-2026\/?\s+\/blog\/geo-metrics-2026\/\s+301\b/m);
  });

  it('homepages do not contain Stitch prototype placeholder pricing bullets', () => {
    const homeEn = readFileSync(join(SRC, 'pages', 'index.astro'), 'utf8');
    const homeZh = readFileSync(join(SRC, 'pages', 'zh', 'index.astro'), 'utf8');
    const banned = ['500-page sitemap crawls', 'Up to 10 domains', 'Unlimited workspaces'];

    for (const phrase of banned) {
      expect(homeEn.includes(phrase), `src/pages/index.astro must not contain "${phrase}"`).toBe(false);
      expect(homeZh.includes(phrase), `src/pages/zh/index.astro must not contain "${phrase}"`).toBe(false);
    }
  });

  it('homepages bind telemetry card to real demo data and fixpack pages link to pricing', () => {
    const homeEn = readFileSync(join(SRC, 'pages', 'index.astro'), 'utf8');
    const homeZh = readFileSync(join(SRC, 'pages', 'zh', 'index.astro'), 'utf8');
    const fixEn = readFileSync(join(SRC, 'pages', 'fixpack.astro'), 'utf8');
    const fixZh = readFileSync(join(SRC, 'pages', 'zh', 'fixpack.astro'), 'utf8');

    for (const doc of [homeEn, homeZh]) {
      expect(doc).not.toContain('79 of 85');
      expect(doc).not.toContain('79 / 85');
      expect(doc).not.toContain('>VERIFIED<');
      expect(doc).toContain('{demo.host}');
      expect(doc).toContain('{demo.score}');
    }
    expect(fixEn).toContain('href="/pricing/"');
    expect(fixZh).toContain('href="/zh/pricing/"');
  });
});
