#!/usr/bin/env node
/**
 * Reproducible Nano Banana 3 GEO cohort scanner.
 *
 * Imports GeoScore's own production analyzer (`src/lib/node-scanner.js`),
 * JSON-LD extractor (`src/lib/analyzers/schema.js`), and word counter
 * (`src/lib/text-utils.js`) so published benchmark numbers come from the
 * exact shipped scoring engine.
 *
 * Features a single-fetch preflight HTML probe before `auditUrl(url)` to:
 *  - refuse scoring HTTP 403/429 or Cloudflare/bot challenge pages (`waf_blocked`)
 *  - refuse scoring DNS/timeout/404/5xx/empty-HTML responses (`network_error`)
 *  - inspect full un-truncated HTML for CSR empty-shell detection and recursive
 *    JSON-LD `@type` coverage (`SoftwareApplication`, `WebApplication`,
 *    `ImageObject`, `Organization`, `FAQPage`).
 *
 * Usage:
 *   node --use-env-proxy tools/scan-nano-banana-3.mjs
 *   node tools/scan-nano-banana-3.mjs --dry-run
 *   node --use-env-proxy tools/scan-nano-banana-3.mjs --concurrency 4 --timeout 20000
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditUrl } from '../src/lib/node-scanner.js';
import { extractJsonLd } from '../src/lib/analyzers/schema.js';
import { countWords } from '../src/lib/text-utils.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const AUDIT_DATE = '2026-12-09';

const DIM_KEYS = [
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

const UA = 'Mozilla/5.0 (compatible; GeoScore-Auditer/1.0; +https://geoscore.help)';

const WAF_CHALLENGE_RE =
  /Just a moment\.\.\.|cf-browser-verification|Attention Required!\s*\|\s*Cloudflare|Verify you are human|Enable JavaScript and cookies to continue/i;

const EMPTY_SPA_MOUNT_RE =
  /<div[^>]+id=["'](?:root|app|__next|__nuxt)["'][^>]*>(?:\s|<!--[\s\S]*?-->|<div[^>]*class=["'][^"']*spinner[^"']*["'][^>]*>\s*<\/div>)*<\/div>/i;

const MULTI_LABEL_PUBLIC_SUFFIXES = new Set([
  'co.uk',
  'org.uk',
  'ac.uk',
  'gov.uk',
  'com.cn',
  'net.cn',
  'org.cn',
  'com.au',
  'net.au',
  'org.au',
  'co.jp',
  'ne.jp',
  'or.jp',
  'com.br',
  'com.tw',
  'com.hk',
  'co.kr',
  'co.in',
  'com.sg',
  'com.mx',
]);

const DISCOVERY_CRITERIA = {
  date: AUDIT_DATE,
  deduplicationRule:
    'Strict registrable host (eTLD+1) deduplication: at most 1 canonical URL per registrable domain (including multi-label public suffixes such as .co.uk and .org.uk, and at most 1 google.com surface while keeping distinct .google domains such as blog.google, deepmind.google, gemini.google, and antigravity.google separate).',
  queries: [
    '"nano banana 3" site:blog.google OR site:deepmind.google OR site:ai.google.dev OR site:gemini.google.com',
    '"nano banana" gemini image site:fal.ai OR site:replicate.com OR site:krea.ai OR site:higgsfield.ai OR site:freepik.com',
    '"nano banana" gemini image site:openart.ai OR site:pollo.ai OR site:leonardo.ai OR site:ideogram.ai OR site:runwayml.com OR site:poe.com',
    '"nano banana 3" wavespeed OR kie.ai OR aimlapi OR openrouter OR together.ai OR recraft OR bria',
    '"nano banana" image generator site:fotor.com OR site:lovart.ai OR site:imagine.art OR site:easeus.com OR site:vidnoz.com OR site:myedit.online OR site:artguru.ai',
    '"nano banana" site:leonardo.ai OR site:together.ai OR site:seaart.ai OR site:nightcafe.studio OR site:getimg.ai OR site:pika.art OR site:artlist.io',
    '"nano banana 3" ai generator OR online OR app',
    '"nano banana 3" free online image generator -site:google.com -site:deepmind.google -site:blog.google',
    '"nano-banana" OR "nanobanana" ai image generator site:.ai OR site:.io OR site:.app OR site:.com -site:google.com',
    '"nano banana" "prompt" OR "prompts" site:.ai OR site:.app OR site:.org OR site:.net -site:google.com',
    '"nanobanana3" OR "nanobanana.ai" OR "nanobanana.pro" OR "nanobanana.co" OR "nanobanana.art" OR "nanobanana.dev"',
    'site:theresanaiforthat.com OR site:futurepedia.io OR site:toolify.ai "nano banana"',
  ],
  inclusionRules: [
    'Live HTTP/HTTPS landing, model card, API guide, or generator/prompt page specifically covering Nano Banana 3 or the Google Nano Banana Gemini image ecosystem as of 2026-12-09.',
    'Non-parked domain verified via search discovery and HTTP probe.',
    'Unique registrable domain (eTLD+1) across the entire 30-50 candidate cohort.',
  ],
  exclusionRules: [
    'Social media profiles, forum/community threads, and news roundups without an interactive tool, API endpoint, model card, or prompt hub.',
    'Raw GitHub repository URLs without a dedicated product landing domain.',
    'Duplicate subdomains, localized mirrors, or secondary paths under an already-included registrable domain.',
  ],
  strataDefinition: {
    official_ecosystem:
      'Official Google/DeepMind Nano Banana 3 properties and major AI model API/creative platforms integrating Nano Banana / Gemini image generation.',
    third_party_indie:
      'Independent third-party Nano Banana 3 wrappers, online image generators, prompt libraries, workflow guides, and AI tool directories.',
  },
};

const RAW_CANDIDATES = [
  // --- Stratum 1: official_ecosystem (24 unique registrable domains) ---
  {
    url: 'https://blog.google/innovation-and-ai/models-and-research/gemini-models/nano-banana-3/',
    stratum: 'official_ecosystem',
    label: 'Google Keyword Blog (Nano Banana 3)',
  },
  {
    url: 'https://deepmind.google/models/model-cards/nano-banana-3/',
    stratum: 'official_ecosystem',
    label: 'Google DeepMind Model Card',
  },
  {
    url: 'https://aistudio.google.com/models/nano-banana',
    stratum: 'official_ecosystem',
    label: 'Google AI Studio',
  },
  {
    url: 'https://gemini.google/overview/image-generation/',
    stratum: 'official_ecosystem',
    label: 'Google Gemini Image Generation',
  },
  {
    url: 'https://antigravity.google/blog/nano-banana-3/',
    stratum: 'official_ecosystem',
    label: 'Google Antigravity Blog',
  },
  {
    url: 'https://fal.ai/models/google/nano-banana-3',
    stratum: 'official_ecosystem',
    label: 'fal.ai',
  },
  {
    url: 'https://replicate.com/google/nano-banana-3',
    stratum: 'official_ecosystem',
    label: 'Replicate',
  },
  {
    url: 'https://www.krea.ai/models/nano-banana-3',
    stratum: 'official_ecosystem',
    label: 'Krea AI',
  },
  {
    url: 'https://higgsfield.ai/nano-banana-3',
    stratum: 'official_ecosystem',
    label: 'Higgsfield AI',
  },
  {
    url: 'https://www.pixelcut.ai/ai-image-generator/models/nano-banana-3',
    stratum: 'official_ecosystem',
    label: 'Pixelcut',
  },
  {
    url: 'https://kie.ai/nano-banana-3',
    stratum: 'official_ecosystem',
    label: 'Kie.ai',
  },
  {
    url: 'https://wavespeed.ai/models/google/nano-banana-3/edit',
    stratum: 'official_ecosystem',
    label: 'WaveSpeed AI',
  },
  {
    url: 'https://openrouter.ai/google/gemini-nano-banana-3',
    stratum: 'official_ecosystem',
    label: 'OpenRouter',
  },
  {
    url: 'https://vercel.com/ai-gateway/models/google/gemini-nano-banana-3',
    stratum: 'official_ecosystem',
    label: 'Vercel AI Gateway',
  },
  {
    url: 'https://picsart.com/api-platform/models/gemini-nano-banana-3/playground',
    stratum: 'official_ecosystem',
    label: 'Picsart API Playground',
  },
  {
    url: 'https://www.recraft.ai/ai-models/nano-banana',
    stratum: 'official_ecosystem',
    label: 'Recraft',
  },
  {
    url: 'https://openart.ai/blog/nano-banana-2-1-overview',
    stratum: 'official_ecosystem',
    label: 'OpenArt',
  },
  {
    url: 'https://dev.runwayml.com/learn/nano-banana-2-api',
    stratum: 'official_ecosystem',
    label: 'Runway Developer Docs',
  },
  {
    url: 'https://poe.com/nano-banana-pro',
    stratum: 'official_ecosystem',
    label: 'Poe',
  },
  {
    url: 'https://getimg.ai/models/gemini-image-nano-banana',
    stratum: 'official_ecosystem',
    label: 'getimg.ai',
  },
  {
    url: 'https://pika.art/apps/nano-banana',
    stratum: 'official_ecosystem',
    label: 'Pika',
  },
  {
    url: 'https://pollo.ai/hub/how-to-use-nano-banana-in-chatgpt-and-claude',
    stratum: 'official_ecosystem',
    label: 'Pollo AI',
  },
  {
    url: 'https://ideogram.ai/create',
    stratum: 'official_ecosystem',
    label: 'Ideogram',
  },
  {
    url: 'https://civitai.com/ecosystems/nano-banana',
    stratum: 'official_ecosystem',
    label: 'Civitai',
  },

  // --- Stratum 2: third_party_indie (20 unique registrable domains) ---
  {
    url: 'https://nanobanana.io/nano-banana-3',
    stratum: 'third_party_indie',
    label: 'NanoBanana.io',
  },
  {
    url: 'https://www.nano-banana-3.org/tools/free-image-generator',
    stratum: 'third_party_indie',
    label: 'Nano-Banana-3.org',
  },
  {
    url: 'https://pixeldojo.ai/guides/nano-banana-3-prompting-guide',
    stratum: 'third_party_indie',
    label: 'PixelDojo',
  },
  {
    url: 'https://www.nano-banana.ai/ai_generator',
    stratum: 'third_party_indie',
    label: 'Nano-Banana.ai',
  },
  {
    url: 'https://banananano.ai/',
    stratum: 'third_party_indie',
    label: 'BananaNano.ai',
  },
  {
    url: 'https://nanobanana.org/',
    stratum: 'third_party_indie',
    label: 'NanoBanana.org',
  },
  {
    url: 'https://nanobananana.com/',
    stratum: 'third_party_indie',
    label: 'NanoBananana.com',
  },
  {
    url: 'https://www.nanobananai.ai/blog/nano-banana-google-ai-studio',
    stratum: 'third_party_indie',
    label: 'NanoBananAI.ai',
  },
  {
    url: 'https://bananaprompts.org/',
    stratum: 'third_party_indie',
    label: 'BananaPrompts.org',
  },
  {
    url: 'https://www.nanobana.net/prompts',
    stratum: 'third_party_indie',
    label: 'NanoBana.net',
  },
  {
    url: 'https://nanobananaprompt.org/',
    stratum: 'third_party_indie',
    label: 'NanoBananaPrompt.org',
  },
  {
    url: 'https://editee.app/nano-banana-prompts',
    stratum: 'third_party_indie',
    label: 'Editee.app',
  },
  {
    url: 'https://www.nanobananapro.org/prompts',
    stratum: 'third_party_indie',
    label: 'NanoBananaPro.org',
  },
  {
    url: 'https://www.orcarouter.ai/blog/nano-banana-3-editing-workflow',
    stratum: 'third_party_indie',
    label: 'OrcaRouter.ai',
  },
  {
    url: 'https://fooocus.one/',
    stratum: 'third_party_indie',
    label: 'Fooocus.one',
  },
  {
    url: 'https://bananai.io/',
    stratum: 'third_party_indie',
    label: 'BananAI.io',
  },
  {
    url: 'https://nanabanana.pro/nano-banana-3',
    stratum: 'third_party_indie',
    label: 'NanaBanana.pro',
  },
  {
    url: 'https://nanobananao.com/',
    stratum: 'third_party_indie',
    label: 'NanoBananaO.com',
  },
  {
    url: 'https://nano-banana.art/',
    stratum: 'third_party_indie',
    label: 'Nano-Banana.art',
  },
  {
    url: 'https://www.toolify.ai/tool/banana-ai',
    stratum: 'third_party_indie',
    label: 'Toolify.ai',
  },
];

function getRegistrableDomain(hostname) {
  const clean = String(hostname || '')
    .toLowerCase()
    .trim()
    .replace(/\.$/, '');
  if (!clean) return '';
  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  const lastTwo = parts.slice(-2).join('.');
  if (MULTI_LABEL_PUBLIC_SUFFIXES.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

function deduplicateCandidates(rawList) {
  const seen = new Set();
  const deduped = [];
  for (const item of rawList) {
    const parsed = new URL(item.url);
    const registrableDomain = getRegistrableDomain(parsed.hostname);
    if (seen.has(registrableDomain)) {
      throw new Error(`Duplicate registrable domain in cohort: ${registrableDomain} (${item.url})`);
    }
    seen.add(registrableDomain);
    deduped.push({
      ...item,
      registrableDomain,
    });
  }
  return deduped;
}

const CANDIDATES = deduplicateCandidates(RAW_CANDIDATES);

function isWafChallenge(httpStatus, html) {
  if (httpStatus === 403 || httpStatus === 429) return true;
  if (!html) return false;
  return WAF_CHALLENGE_RE.test(html);
}

function extractVisibleText(html) {
  return String(html || '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function computeCsrEmptyShell(fullHtml) {
  const html = String(fullHtml || '');
  const visibleText = extractVisibleText(html);
  const wordCount = countWords(visibleText);
  const scriptCount = (html.match(/<script\b/gi) || []).length;
  const hasEmptyMount = EMPTY_SPA_MOUNT_RE.test(html);
  const csrEmptyShell =
    (wordCount < 120 && hasEmptyMount) ||
    (wordCount < 50 && scriptCount >= 3);
  return {
    wordCount,
    scriptCount,
    hasEmptyMount,
    csrEmptyShell,
  };
}

function normalizeSchemaType(rawType) {
  return String(rawType || '')
    .trim()
    .replace(/^https?:\/\/schema\.org\//i, '');
}

function collectJsonLdTypes(html) {
  const blocks = extractJsonLd(String(html || ''));
  const typeSet = new Set();

  function walk(node) {
    if (!node) return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (typeof node !== 'object') return;

    const rawType = node['@type'];
    if (typeof rawType === 'string') {
      const normalized = normalizeSchemaType(rawType);
      if (normalized) typeSet.add(normalized);
    } else if (Array.isArray(rawType)) {
      for (const t of rawType) {
        if (typeof t === 'string') {
          const normalized = normalizeSchemaType(t);
          if (normalized) typeSet.add(normalized);
        }
      }
    }

    for (const val of Object.values(node)) {
      if (val && typeof val === 'object') walk(val);
    }
  }

  for (const block of blocks) {
    walk(block);
  }

  const jsonLdTypes = Array.from(typeSet).sort();
  return {
    jsonLdTypes,
    hasSoftwareApplication: typeSet.has('SoftwareApplication'),
    hasWebApplication: typeSet.has('WebApplication'),
    hasImageObject: typeSet.has('ImageObject'),
    hasOrganization: typeSet.has('Organization'),
    hasFaqPage: typeSet.has('FAQPage'),
  };
}

function bandForScore(score) {
  if (typeof score !== 'number' || Number.isNaN(score)) return null;
  if (score >= 86) return '86-100';
  if (score >= 68) return '68-85';
  if (score >= 36) return '36-67';
  return '0-35';
}

function round1(val) {
  return Math.round(val * 10) / 10;
}

function pct(part, total) {
  if (!total) return 0;
  return round1((part / total) * 100);
}

function computeMedian(sortedNumbers) {
  if (!sortedNumbers.length) return null;
  const mid = Math.floor(sortedNumbers.length / 2);
  if (sortedNumbers.length % 2 === 1) {
    return round1(sortedNumbers[mid]);
  }
  return round1((sortedNumbers[mid - 1] + sortedNumbers[mid]) / 2);
}

function computeCohortGroupStats(groupSites) {
  const scored = groupSites.filter((s) => s.ok === true && typeof s.score === 'number');
  const scores = scored.map((s) => s.score).sort((a, b) => a - b);
  return {
    candidates: groupSites.length,
    scored: scored.length,
    unreachable: groupSites.filter((s) => s.ok === false).length,
    wafBlocked: groupSites.filter((s) => s.reachability === 'waf_blocked').length,
    networkError: groupSites.filter((s) => s.reachability === 'network_error').length,
    medianScore: computeMedian(scores),
    meanScore: scores.length ? round1(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    minScore: scores.length ? scores[0] : null,
    maxScore: scores.length ? scores[scores.length - 1] : null,
  };
}

function computeSummary(sites) {
  const totalCandidates = sites.length;
  const scoredSites = sites.filter((s) => s.ok === true && typeof s.score === 'number');
  const scoredCount = scoredSites.length;
  const wafBlockedCount = sites.filter((s) => s.reachability === 'waf_blocked').length;
  const networkErrorCount = sites.filter((s) => s.reachability === 'network_error').length;
  const unreachableCount = wafBlockedCount + networkErrorCount;

  const sortedScores = scoredSites.map((s) => s.score).sort((a, b) => a - b);
  const medianScore = computeMedian(sortedScores);
  const meanScore = scoredCount
    ? round1(sortedScores.reduce((a, b) => a + b, 0) / scoredCount)
    : null;
  const minScore = scoredCount ? sortedScores[0] : null;
  const maxScore = scoredCount ? sortedScores[sortedScores.length - 1] : null;

  const bands = {
    critical_0_35: scoredSites.filter((s) => s.score < 36).length,
    basic_36_67: scoredSites.filter((s) => s.score >= 36 && s.score <= 67).length,
    good_68_85: scoredSites.filter((s) => s.score >= 68 && s.score <= 85).length,
    excellent_86_100: scoredSites.filter((s) => s.score >= 86).length,
  };

  const cohortBreakdown = {
    official_ecosystem: computeCohortGroupStats(
      sites.filter((s) => s.stratum === 'official_ecosystem')
    ),
    third_party_indie: computeCohortGroupStats(
      sites.filter((s) => s.stratum === 'third_party_indie')
    ),
  };

  const csrEmptyShellCount = scoredSites.filter((s) => s.csrEmptyShell === true).length;
  const thinContentCount = scoredSites.filter((s) => s.thinContent === true).length;

  const hasRobotsTxtCount = scoredSites.filter((s) => s.hasRobotsTxt === true).length;
  const noRobotsTxtCount = scoredSites.filter((s) => s.hasRobotsTxt === false).length;
  const robotsBlocksAnyAiCount = scoredSites.filter((s) => s.robotsBlocksAnyAi === true).length;
  const robotsBlocksGptbotCount = scoredSites.filter((s) => s.robotsBlocksGptbot === true).length;

  const hasLlmsTxtCount = scoredSites.filter((s) => s.hasLlmsTxt === true).length;
  const llmsTxtHtmlFallbackCount = scoredSites.filter((s) => s.llmsTxtIsHtmlFallback === true).length;
  const validLlmsTxtCount = scoredSites.filter(
    (s) => s.hasLlmsTxt === true && s.llmsTxtIsHtmlFallback === false
  ).length;

  const softwareApplicationCount = scoredSites.filter((s) => s.hasSoftwareApplication).length;
  const webApplicationCount = scoredSites.filter((s) => s.hasWebApplication).length;
  const imageObjectCount = scoredSites.filter((s) => s.hasImageObject).length;
  const anyAppOrImageCount = scoredSites.filter(
    (s) => s.hasSoftwareApplication || s.hasWebApplication || s.hasImageObject
  ).length;
  const organizationCount = scoredSites.filter((s) => s.hasOrganization).length;
  const faqPageCount = scoredSites.filter((s) => s.hasFaqPage).length;

  const dimensionMeans = {};
  for (const key of DIM_KEYS) {
    const dimItems = scoredSites
      .map((s) => s.dimensions && s.dimensions[key])
      .filter((d) => d && typeof d.score === 'number');
    const maxScoreVal = dimItems.length ? dimItems[0].maxScore : null;
    dimensionMeans[key] = {
      meanScore: dimItems.length
        ? round1(dimItems.reduce((sum, d) => sum + d.score, 0) / dimItems.length)
        : null,
      maxScore: maxScoreVal,
      meanPercentage: dimItems.length
        ? round1(dimItems.reduce((sum, d) => sum + d.percentage, 0) / dimItems.length)
        : null,
    };
  }

  return {
    totalCandidates,
    scoredCount,
    unreachableCount,
    wafBlockedCount,
    networkErrorCount,
    medianScore,
    meanScore,
    minScore,
    maxScore,
    bands,
    cohortBreakdown,
    csrEmptyShellCount,
    csrEmptyShellRatePct: pct(csrEmptyShellCount, scoredCount),
    thinContentCount,
    thinContentRatePct: pct(thinContentCount, scoredCount),
    hasRobotsTxtCount,
    noRobotsTxtCount,
    robotsBlocksAnyAiCount,
    robotsBlocksAnyAiRateOfScoredPct: pct(robotsBlocksAnyAiCount, scoredCount),
    robotsBlocksAnyAiRateOfRobotsPct: pct(robotsBlocksAnyAiCount, hasRobotsTxtCount),
    robotsBlocksGptbotCount,
    hasLlmsTxtCount,
    llmsTxtAdoptionPct: pct(hasLlmsTxtCount, scoredCount),
    llmsTxtHtmlFallbackCount,
    validLlmsTxtCount,
    validLlmsTxtAdoptionPct: pct(validLlmsTxtCount, scoredCount),
    schemaCoverage: {
      softwareApplicationCount,
      softwareApplicationPct: pct(softwareApplicationCount, scoredCount),
      webApplicationCount,
      webApplicationPct: pct(webApplicationCount, scoredCount),
      imageObjectCount,
      imageObjectPct: pct(imageObjectCount, scoredCount),
      anyAppOrImageCount,
      anyAppOrImagePct: pct(anyAppOrImageCount, scoredCount),
      organizationCount,
      organizationPct: pct(organizationCount, scoredCount),
      faqPageCount,
      faqPagePct: pct(faqPageCount, scoredCount),
    },
    dimensionMeans,
  };
}

function makeUnreachableSite(candidate, { reachability, httpStatus, finalUrl, error, elapsedMs }) {
  return {
    url: candidate.url,
    finalUrl: finalUrl || candidate.url,
    registrableDomain: candidate.registrableDomain,
    stratum: candidate.stratum,
    label: candidate.label,
    ok: false,
    reachability,
    httpStatus: httpStatus ?? null,
    error: error || null,
    score: null,
    level: null,
    band: null,
    wordCount: null,
    thinContent: null,
    csrEmptyShell: null,
    hasRobotsTxt: null,
    robotsBlocksAnyAi: null,
    robotsBlocksGptbot: null,
    hasLlmsTxt: null,
    llmsTxtIsHtmlFallback: null,
    hasSoftwareApplication: null,
    hasWebApplication: null,
    hasImageObject: null,
    hasOrganization: null,
    hasFaqPage: null,
    jsonLdTypes: [],
    negativeSignalIds: [],
    deductionTotal: null,
    piFlagCount: null,
    dimensions: null,
    elapsedMs,
  };
}

async function scanCandidate(candidate, timeoutMs) {
  const started = Date.now();
  let httpStatus = null;
  let finalUrl = candidate.url;
  let fullHtml = '';

  try {
    const res = await fetch(candidate.url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'User-Agent': UA,
        Accept: 'text/html,application/xhtml+xml,application/json,text/plain,*/*',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    httpStatus = res.status;
    finalUrl = res.url || candidate.url;
    fullHtml = await res.text();
  } catch (err) {
    return makeUnreachableSite(candidate, {
      reachability: 'network_error',
      httpStatus,
      finalUrl,
      error: String(err && err.message ? err.message : err).slice(0, 160),
      elapsedMs: Date.now() - started,
    });
  }

  if (isWafChallenge(httpStatus, fullHtml)) {
    return makeUnreachableSite(candidate, {
      reachability: 'waf_blocked',
      httpStatus,
      finalUrl,
      error:
        httpStatus === 403 || httpStatus === 429
          ? `HTTP ${httpStatus} WAF/bot block`
          : 'Cloudflare/bot challenge interstitial detected',
      elapsedMs: Date.now() - started,
    });
  }

  if (httpStatus < 200 || httpStatus >= 300 || !fullHtml || !fullHtml.trim()) {
    return makeUnreachableSite(candidate, {
      reachability: 'network_error',
      httpStatus,
      finalUrl,
      error: !fullHtml || !fullHtml.trim() ? `Empty HTML body (HTTP ${httpStatus})` : `HTTP ${httpStatus}`,
      elapsedMs: Date.now() - started,
    });
  }

  let auditResult;
  try {
    auditResult = await Promise.race([
      auditUrl(candidate.url),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(`auditUrl timeout after ${timeoutMs}ms`)), timeoutMs)
      ),
    ]);
  } catch (err) {
    return makeUnreachableSite(candidate, {
      reachability: 'network_error',
      httpStatus,
      finalUrl,
      error: String(err && err.message ? err.message : err).slice(0, 160),
      elapsedMs: Date.now() - started,
    });
  }

  const shellInfo = computeCsrEmptyShell(fullHtml);
  const schemaInfo = collectJsonLdTypes(fullHtml);

  const dims = auditResult.dimensions || {};
  const dimensions = {};
  for (const key of DIM_KEYS) {
    const d = dims[key] || {};
    dimensions[key] = {
      score: typeof d.score === 'number' ? d.score : 0,
      maxScore: typeof d.maxScore === 'number' ? d.maxScore : 0,
      weight: typeof d.weight === 'number' ? d.weight : 0,
      percentage: typeof d.percentage === 'number' ? d.percentage : 0,
    };
  }

  const aiChecks = Array.isArray(dims.aiCrawlability?.checks) ? dims.aiCrawlability.checks : [];
  const hasRobotsTxt = Boolean(auditResult.raw?.robotsTxt && String(auditResult.raw.robotsTxt).trim());
  const robotsBlocksGptbot = aiChecks.some((c) => c.id === 'gptbot' && c.passed === false);
  const robotsBlocksAnyAi = aiChecks.some((c) => c.passed === false);
  const hasLlmsTxt = Boolean(auditResult.raw?.llmsTxt && String(auditResult.raw.llmsTxt).trim());
  const llmsTxtIsHtmlFallback = hasLlmsTxt
    ? /^\s*(?:<!doctype\s+html|<html\b)/i.test(String(auditResult.raw.llmsTxt))
    : false;

  const negChecks = Array.isArray(auditResult.negativeSignals?.checks)
    ? auditResult.negativeSignals.checks
    : [];
  const thinContent = negChecks.some((c) => c.id === 'thin-content' && c.passed === false);
  const deductions = Array.isArray(auditResult.negativeSignals?.deductions)
    ? auditResult.negativeSignals.deductions
    : [];
  const negativeSignalIds = deductions.map((d) => d.id);
  const deductionTotal = deductions.reduce((sum, d) => sum + (d.deduction || 0), 0);
  const piFlagCount = Array.isArray(auditResult.promptInjection?.flags)
    ? auditResult.promptInjection.flags.length
    : 0;

  return {
    url: candidate.url,
    finalUrl,
    registrableDomain: candidate.registrableDomain,
    stratum: candidate.stratum,
    label: candidate.label,
    ok: true,
    reachability: 'scored',
    httpStatus,
    error: null,
    score: auditResult.score,
    level: auditResult.level,
    band: bandForScore(auditResult.score),
    wordCount: shellInfo.wordCount,
    thinContent,
    csrEmptyShell: shellInfo.csrEmptyShell,
    hasRobotsTxt,
    robotsBlocksAnyAi,
    robotsBlocksGptbot,
    hasLlmsTxt,
    llmsTxtIsHtmlFallback,
    hasSoftwareApplication: schemaInfo.hasSoftwareApplication,
    hasWebApplication: schemaInfo.hasWebApplication,
    hasImageObject: schemaInfo.hasImageObject,
    hasOrganization: schemaInfo.hasOrganization,
    hasFaqPage: schemaInfo.hasFaqPage,
    jsonLdTypes: schemaInfo.jsonLdTypes,
    negativeSignalIds,
    deductionTotal,
    piFlagCount,
    dimensions,
    elapsedMs: Date.now() - started,
  };
}

