import { describe, it, expect, vi } from 'vitest';
import {
  handleProxyRequest,
  validateProxyTargetUrl,
  isBlockedHost,
} from '../../worker/index.js';

function makeRequest(path, { method = 'GET', origin } = {}) {
  const headers = {};
  if (origin !== undefined) headers.Origin = origin;
  return new Request(`https://proxy.test${path}`, { method, headers });
}

describe('worker/index.js hardened CORS proxy', () => {
  it('responds 200 ok on /health and /?health', async () => {
    const res1 = await handleProxyRequest(makeRequest('/health'));
    expect(res1.status).toBe(200);
    const body1 = await res1.json();
    expect(body1.status).toBe('ok');
    expect(body1.service).toBe('geo-score-proxy');

    const res2 = await handleProxyRequest(makeRequest('/?health=1'));
    expect(res2.status).toBe(200);
    expect((await res2.json()).status).toBe('ok');
  });

  it('returns 400 when ?url= is missing or malformed', async () => {
    const fetchFn = vi.fn();
    const resMissing = await handleProxyRequest(makeRequest('/'), {}, {}, { fetchFn });
    expect(resMissing.status).toBe(400);

    const resBad = await handleProxyRequest(
      makeRequest('/?url=' + encodeURIComponent('not-a-valid-url')),
      {},
      {},
      { fetchFn },
    );
    expect(resBad.status).toBe(400);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('enforces HTTP method allowlist and CORS origin allowlist', async () => {
    const fetchFn = vi.fn();

    const postRes = await handleProxyRequest(
      makeRequest('/?url=https://example.com/', { method: 'POST', origin: 'https://geoscore.help' }),
      {},
      {},
      { fetchFn },
    );
    expect(postRes.status).toBe(405);
    expect(postRes.headers.get('Allow')).toBe('GET, OPTIONS');

    const okPreflight = await handleProxyRequest(
      makeRequest('/?url=https://example.com/', { method: 'OPTIONS', origin: 'https://geoscore.help' }),
      {},
      {},
      { fetchFn },
    );
    expect(okPreflight.status).toBe(204);
    expect(okPreflight.headers.get('Access-Control-Allow-Origin')).toBe('https://geoscore.help');
    expect(okPreflight.headers.get('Vary')).toBe('Origin');

    const evilPreflight = await handleProxyRequest(
      makeRequest('/?url=https://example.com/', { method: 'OPTIONS', origin: 'https://evil.example' }),
      {},
      {},
      { fetchFn },
    );
    expect(evilPreflight.status).toBe(403);

    const evilGet = await handleProxyRequest(
      makeRequest('/?url=https://example.com/', { method: 'GET', origin: 'https://evil.example' }),
      {},
      {},
      { fetchFn },
    );
    expect(evilGet.status).toBe(403);
    expect(fetchFn).not.toHaveBeenCalled();

    const envAllowed = await handleProxyRequest(
      makeRequest('/health', { origin: 'https://staging.geoscore.example' }),
      { ALLOWED_ORIGINS: 'https://staging.geoscore.example' },
      {},
      { fetchFn },
    );
    expect(envAllowed.status).toBe(200);
    expect(envAllowed.headers.get('Access-Control-Allow-Origin')).toBe('https://staging.geoscore.example');

    const requireOriginHealth = await handleProxyRequest(
      makeRequest('/health'),
      { REQUIRE_ALLOWED_ORIGIN: 'true' },
      {},
      { fetchFn },
    );
    expect(requireOriginHealth.status).toBe(200);

    const requireOriginEvilHealth = await handleProxyRequest(
      makeRequest('/health', { origin: 'https://evil.example' }),
      { REQUIRE_ALLOWED_ORIGIN: 'true' },
      {},
      { fetchFn },
    );
    expect(requireOriginEvilHealth.status).toBe(403);

    const requireOriginRes = await handleProxyRequest(
      makeRequest('/?url=https://example.com/'),
      { REQUIRE_ALLOWED_ORIGIN: 'true' },
      {},
      { fetchFn },
    );
    expect(requireOriginRes.status).toBe(403);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('blocks SSRF targets across schemes, private/loopback/metadata IPs, ports, credentials, and internal hosts', async () => {
    const blockedUrls = [
      'file:///etc/passwd',
      'ftp://example.com/a',
      'javascript:alert(1)',
      'http://localhost/',
      'http://127.0.0.1/',
      'http://0.0.0.0/',
      'http://169.254.169.254/latest/meta-data/',
      'http://10.0.0.1/',
      'http://172.16.0.1/',
      'http://192.168.1.1/',
      'http://[::1]/',
      'http://[::ffff:127.0.0.1]/',
      'http://2130706433/',
      'http://internal.local/',
      'http://metadata.google.internal/',
      'https://user:pass@example.com/',
      'https://example.com:8443/',
      'https://geoscore.help/',
      'https://proxy.geoscore.help/',
      'https://foo.workers.dev/',
      'https://foo.pages.dev/',
      'http://127.0.0.1.nip.io/',
      'http://localtest.me/',
      'http://10.0.0.1.sslip.io/',
    ];

    const fetchFn = vi.fn();
    for (const target of blockedUrls) {
      expect(validateProxyTargetUrl(target)).toBeNull();
      const res = await handleProxyRequest(
        makeRequest('/?url=' + encodeURIComponent(target)),
        {},
        {},
        { fetchFn },
      );
      expect(res.status).toBe(400);
    }
    expect(fetchFn).not.toHaveBeenCalled();
    expect(isBlockedHost('localhost')).toBe(true);
    expect(isBlockedHost('example.com')).toBe(false);
  });

  it('blocks SSRF via redirects, caps redirect hops at 3, and allows safe 1-hop public redirect', async () => {
    const ssrfRedirectFetch = vi.fn().mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { Location: 'http://169.254.169.254/latest/meta-data/' },
      }),
    );

    const resBlocked1 = await handleProxyRequest(
      makeRequest('/?url=' + encodeURIComponent('https://example.com/')),
      {},
      {},
      { fetchFn: ssrfRedirectFetch },
    );
    expect(resBlocked1.status).toBe(400);
    expect(ssrfRedirectFetch).toHaveBeenCalledTimes(1);

    const loopbackRedirectFetch = vi.fn().mockResolvedValueOnce(
      new Response(null, {
        status: 301,
        headers: { Location: 'http://127.0.0.1/admin' },
      }),
    );
    const resBlocked2 = await handleProxyRequest(
      makeRequest('/?url=' + encodeURIComponent('https://example.com/')),
      {},
      {},
      { fetchFn: loopbackRedirectFetch },
    );
    expect(resBlocked2.status).toBe(400);
    expect(loopbackRedirectFetch).toHaveBeenCalledTimes(1);

    const loopFetch = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(null, {
          status: 302,
          headers: { Location: 'https://example.com/next' },
        }),
      ),
    );
    const tooManyRes = await handleProxyRequest(
      makeRequest('/?url=' + encodeURIComponent('https://example.com/start')),
      {},
      {},
      { fetchFn: loopFetch },
    );
    expect(tooManyRes.status).toBe(502);
    expect(loopFetch).toHaveBeenCalledTimes(4);

    const safeRedirectFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { Location: 'https://www.example.com/robots.txt' },
        }),
      )
      .mockResolvedValueOnce(
        new Response('User-agent: *\nAllow: /', {
          status: 200,
          headers: { 'Content-Type': 'text/plain' },
        }),
      );

    const okRes = await handleProxyRequest(
      makeRequest('/?url=' + encodeURIComponent('https://example.com/'), {
        origin: 'https://geoscore.help',
      }),
      {},
      {},
      { fetchFn: safeRedirectFetch },
    );
    expect(okRes.status).toBe(200);
    expect(await okRes.text()).toBe('User-agent: *\nAllow: /');
    expect(safeRedirectFetch).toHaveBeenCalledTimes(2);
    expect(safeRedirectFetch.mock.calls[0][1].redirect).toBe('manual');
  });

  it('neutralizes upstream HTML/XSS headers and avoids wildcard ACAO', async () => {
    const fetchFn = vi.fn().mockResolvedValueOnce(
      new Response('<script>alert(1)</script>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }),
    );

    const res = await handleProxyRequest(
      makeRequest('/?url=' + encodeURIComponent('https://example.com/'), {
        origin: 'https://www.geoscore.help',
      }),
      {},
      {},
      { fetchFn },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Content-Security-Policy')).toBe("default-src 'none'; sandbox");
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('Vary')).toBe('Origin');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://www.geoscore.help');
    expect(res.headers.get('Access-Control-Allow-Origin')).not.toBe('*');
    expect(await res.text()).toBe('<script>alert(1)</script>');

    const noOriginRes = await handleProxyRequest(
      makeRequest('/?url=' + encodeURIComponent('https://example.com/')),
      {},
      {},
      {
        fetchFn: vi.fn().mockResolvedValueOnce(
          new Response('ok', { status: 200, headers: { 'Content-Type': 'text/html' } }),
        ),
      },
    );
    expect(noOriginRes.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(noOriginRes.headers.get('Vary')).toBe('Origin');
    expect(noOriginRes.headers.get('Cache-Control')).toBe('no-store');
  });

  it('truncates oversized upstream response bodies at maxBytes and flags X-GeoScore-Truncated', async () => {
    const encoder = new TextEncoder();
    const chunks = [encoder.encode('AAAAAA'), encoder.encode('BBBBBB')];
    const stream = new ReadableStream({
      start(controller) {
        chunks.forEach((c) => controller.enqueue(c));
        controller.close();
      },
    });
    const fetchFn = vi.fn().mockResolvedValueOnce(new Response(stream, { status: 200 }));

    const res = await handleProxyRequest(
      makeRequest('/?url=' + encodeURIComponent('https://example.com/large')),
      {},
      {},
      { fetchFn, maxBytes: 8 },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('X-GeoScore-Truncated')).toBe('1');
    expect(await res.text()).toBe('AAAAAABB');
  });

  it('handles 204 null-body status, relative Location redirects, and 303 without Location', async () => {
    const res204 = await handleProxyRequest(
      makeRequest('/?url=' + encodeURIComponent('https://example.com/empty')),
      {},
      {},
      { fetchFn: vi.fn().mockResolvedValueOnce(new Response(null, { status: 204 })) },
    );
    expect(res204.status).toBe(204);
    expect(await res204.text()).toBe('');

    const relRedirectFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(null, { status: 302, headers: { Location: '/robots.txt' } }),
      )
      .mockResolvedValueOnce(
        new Response('User-agent: *', { status: 200 }),
      );
    const relRes = await handleProxyRequest(
      makeRequest('/?url=' + encodeURIComponent('https://example.com/start')),
      {},
      {},
      { fetchFn: relRedirectFetch },
    );
    expect(relRes.status).toBe(200);
    expect(await relRes.text()).toBe('User-agent: *');
    expect(relRedirectFetch.mock.calls[1][0]).toBe('https://example.com/robots.txt');

    const missingLocRes = await handleProxyRequest(
      makeRequest('/?url=' + encodeURIComponent('https://example.com/broken-303')),
      {},
      {},
      { fetchFn: vi.fn().mockResolvedValueOnce(new Response(null, { status: 303 })) },
    );
    expect(missingLocRes.status).toBe(502);
  });

  it('returns generic 502 error without leaking upstream error details', async () => {
    const fetchFn = vi.fn().mockRejectedValueOnce(new Error('ECONNREFUSED 10.0.0.42:8080 secret-internal-host'));

    const res = await handleProxyRequest(
      makeRequest('/?url=' + encodeURIComponent('https://example.com/')),
      {},
      {},
      { fetchFn },
    );
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body).toEqual({ error: 'Upstream fetch failed' });
    expect(JSON.stringify(body)).not.toContain('10.0.0.42');
    expect(JSON.stringify(body)).not.toContain('secret-internal-host');
  });
});
