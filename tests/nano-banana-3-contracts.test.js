import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { alternates } from '../src/lib/hreflang.js';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const PAGES = join(ROOT, 'src', 'pages');

const EMOJI_OR_CHECKMARK_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]|\u2630|\u2713/gu;

const RETIRED_CLAIMS = [
  /3\.4\s*(?:&times;|×|x)\s*(?:citation\s+)?(?:lift|increase|more\s+likely)/i,
  /6\.1\s*(?:&times;|×|x)\s*more\s+likely/i,
  /3\.8\s*(?:&times;|×|x)\s*more\s+likely/i,
  /80%\s*of\s+the\s+score\s+improvement/i,
];

const WITHDRAWAL_OR_BOUNDARY_RE =
  /withdraw|cannot\s+(?:observe|tell|show|evidence)|unverifiable|no\s+source|Correction\s*\(|retract/i;

function round1(val) {
  return Math.round(val * 10) / 10;
}

function computeMedian(sortedNumbers) {
  const mid = Math.floor(sortedNumbers.length / 2);
  if (sortedNumbers.length % 2 === 1) return round1(sortedNumbers[mid]);
  return round1((sortedNumbers[mid - 1] + sortedNumbers[mid]) / 2);
}

function parseCsvRows(csvText) {
  const lines = csvText.trim().split(/\r?\n/);
  const parseLine = (line) => {
    const cells = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (quoted && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          quoted = !quoted;
        }
        continue;
      }
      if (ch === ',' && !quoted) {
        cells.push(cur);
        cur = '';
        continue;
      }
      cur += ch;
    }
    cells.push(cur);
    return cells;
  };
  const header = parseLine(lines[0]);
  const rows = lines.slice(1).map((line) => parseLine(line));
  return { header, rows };
}

function extractLayoutDescription(src) {
  const match = src.match(/<Layout(?:Zh)?\b[\s\S]*?\bdescription="([^"\r\n]*)"/);
  return match ? match[1] : null;
}

function assertPageHygiene(src, relPath) {
  expect(src, `${relPath} must not use rounded-2xl`).not.toContain('rounded-2xl');
  expect(src, `${relPath} must not use backdrop-filter`).not.toContain('backdrop-filter');
  expect(src, `${relPath} must not contain v1.8`).not.toMatch(/v1\.8/i);
  expect(src, `${relPath} must not contain $6.75`).not.toContain('$6.75');
  expect(src, `${relPath} must not contain 99.98%`).not.toContain('99.98%');

  const emojiMatches = src.match(EMOJI_OR_CHECKMARK_RE);
  expect(emojiMatches, `${relPath} contains forbidden emojis/checkmarks: ${emojiMatches}`).toBeNull();

  const lines = src.split(/\r?\n/);
  const claimOffenders = [];
  lines.forEach((line, idx) => {
    if (RETIRED_CLAIMS.some((re) => re.test(line))) {
      claimOffenders.push(`${relPath}:${idx + 1}: retired claim`);
    }
    if (/citation\s+lift/i.test(line) && !WITHDRAWAL_OR_BOUNDARY_RE.test(line)) {
      claimOffenders.push(`${relPath}:${idx + 1}: un-retracted citation lift`);
    }
  });
  expect(claimOffenders, claimOffenders.join('\n')).toEqual([]);
}

function assertAscendingRanges(src, relPath) {
  const offenders = [];
  for (const m of src.matchAll(/\((\d+)[\u2013\u2014-](\d+)\)/g)) {
    const lo = Number(m[1]);
    const hi = Number(m[2]);
    if (hi < lo) offenders.push(`${relPath}: inverted range ${m[0]}`);
  }
  for (const m of src.matchAll(/(\d+)[\u2013\u2014-](\d+) ms/g)) {
    const lo = Number(m[1]);
    const hi = Number(m[2]);
    if (hi < lo) offenders.push(`${relPath}: inverted ms range ${m[0]}`);
  }
  expect(offenders, offenders.join('\n')).toEqual([]);
}

