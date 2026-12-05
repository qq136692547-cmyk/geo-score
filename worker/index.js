/**
 * GeoScore CORS Proxy — Cloudflare Worker
 * Proxies fetch requests to public target URLs for CORS-restricted resources.
 *
 * Routes:
 *   GET /?url=https://example.com/robots.txt  — proxy fetch
 *   GET /fetch?url=...                         — alias
 *   GET /health                                — health check
 *
 * Deploy: cd worker && wrangler deploy -c wrangler.proxy.toml
 *         (DO NOT run bare `wrangler deploy` inside worker/ — `worker/wrangler.toml`
 *          belongs to `geoscore-payments`.)
 */

const DEFAULT_ALLOWED_ORIGINS = [
  'https://geoscore.help',
  'https://www.geoscore.help',
];

const RESERVED_SUFFIXES = [
  '.local',
  '.internal',
  '.arpa',
  '.localhost',
  '.test',
  '.invalid',
  '.example',
  '.onion',
  '.lan',
  '.corp',
  '.home',
  '.localdomain',
];

const REBIND_DOMAINS = [
  'nip.io',
  'sslip.io',
  'xip.io',
  'localtest.me',
  'lvh.me',
  'vcap.me',
];

const PUBLIC_DOMAIN_RE =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.(?:[a-z]{2,63}|xn--[a-z0-9]{2,59})$/;

const MAX_URL_LENGTH = 2048;
const MAX_REDIRECTS = 3;
const DEFAULT_TIMEOUT_MS = 10000;
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024;
const NULL_BODY_STATUSES = new Set([204, 205, 304]);

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; sandbox",
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
  'Vary': 'Origin',
};

/**
 * Checks whether a hostname is private, reserved, raw IP, or internal infrastructure.
 * @param {string} hostname
 * @returns {boolean}
 */
export function isBlockedHost(hostname) {
  if (typeof hostname !== 'string') return true;
  const host = hostname.trim().toLowerCase().replace(/\.+$/, '');
  if (!host || host === 'localhost' || host.length > 253) return true;
  if (!PUBLIC_DOMAIN_RE.test(host)) return true;

  for (let i = 0; i < RESERVED_SUFFIXES.length; i++) {
    if (host.endsWith(RESERVED_SUFFIXES[i])) return true;
  }

  if (host === 'geoscore.help' || host.endsWith('.geoscore.help')) return true;
  if (host === 'pages.dev' || host.endsWith('.pages.dev')) return true;
  if (host === 'workers.dev' || host.endsWith('.workers.dev')) return true;

  for (let i = 0; i < REBIND_DOMAINS.length; i++) {
    const domain = REBIND_DOMAINS[i];
    if (host === domain || host.endsWith('.' + domain)) return true;
  }

  return false;
}

/**
 * Validates and normalizes an external proxy target URL against SSRF rules.
 * @param {string} rawUrl
 * @returns {string|null} Normalized URL string or null if invalid/blocked.
 */
export function validateProxyTargetUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;

  let urlObj;
  try {
    urlObj = new URL(trimmed);
  } catch {
    return null;
  }

  if (urlObj.protocol !== 'https:' && urlObj.protocol !== 'http:') return null;
  if (urlObj.username || urlObj.password) return null;
  if (urlObj.port !== '') return null;
  if (isBlockedHost(urlObj.hostname)) return null;

  return urlObj.href;
}

/**
 * Resolves whether the incoming request Origin is permitted under the allowlist.
 * @param {Request} request
 * @param {Record<string, any>} [env]
 * @returns {{ allowed: boolean, origin: string|null }}
 */
export function resolveAllowedOrigin(request, env = {}) {
  const originHeader = request?.headers?.get?.('Origin');
  if (!originHeader) {
    const requireOrigin = String(env?.REQUIRE_ALLOWED_ORIGIN || '').toLowerCase() === 'true';
    return { allowed: !requireOrigin, origin: null };
  }

  const allowedSet = new Set(DEFAULT_ALLOWED_ORIGINS);
  if (typeof env?.ALLOWED_ORIGINS === 'string' && env.ALLOWED_ORIGINS.trim()) {
    const extras = env.ALLOWED_ORIGINS.split(',');
    for (let i = 0; i < extras.length; i++) {
      const candidate = extras[i].trim();
      if (candidate) allowedSet.add(candidate);
    }
  }

  if (allowedSet.has(originHeader)) {
    return { allowed: true, origin: originHeader };
  }

  return { allowed: false, origin: null };
}

async function readLimitedBody(response, maxBytes = DEFAULT_MAX_BYTES) {
  if (!response) return { text: '', truncated: false };
  if (!response.body || typeof response.body.getReader !== 'function') {
    if (typeof response.text !== 'function') return { text: '', truncated: false };
    const text = await response.text();
    const encoder = new TextEncoder();
    const encoded = encoder.encode(text);
    if (encoded.byteLength <= maxBytes) return { text, truncated: false };
    return {
      text: new TextDecoder().decode(encoded.subarray(0, maxBytes)),
      truncated: true,
    };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let totalBytes = 0;
  let out = '';
  let truncated = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      if (totalBytes + value.byteLength > maxBytes) {
        truncated = true;
        const remaining = maxBytes - totalBytes;
        if (remaining > 0) {
          out += decoder.decode(value.subarray(0, remaining), { stream: true });
        }
        await reader.cancel().catch(() => {});
        break;
      }

      totalBytes += value.byteLength;
      out += decoder.decode(value, { stream: true });
    }
    out += decoder.decode();
    return { text: out, truncated };
  } catch {
    await reader.cancel().catch(() => {});
    return { text: out, truncated: true };
  }
}