const CSV_HEADER = [
  'url',
  'finalUrl',
  'registrableDomain',
  'stratum',
  'ok',
  'reachability',
  'httpStatus',
  'score',
  'level',
  'band',
  ...DIM_KEYS,
  'wordCount',
  'thinContent',
  'csrEmptyShell',
  'hasRobotsTxt',
  'robotsBlocksAnyAi',
  'robotsBlocksGptbot',
  'hasLlmsTxt',
  'llmsTxtIsHtmlFallback',
  'hasSoftwareApplication',
  'hasWebApplication',
  'hasImageObject',
  'hasOrganization',
  'hasFaqPage',
  'jsonLdTypes',
  'elapsedMs',
  'error',
];

function csvEscape(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function siteToCsvRow(site) {
  const boolCol = (b) => (b === null || b === undefined ? '' : b ? '1' : '0');
  const dimCols = DIM_KEYS.map((k) =>
    site.dimensions && site.dimensions[k] ? site.dimensions[k].score : ''
  );
  const cols = [
    site.url,
    site.finalUrl,
    site.registrableDomain,
    site.stratum,
    site.ok ? '1' : '0',
    site.reachability,
    site.httpStatus ?? '',
    site.score ?? '',
    site.level ?? '',
    site.band ?? '',
    ...dimCols,
    site.wordCount ?? '',
    boolCol(site.thinContent),
    boolCol(site.csrEmptyShell),
    boolCol(site.hasRobotsTxt),
    boolCol(site.robotsBlocksAnyAi),
    boolCol(site.robotsBlocksGptbot),
    boolCol(site.hasLlmsTxt),
    boolCol(site.llmsTxtIsHtmlFallback),
    boolCol(site.hasSoftwareApplication),
    boolCol(site.hasWebApplication),
    boolCol(site.hasImageObject),
    boolCol(site.hasOrganization),
    boolCol(site.hasFaqPage),
    (site.jsonLdTypes || []).join(';'),
    site.elapsedMs ?? '',
    site.error ?? '',
  ];
  return cols.map(csvEscape).join(',');
}

function parseArgs(argv) {
  const opt = (name, dflt) => {
    const idx = argv.indexOf(name);
    return idx >= 0 && argv[idx + 1] ? argv[idx + 1] : dflt;
  };
  return {
    dryRun: argv.includes('--dry-run'),
    concurrency: Math.max(1, Number(opt('--concurrency', '4')) || 4),
    timeout: Math.max(2000, Number(opt('--timeout', '20000')) || 20000),
    outJson: path.resolve(REPO, opt('--out-json', 'data/nano-banana-3-sites.json')),
    outCsv: path.resolve(REPO, opt('--out-csv', 'data/nano-banana-3-sites.csv')),
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (CANDIDATES.length < 30 || CANDIDATES.length > 50) {
    throw new Error(`Cohort size ${CANDIDATES.length} outside required [30, 50] range.`);
  }

  const officialCount = CANDIDATES.filter((c) => c.stratum === 'official_ecosystem').length;
  const indieCount = CANDIDATES.filter((c) => c.stratum === 'third_party_indie').length;

  if (opts.dryRun) {
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          date: AUDIT_DATE,
          totalCandidates: CANDIDATES.length,
          official_ecosystem: officialCount,
          third_party_indie: indieCount,
          outJson: opts.outJson,
          outCsv: opts.outCsv,
          discoveryCriteria: DISCOVERY_CRITERIA,
          candidates: CANDIDATES,
        },
        null,
        2
      )
    );
    return;
  }

  console.error(
    `[nano-banana-3] scanning ${CANDIDATES.length} unique domains (official_ecosystem=${officialCount}, third_party_indie=${indieCount}) concurrency=${opts.concurrency} timeout=${opts.timeout}ms`
  );

  const results = new Array(CANDIDATES.length);
  let cursor = 0;
  let completed = 0;

  async function worker() {
    for (;;) {
      const idx = cursor++;
      if (idx >= CANDIDATES.length) return;
      const cand = CANDIDATES[idx];
      const res = await scanCandidate(cand, opts.timeout);
      results[idx] = res;
      completed++;
      const statusLabel = res.ok
        ? `score=${res.score} (${res.level}) words=${res.wordCount} csr=${res.csrEmptyShell} llms=${res.hasLlmsTxt}`
        : `${res.reachability} (${res.error})`;
      console.error(
        `[${completed}/${CANDIDATES.length}] ${cand.registrableDomain} [${cand.stratum}] -> ${statusLabel}`
      );
    }
  }

  const t0 = Date.now();
  await Promise.all(Array.from({ length: opts.concurrency }, worker));
  const totalElapsedMs = Date.now() - t0;

  const summary = computeSummary(results);

  const payload = {
    meta: {
      date: AUDIT_DATE,
      generatedAt: new Date().toISOString(),
      elapsedMs: totalElapsedMs,
      engine: 'GeoScore src/lib/node-scanner.js (11 dimensions, 85 checks)',
      scopeNote:
        'Static technical GEO audit measuring crawlability, AI guidance, structured data, metadata, and SSR HTML signals. Does not measure live ChatGPT/Perplexity/Gemini citation share or causal citation lift.',
      discoveryCriteria: DISCOVERY_CRITERIA,
    },
    summary,
    sites: results,
  };

  fs.mkdirSync(path.dirname(opts.outJson), { recursive: true });
  fs.mkdirSync(path.dirname(opts.outCsv), { recursive: true });

  fs.writeFileSync(opts.outJson, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  const csvLines = [CSV_HEADER.join(','), ...results.map(siteToCsvRow)];
  fs.writeFileSync(opts.outCsv, csvLines.join('\n') + '\n', 'utf8');

  console.error(
    `\n[nano-banana-3] done in ${(totalElapsedMs / 1000).toFixed(1)}s: total=${summary.totalCandidates} scored=${summary.scoredCount} unreachable=${summary.unreachableCount} (waf=${summary.wafBlockedCount}, net=${summary.networkErrorCount}) median=${summary.medianScore} mean=${summary.meanScore}`
  );
  console.error(`[nano-banana-3] wrote ${opts.outJson}`);
  console.error(`[nano-banana-3] wrote ${opts.outCsv}`);
}

const invoked = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scan-nano-banana-3.mjs');
if (invoked) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

export {
  AUDIT_DATE,
  CANDIDATES,
  CSV_HEADER,
  DIM_KEYS,
  DISCOVERY_CRITERIA,
  bandForScore,
  collectJsonLdTypes,
  computeCsrEmptyShell,
  computeSummary,
  deduplicateCandidates,
  extractVisibleText,
  getRegistrableDomain,
  isWafChallenge,
  scanCandidate,
  siteToCsvRow,
};