describe('Nano Banana 3 cohort dataset contracts (JSON & CSV)', () => {
  const dataset = JSON.parse(readFileSync(join(ROOT, 'data', 'nano-banana-3-sites.json'), 'utf8'));
  const csvText = readFileSync(join(ROOT, 'data', 'nano-banana-3-sites.csv'), 'utf8');
  const { header: csvHeader, rows: csvRows } = parseCsvRows(csvText);
  const { meta, summary, sites } = dataset;

  it('enforces cohort size (30..50), target date 2026-12-09, and eTLD+1 uniqueness', () => {
    expect(meta.date).toBe('2026-12-09');
    expect(summary.totalCandidates).toBeGreaterThanOrEqual(30);
    expect(summary.totalCandidates).toBeLessThanOrEqual(50);
    expect(sites.length).toBe(summary.totalCandidates);
    expect(csvRows.length).toBe(sites.length);
    expect(csvRows.every((r) => r.length === csvHeader.length)).toBe(true);

    const domains = sites.map((s) => s.registrableDomain);
    expect(domains.every((d) => typeof d === 'string' && d.length > 0)).toBe(true);
    expect(new Set(domains).size).toBe(sites.length);
  });

  it('balances scored, unreachable, WAF-blocked, and network-error counts', () => {
    expect(summary.scoredCount + summary.unreachableCount).toBe(summary.totalCandidates);
    expect(summary.unreachableCount).toBe(summary.wafBlockedCount + summary.networkErrorCount);
  });

  it('recomputes headline summary metrics identically from raw site rows', () => {
    const scored = sites.filter((s) => s.ok === true && typeof s.score === 'number');
    const wafBlocked = sites.filter((s) => s.reachability === 'waf_blocked');
    const networkError = sites.filter((s) => s.reachability === 'network_error');
    const sortedScores = scored.map((s) => s.score).sort((a, b) => a - b);

    expect(scored.length).toBe(summary.scoredCount);
    expect(wafBlocked.length).toBe(summary.wafBlockedCount);
    expect(networkError.length).toBe(summary.networkErrorCount);

    const recomputedMedian = computeMedian(sortedScores);
    const recomputedMean = round1(sortedScores.reduce((acc, v) => acc + v, 0) / scored.length);
    expect(recomputedMedian).toBe(summary.medianScore);
    expect(recomputedMean).toBe(summary.meanScore);
    expect(sortedScores[0]).toBe(summary.minScore);
    expect(sortedScores[sortedScores.length - 1]).toBe(summary.maxScore);

    expect(scored.filter((s) => s.score < 36).length).toBe(summary.bands.critical_0_35);
    expect(scored.filter((s) => s.score >= 36 && s.score <= 67).length).toBe(summary.bands.basic_36_67);
    expect(scored.filter((s) => s.score >= 68 && s.score <= 85).length).toBe(summary.bands.good_68_85);
    expect(scored.filter((s) => s.score >= 86).length).toBe(summary.bands.excellent_86_100);

    expect(scored.filter((s) => s.csrEmptyShell === true).length).toBe(summary.csrEmptyShellCount);
    expect(scored.filter((s) => s.hasLlmsTxt === true).length).toBe(summary.hasLlmsTxtCount);
    expect(scored.filter((s) => s.llmsTxtIsHtmlFallback === true).length).toBe(
      summary.llmsTxtHtmlFallbackCount
    );
    expect(scored.filter((s) => s.hasLlmsTxt === true && s.llmsTxtIsHtmlFallback === false).length).toBe(
      summary.validLlmsTxtCount
    );
    expect(summary.llmsTxtHtmlFallbackCount).toBe(5);
    expect(summary.validLlmsTxtCount).toBe(27);
    expect(scored.filter((s) => s.robotsBlocksAnyAi === true).length).toBe(summary.robotsBlocksAnyAiCount);

    expect(scored.filter((s) => s.hasSoftwareApplication === true).length).toBe(
      summary.schemaCoverage.softwareApplicationCount
    );
    expect(scored.filter((s) => s.hasWebApplication === true).length).toBe(
      summary.schemaCoverage.webApplicationCount
    );
    expect(scored.filter((s) => s.hasImageObject === true).length).toBe(
      summary.schemaCoverage.imageObjectCount
    );
    expect(
      scored.filter((s) => s.hasSoftwareApplication || s.hasWebApplication || s.hasImageObject).length
    ).toBe(summary.schemaCoverage.anyAppOrImageCount);
    expect(summary.schemaCoverage.anyAppOrImageCount).toBe(17);
    expect(scored.filter((s) => s.hasOrganization === true).length).toBe(
      summary.schemaCoverage.organizationCount
    );
    expect(summary.schemaCoverage.organizationCount).toBe(25);
    expect(scored.filter((s) => s.hasFaqPage === true).length).toBe(summary.schemaCoverage.faqPageCount);
    expect(summary.schemaCoverage.faqPageCount).toBe(18);

    for (const stratum of ['official_ecosystem', 'third_party_indie']) {
      const group = sites.filter((s) => s.stratum === stratum);
      const groupScored = group.filter((s) => s.ok === true && typeof s.score === 'number');
      const groupScores = groupScored.map((s) => s.score).sort((a, b) => a - b);
      const expected = summary.cohortBreakdown[stratum];
      expect(group.length).toBe(expected.candidates);
      expect(groupScored.length).toBe(expected.scored);
      expect(group.filter((s) => s.ok === false).length).toBe(expected.unreachable);
      expect(group.filter((s) => s.reachability === 'waf_blocked').length).toBe(expected.wafBlocked);
      expect(group.filter((s) => s.reachability === 'network_error').length).toBe(expected.networkError);
      expect(computeMedian(groupScores)).toBe(expected.medianScore);
      expect(round1(groupScores.reduce((acc, v) => acc + v, 0) / groupScored.length)).toBe(expected.meanScore);
      expect(groupScores[0]).toBe(expected.minScore);
      expect(groupScores[groupScores.length - 1]).toBe(expected.maxScore);
    }

    const dimKeys = [
      'aiCrawlability',
      'aiGuidance',
      'structuredData',
      'metaSocial',
      'contentQuality',
      'eeat',
      'brandEntity',
      'citationReadiness',
      'discoveryEndpoints',
      'agentFriendliness',
      'freshness',
    ];
    expect(Object.keys(summary.dimensionMeans).sort()).toEqual([...dimKeys].sort());
    for (const key of dimKeys) {
      const dims = scored.map((s) => s.dimensions[key]);
      expect(round1(dims.reduce((sum, d) => sum + d.score, 0) / scored.length)).toBe(
        summary.dimensionMeans[key].meanScore
      );
      expect(dims[0].maxScore).toBe(summary.dimensionMeans[key].maxScore);
      expect(round1(dims.reduce((sum, d) => sum + d.percentage, 0) / scored.length)).toBe(
        summary.dimensionMeans[key].meanPercentage
      );
    }

    const discoveryNonZero = scored.filter((s) => (s.dimensions?.discoveryEndpoints?.score ?? 0) > 0).length;
    const discoveryZero = scored.length - discoveryNonZero;
    expect(discoveryNonZero).toBe(3);
    expect(discoveryZero).toBe(36);
    expect(round1((discoveryZero / scored.length) * 100)).toBe(92.3);
  });
});