/**
 * Reads up to maxBytes of text from a Response body stream, cancelling when exceeded.
 * @param {Response} response
 * @param {number} [maxBytes]
 * @returns {Promise<string>}
 */
export async function readLimitedText(response, maxBytes = DEFAULT_MAX_BYTES) {
  const { text } = await readLimitedBody(response, maxBytes);
  return text;
}

function buildCorsHeaders(allowedOrigin, extra = {}) {
  const headers = new Headers({
    ...SECURITY_HEADERS,
    ...extra,
  });
  if (allowedOrigin) {
    headers.set('Access-Control-Allow-Origin', allowedOrigin);
    headers.set('Vary', 'Origin');
  }
  return headers;
}

function jsonResponse(payload, status, allowedOrigin, extraHeaders = {}) {
  const headers = buildCorsHeaders(allowedOrigin, {
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  return new Response(JSON.stringify(payload), { status, headers });
}

/**
 * Handles incoming proxy requests with strict CORS, SSRF, redirect, and XSS protections.
 * @param {Request} request
 * @param {Record<string, any>} [env]
 * @param {any} [ctx]
 * @param {{ fetchFn?: typeof fetch, timeoutMs?: number, maxBytes?: number }} [opts]
 * @returns {Promise<Response>}
 */
export async function handleProxyRequest(request, env = {}, ctx = {}, opts = {}) {
  const method = (request?.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'OPTIONS') {
    return jsonResponse(
      { error: 'Method not allowed' },
      405,
      null,
      { Allow: 'GET, OPTIONS' },
    );
  }

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return jsonResponse({ error: 'Invalid request URL' }, 400, null);
  }

  const pathname = url.pathname.replace(/\/$/, '');
  const isHealthCheck =
    method === 'GET' && (pathname === '/health' || (pathname === '' && url.searchParams.has('health')));

  const originCheck = resolveAllowedOrigin(request, env);
  const hasOriginHeader = Boolean(request?.headers?.get?.('Origin'));
  if (!originCheck.allowed && !(isHealthCheck && !hasOriginHeader)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, null);
  }

  if (method === 'OPTIONS') {
    const headers = buildCorsHeaders(originCheck.origin, {
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    });
    return new Response(null, { status: 204, headers });
  }

  // Health check
  if (isHealthCheck) {
    return jsonResponse(
      { status: 'ok', service: 'geo-score-proxy', version: '1.1.0' },
      200,
      originCheck.origin,
    );
  }

  // Extract and validate target URL
  const targetUrl = url.searchParams.get('url');
  if (!targetUrl) {
    return jsonResponse({ error: 'Missing ?url= parameter' }, 400, originCheck.origin);
  }

  const normalizedStart = validateProxyTargetUrl(targetUrl);
  if (!normalizedStart) {
    return jsonResponse({ error: 'Invalid or blocked target URL' }, 400, originCheck.origin);
  }

  const fetchFn = opts.fetchFn || fetch;
  const timeoutMs = typeof opts.timeoutMs === 'number' && opts.timeoutMs > 0
    ? opts.timeoutMs
    : DEFAULT_TIMEOUT_MS;
  const maxBytes = typeof opts.maxBytes === 'number' && opts.maxBytes > 0
    ? opts.maxBytes
    : DEFAULT_MAX_BYTES;
  const signal = AbortSignal.timeout(timeoutMs);

  let currentUrl = normalizedStart;

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const response = await fetchFn(currentUrl, {
        method: 'GET',
        headers: {
          'User-Agent': 'GeoScore/1.0 (GEO Audit Tool; +https://github.com/qq136692547-cmyk/geo-score)',
          Accept: 'text/html,application/xhtml+xml,text/plain,*/*',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        redirect: 'manual',
        signal,
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers?.get?.('location');
        await response.body?.cancel?.().catch(() => {});

        if (!location) {
          return jsonResponse({ error: 'Invalid redirect target' }, 502, originCheck.origin);
        }
        if (hop >= MAX_REDIRECTS) {
          return jsonResponse({ error: 'Too many redirects' }, 502, originCheck.origin);
        }

        let nextResolved;
        try {
          nextResolved = new URL(location, currentUrl).href;
        } catch {
          return jsonResponse({ error: 'Blocked redirect target' }, 400, originCheck.origin);
        }

        const validRedirect = validateProxyTargetUrl(nextResolved);
        if (!validRedirect) {
          return jsonResponse({ error: 'Blocked redirect target' }, 400, originCheck.origin);
        }

        currentUrl = validRedirect;
        continue;
      }

      if (NULL_BODY_STATUSES.has(response.status)) {
        await response.body?.cancel?.().catch(() => {});
        const headers = buildCorsHeaders(originCheck.origin, {
          'Access-Control-Allow-Methods': 'GET, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
          'X-GeoScore-Proxy': 'true',
        });
        return new Response(null, { status: response.status, headers });
      }

      const { text: body, truncated } = await readLimitedBody(response, maxBytes);
      const extraHeaders = {
        'Content-Type': 'text/plain; charset=utf-8',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'X-GeoScore-Proxy': 'true',
      };
      if (truncated) {
        extraHeaders['X-GeoScore-Truncated'] = '1';
      }
      const headers = buildCorsHeaders(originCheck.origin, extraHeaders);

      return new Response(body, {
        status: response.status,
        headers,
      });
    }

    return jsonResponse({ error: 'Too many redirects' }, 502, originCheck.origin);
  } catch {
    return jsonResponse({ error: 'Upstream fetch failed' }, 502, originCheck.origin);
  }
}

export default {
  async fetch(request, env, ctx) {
    return handleProxyRequest(request, env, ctx);
  },
};