describe('Nano Banana 3 EN & ZH benchmark pages', () => {
  const { summary } = JSON.parse(readFileSync(join(ROOT, 'data', 'nano-banana-3-sites.json'), 'utf8'));

  const targets = [
    {
      rel: 'src/pages/blog/nano-banana-3-geo-benchmark.astro',
      abs: join(PAGES, 'blog', 'nano-banana-3-geo-benchmark.astro'),
      boundaryRe: /cannot\s+observe/i,
    },
    {
      rel: 'src/pages/zh/blog/nano-banana-3-geo-benchmark.astro',
      abs: join(PAGES, 'zh', 'blog', 'nano-banana-3-geo-benchmark.astro'),
      boundaryRe: /无法(?:直接)?观测/,
    },
  ];

  for (const target of targets) {
    it(`${target.rel} satisfies stats, boundary, description, link density, schema, and hygiene contracts`, () => {
      expect(existsSync(target.abs)).toBe(true);
      const src = readFileSync(target.abs, 'utf8');

      for (const stat of [
        summary.totalCandidates,
        summary.scoredCount,
        summary.medianScore,
        summary.meanScore,
        summary.hasLlmsTxtCount,
      ]) {
        expect(src, `${target.rel} missing stat ${stat}`).toContain(String(stat));
      }

      expect(src).toMatch(target.boundaryRe);

      const desc = extractLayoutDescription(src);
      expect(desc, `${target.rel} missing plain single-line description`).not.toBeNull();
      expect(desc).not.toContain('{');
      expect(desc.length).toBeGreaterThanOrEqual(140);
      expect(desc.length).toBeLessThanOrEqual(160);

      const internalLinks = (src.match(/href="\//g) || []).length;
      expect(internalLinks, `${target.rel} internal links: ${internalLinks}`).toBeGreaterThanOrEqual(18);

      assertAscendingRanges(src, target.rel);
      expect(src).toContain('0–35');
      expect(src).toContain('36–67');
      expect(src).toContain('68–85');
      expect(src).toContain('86–100');

      expect(src).toContain("'@type': 'FAQPage'");
      expect(src).toMatch(/'@type':\s*'Question',\s*name:\s*'/);

      assertPageHygiene(src, target.rel);
    });
  }

  it('locks Discovery Endpoints counts (3 of 39 / 92.3%) and mobile break-all regression guards', () => {
    const enSrc = readFileSync(join(PAGES, 'blog', 'nano-banana-3-geo-benchmark.astro'), 'utf8');
    expect(enSrc).toContain('3 of 39');
    expect(enSrc).toContain('36 of 39');
    expect(enSrc).toContain('92.3%');
    expect(enSrc).not.toMatch(/2\s+of\s+39[\s\S]{0,80}Discovery\s+Endpoints/i);
    expect(enSrc).not.toContain('95%');

    const zhSrc = readFileSync(join(PAGES, 'zh', 'blog', 'nano-banana-3-geo-benchmark.astro'), 'utf8');
    expect(zhSrc).toContain('92.3%');
    expect(zhSrc).toContain('36 个');
    expect(zhSrc).toContain('3 站');
    expect(zhSrc).not.toContain('95%');
    expect(zhSrc).toMatch(
      /<code[^>]*\bbreak-all\b[^>]*>http:\/\/cv\.iptc\.org\/newscodes\/digitalsourcetype\/trainedAlgorithmicMedia<\/code>/
    );
  });
});

describe('Multimodal GEO 2026 upgrade contracts', () => {
  const rel = 'src/pages/blog/multimodal-geo-2026.astro';
  const abs = join(PAGES, 'blog', 'multimodal-geo-2026.astro');

  it('satisfies dateModified, description length, provenance, SVG DOM, FAQPage, links, and hygiene', () => {
    expect(existsSync(abs)).toBe(true);
    const src = readFileSync(abs, 'utf8');

    expect(src).toMatch(/dateModified:\s*'2026-12-09'/);

    const desc = extractLayoutDescription(src);
    expect(desc, `${rel} missing plain single-line description`).not.toBeNull();
    expect(desc).not.toContain('{');
    expect(desc.length).toBeGreaterThanOrEqual(140);
    expect(desc.length).toBeLessThanOrEqual(160);

    const internalLinks = (src.match(/href="\//g) || []).length;
    expect(internalLinks, `${rel} internal links: ${internalLinks}`).toBeGreaterThanOrEqual(18);

    expect(src).toContain('C2PA');
    expect(src).toContain('SynthID');
    expect(src).toContain('ImageObject');
    expect(src).toContain('trainedAlgorithmicMedia');
    expect(src).toMatch(/<svg[\s\S]*aria-labelledby=/);
    expect(src).toMatch(/<title[^>]*>/);
    expect(src).toMatch(/<desc[^>]*>/);
    expect(src).toMatch(/<text[^>]*>/);

    expect(src).toContain("'@type': 'FAQPage'");
    expect(src).toMatch(/'@type':\s*'Question',\s*name:\s*'/);

    expect(src).not.toMatch(/3\.2\s*(?:×|x|&times;)/i);
    assertPageHygiene(src, rel);
  });
});

describe('Routing, hreflang, indexes, sitemap, and llms.txt registration', () => {
  it('keeps /zh/blog/multimodal-geo-2026 absent and preserves 301 redirect', () => {
    expect(existsSync(join(PAGES, 'zh', 'blog', 'multimodal-geo-2026.astro'))).toBe(false);
    const redirects = readFileSync(join(ROOT, 'public', '_redirects'), 'utf8');
    expect(redirects).toMatch(/^\/zh\/blog\/multimodal-geo-2026\/\s+\/blog\/multimodal-geo-2026\/\s+301\b/m);
    expect(redirects).toMatch(/^\/zh\/blog\/multimodal-geo-2026\s+\/blog\/multimodal-geo-2026\/\s+301\b/m);
  });

  it('pairs EN and ZH nano-banana-3-geo-benchmark via hreflang alternates', () => {
    const alt = alternates('https://geoscore.help', '/blog/nano-banana-3-geo-benchmark/');
    expect(alt).toEqual({
      en: 'https://geoscore.help/blog/nano-banana-3-geo-benchmark/',
      zh: 'https://geoscore.help/zh/blog/nano-banana-3-geo-benchmark/',
      xDefault: 'https://geoscore.help/blog/nano-banana-3-geo-benchmark/',
    });
  });

  it('registers updated counts and posts in EN and ZH blog indexes', () => {
    const enIndex = readFileSync(join(PAGES, 'blog', 'index.astro'), 'utf8');
    expect(enIndex).toContain('All (19)');
    expect(enIndex).toContain("slug: 'nano-banana-3-geo-benchmark'");
    expect(enIndex).toContain("slug: 'multimodal-geo-2026'");

    const zhIndex = readFileSync(join(PAGES, 'zh', 'blog', 'index.astro'), 'utf8');
    expect(zhIndex).toContain('全部 (5)');
    expect(zhIndex).toContain('data-filter="analysis"');
    expect(zhIndex).toContain('/zh/blog/nano-banana-3-geo-benchmark/');
  });

  it('registers routes and 2026-12-09 in public/sitemap.xml and public/llms.txt', () => {
    const sitemap = readFileSync(join(ROOT, 'public', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain(
      '<loc>https://geoscore.help/blog/nano-banana-3-geo-benchmark/</loc><lastmod>2026-12-09</lastmod>'
    );
    expect(sitemap).toMatch(
      /<loc>https:\/\/geoscore\.help\/zh\/blog\/nano-banana-3-geo-benchmark\/<\/loc>\s*<lastmod>2026-12-09<\/lastmod>/
    );
    expect(sitemap).toContain(
      '<loc>https://geoscore.help/blog/multimodal-geo-2026/</loc><lastmod>2026-12-09</lastmod>'
    );

    const llms = readFileSync(join(ROOT, 'public', 'llms.txt'), 'utf8');
    expect(llms).toContain('https://geoscore.help/blog/nano-banana-3-geo-benchmark/');
    expect(llms).toContain('https://geoscore.help/zh/blog/nano-banana-3-geo-benchmark/');
    expect(llms).toContain('https://geoscore.help/blog/multimodal-geo-2026/');
  });
});
