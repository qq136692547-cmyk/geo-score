import { describe, it, expect, afterEach, vi } from 'vitest';
import { handleProRoutes, base64Url, hmacSha256 } from '../../worker/pro.js';
import { createMockDb } from './mock-db.js';

const JWT_SECRET = 'test-secret';
const FUTURE = Math.floor(Date.now() / 1000) + 7 * 86400;

async function makeToken(uid) {
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64Url(JSON.stringify({ uid, exp: FUTURE }));
  const signature = await hmacSha256(header + '.' + payload, JWT_SECRET);
  return header + '.' + payload + '.' + signature;
}

function makeEnv(userPlan = 'pro') {
  const db = createMockDb({
    users: [{ id: 'u_1', email: 'pro@example.com', name: 'Pro User', plan: userPlan }],
    subscriptions: userPlan !== 'free'
      ? [{ email: 'pro@example.com', plan: userPlan, status: 'active', current_period_end: FUTURE }]
      : [],
  });
  return { env: { DB: db, JWT_SECRET }, db, user: { id: 'u_1' } };
}

async function call(method, path, e, body) {
  const headers = { Authorization: 'Bearer ' + (await makeToken(e.user.id)) };
  const init = { method, headers };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers['Content-Type'] = 'application/json';
  }
  const url = new URL('https://worker.test' + path);
  return handleProRoutes(new Request(url, init), e.env, {}, url, url.pathname);
}

describe('Pro API auth', () => {
  it('rejects a request without token (401)', async () => {
    const { env } = makeEnv('pro');
    const url = new URL('https://worker.test/api/sites');
    const resp = await handleProRoutes(new Request(url), env, {}, url, '/api/sites');
    expect(resp.status).toBe(401);
  });

  it('rejects a free-tier user (403)', async () => {
    const e = makeEnv('free');
    const resp = await call('GET', '/api/sites', e);
    expect(resp.status).toBe(403);
    const data = await resp.json();
    expect(data.error).toContain('Pro');
  });

  it('allows Studio and Agency users (200)', async () => {
    const eStudio = makeEnv('studio');
    const respStudio = await call('GET', '/api/sites', eStudio);
    expect(respStudio.status).toBe(200);

    const eAgency = makeEnv('agency');
    const respAgency = await call('GET', '/api/sites', eAgency);
    expect(respAgency.status).toBe(200);
  });
});

describe('sites CRUD', () => {
  it('adds a site with a normalized host (201)', async () => {
    const e = makeEnv('pro');
    const resp = await call('POST', '/api/sites', e, { url: 'https://www.Example.com/path/' });
    expect(resp.status).toBe(201);
    const data = await resp.json();
    expect(data.site.host).toBe('example.com');
    expect(data.site.url).toBe('https://www.example.com/path');
  });

  it('rejects a duplicate domain even with www (409)', async () => {
    const e = makeEnv('pro');
    await call('POST', '/api/sites', e, { url: 'https://example.com' });
    const resp = await call('POST', '/api/sites', e, { url: 'https://www.example.com' });
    expect(resp.status).toBe(409);
    expect((await resp.json()).error).toContain('already monitored');
  });

  it('enforces the 5-domain quota (409)', async () => {
    const e = makeEnv('pro');
    for (let i = 1; i <= 5; i++) {
      await call('POST', '/api/sites', e, { url: 'https://site' + i + '.example.com' });
    }
    const resp = await call('POST', '/api/sites', e, { url: 'https://site6.example.com' });
    expect(resp.status).toBe(409);
    expect((await resp.json()).error).toContain('5');
  });

  it('allows Studio to monitor up to 15 domains (409 on 16th)', async () => {
    const e = makeEnv('studio');
    for (let i = 1; i <= 15; i++) {
      const res = await call('POST', '/api/sites', e, { url: 'https://site' + i + '.studio.com' });
      expect(res.status).toBe(201);
    }
    const resp = await call('POST', '/api/sites', e, { url: 'https://site16.studio.com' });
    expect(resp.status).toBe(409);
    expect((await resp.json()).error).toContain('15');
  });

  it('lists monitored sites for the owner', async () => {
    const e = makeEnv('pro');
    await call('POST', '/api/sites', e, { url: 'https://alpha.example.com' });
    const resp = await call('GET', '/api/sites', e);
    expect(resp.status).toBe(200);
    const data = await resp.json();
    expect(data.sites).toHaveLength(1);
    expect(data.sites[0].host).toBe('alpha.example.com');
    expect(data.max_sites).toBe(5);
  });

  it('reports max_sites=15 for Studio and max_sites=50 for Agency', async () => {
    const studioData = await (await call('GET', '/api/sites', makeEnv('studio'))).json();
    expect(studioData.max_sites).toBe(15);
    const agencyData = await (await call('GET', '/api/sites', makeEnv('agency'))).json();
    expect(agencyData.max_sites).toBe(50);
  });

  it('deletes a site and cascades its cloud audits', async () => {
    const e = makeEnv('pro');
    const created = await (await call('POST', '/api/sites', e, { url: 'https://gamma.example.com' })).json();
    e.db._tables.audits.push({ id: 'a_1', site_id: created.site.id, user_id: e.user.id, created_at: 1 });
    const resp = await call('DELETE', '/api/sites?id=' + created.site.id, e);
    expect(resp.status).toBe(200);
    expect(e.db._tables.sites).toHaveLength(0);
    expect(e.db._tables.audits).toHaveLength(0);
  });

  it('returns 404 when deleting an unknown site', async () => {
    const e = makeEnv('pro');
    const resp = await call('DELETE', '/api/sites?id=s_missing', e);
    expect(resp.status).toBe(404);
  });

  it('rejects an invalid URL (400)', async () => {
    const e = makeEnv('pro');
    const resp = await call('POST', '/api/sites', e, { url: 'not a url' });
    expect(resp.status).toBe(400);
  });
});

describe('cloud audit history and PDF', () => {
  function auditResult(score, overrides = {}) {
    return {
      score, level: 'Good', summary: 'ok',
      dimensions: {}, negativeSignals: [], promptInjection: [],
      recommendations: [{ issue: 'Add llms.txt', fix: 'Create /llms.txt' }],
      raw: {}, ...overrides,
    };
  }

  it('saves a manual audit result (201)', async () => {
    const e = makeEnv('pro');
    const resp = await call('POST', '/api/audits', e, { url: 'https://example.com', result: auditResult(82) });
    expect(resp.status).toBe(201);
    const data = await resp.json();
    expect(data.audit.score).toBe(82);
    expect(data.audit.host).toBe('example.com');
  });

  it('rejects an out-of-range score (400)', async () => {
    const e = makeEnv('pro');
    const resp = await call('POST', '/api/audits', e, { url: 'https://example.com', result: auditResult(101) });
    expect(resp.status).toBe(400);
  });

  it('lists saved audits', async () => {
    const e = makeEnv('pro');
    await call('POST', '/api/audits', e, { url: 'https://one.example.com', result: auditResult(70) });
    await call('POST', '/api/audits', e, { url: 'https://two.example.com', result: auditResult(80) });
    const resp = await call('GET', '/api/audits', e);
    expect(resp.status).toBe(200);
    const data = await resp.json();
    expect(data.audits).toHaveLength(2);
  });
  it('links a manual save to a matching monitored site', async () => {
    const e = makeEnv('pro');
    const site = await (await call('POST', '/api/sites', e, { url: 'https://example.com' })).json();
    await call('POST', '/api/audits', e, { url: 'https://www.example.com/page', result: auditResult(77) });
    const resp = await call('GET', '/api/audits?site_id=' + site.site.id, e);
    expect(resp.status).toBe(200);
    const data = await resp.json();
    expect(data.audits).toHaveLength(1);
    expect(data.audits[0].host).toBe('example.com');
  });

  it('exports a PDF for a saved audit', async () => {
    const e = makeEnv('pro');
    const saved = await (await call('POST', '/api/audits', e, {
      url: 'https://pdf.example.com',
      result: auditResult(90, { level: 'Excellent', summary: 'Great' }),
    })).json();
    const resp = await call('GET', '/api/audits/' + saved.audit.id + '/pdf', e);
    expect(resp.status).toBe(200);
    expect(resp.headers.get('Content-Type')).toBe('application/pdf');
    const bytes = await resp.arrayBuffer();
    const head = new TextDecoder().decode(bytes.slice(0, 8));
    expect(head.startsWith('%PDF')).toBe(true);
  });

describe('checkout session', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('builds a Gumroad checkout URL bound to the signed-in user email and id', async () => {
    const e = makeEnv('free');
    const resp = await call('POST', '/api/checkout', e, {});
    expect(resp.status).toBe(200);
    const data = await resp.json();
    expect(data.provider).toBe('gumroad');
    const u = new URL(data.checkout_url);
    expect(u.origin + u.pathname).toBe('https://dengli.gumroad.com/l/geoscore-pro-monthly');
    expect(u.searchParams.get('wanted')).toBe('true');
    expect(u.searchParams.get('email')).toBe('pro@example.com');
    expect(u.searchParams.get('geoscore_uid')).toBe('u_1');
    expect(u.searchParams.get('geoscore_email')).toBe('pro@example.com');
  });

  it('rejects checkout without a token (401)', async () => {
    const { env } = makeEnv('free');
    const url = new URL('https://worker.test/api/checkout');
    const resp = await handleProRoutes(new Request(url, { method: 'POST' }), env, {}, url, '/api/checkout');
    expect(resp.status).toBe(401);
  });

  it('returns Pro annual Gumroad URL when billing_period=annual', async () => {
    const e = makeEnv('free');
    const resp = await call('POST', '/api/checkout', e, { billing_period: 'annual' });
    expect(resp.status).toBe(200);
    const u = new URL((await resp.json()).checkout_url);
    expect(u.origin + u.pathname).toBe('https://dengli.gumroad.com/l/geoscore-pro-annual');
    expect(u.searchParams.get('wanted')).toBe('true');
    expect(u.searchParams.get('email')).toBe('pro@example.com');
  });

  it('rejects an unknown billing period instead of defaulting (400)', async () => {
    const e = makeEnv('free');
    const resp = await call('POST', '/api/checkout', e, { billing_period: 'lifetime' });
    expect(resp.status).toBe(400);
    expect((await resp.json()).code).toBe('invalid_billing_period');
  });

  it('ignores a client-supplied product_id', async () => {
    const e = makeEnv('free');
    const resp = await call('POST', '/api/checkout', e, { product_id: 'prod_attacker' });
    expect(resp.status).toBe(200);
    const u = new URL((await resp.json()).checkout_url);
    expect(u.pathname).toBe('/l/geoscore-pro-monthly');
  });

  it('honours GUMROAD_URL_* overrides from the environment', async () => {
    const e = makeEnv('free');
    e.env.GUMROAD_URL_PRO_MONTHLY = 'https://dengli.gumroad.com/l/custom-pro';
    e.env.GUMROAD_URL_PRO_ANNUAL = 'https://dengli.gumroad.com/l/custom-annual';
    e.env.GUMROAD_URL_STUDIO = 'https://dengli.gumroad.com/l/custom-studio';
    e.env.GUMROAD_URL_AGENCY = 'https://dengli.gumroad.com/l/custom-agency';

    expect(new URL((await (await call('POST', '/api/checkout', e, {})).json()).checkout_url).pathname).toBe('/l/custom-pro');
    expect(new URL((await (await call('POST', '/api/checkout', e, { billing_period: 'annual' })).json()).checkout_url).pathname).toBe('/l/custom-annual');
    expect(new URL((await (await call('POST', '/api/checkout', e, { plan: 'studio' })).json()).checkout_url).pathname).toBe('/l/custom-studio');
    expect(new URL((await (await call('POST', '/api/checkout', e, { plan: 'agency' })).json()).checkout_url).pathname).toBe('/l/custom-agency');
  });

  it('returns Studio Gumroad URL when plan=studio', async () => {
    const e = makeEnv('free');
    const resp = await call('POST', '/api/checkout', e, { plan: 'studio' });
    expect(resp.status).toBe(200);
    const u = new URL((await resp.json()).checkout_url);
    expect(u.origin + u.pathname).toBe('https://dengli.gumroad.com/l/geoscore-studio');
    expect(u.searchParams.get('geoscore_uid')).toBe('u_1');
  });

  it('returns Agency Gumroad URL when plan=agency', async () => {
    const e = makeEnv('free');
    const resp = await call('POST', '/api/checkout', e, { plan: 'agency' });
    expect(resp.status).toBe(200);
    const u = new URL((await resp.json()).checkout_url);
    expect(u.origin + u.pathname).toBe('https://dengli.gumroad.com/l/geoscore-agency');
    expect(u.searchParams.get('geoscore_uid')).toBe('u_1');
  });

  it('rejects annual billing for studio and agency (503 annual_unavailable)', async () => {
    const e = makeEnv('free');
    const respStudio = await call('POST', '/api/checkout', e, { plan: 'studio', billing_period: 'annual' });
    expect(respStudio.status).toBe(503);
    expect((await respStudio.json()).code).toBe('annual_unavailable');

    const respAgency = await call('POST', '/api/checkout', e, { plan: 'agency', billing_period: 'annual' });
    expect(respAgency.status).toBe(503);
    expect((await respAgency.json()).code).toBe('annual_unavailable');
  });

  it('rejects an invalid plan (400)', async () => {
    const e = makeEnv('free');
    const resp = await call('POST', '/api/checkout', e, { plan: 'enterprise_ultra' });
    expect(resp.status).toBe(400);
    expect((await resp.json()).code).toBe('invalid_plan');
  });
});});

describe('leads capture', () => {
  function leadEnv() {
    const db = createMockDb({ leads: [], users: [{ id: 'u_1', email: 'pro@example.com', name: 'Pro', plan: 'free' }] });
    return { env: { DB: db, JWT_SECRET }, db, user: { id: 'u_1' } };
  }

  it('accepts a valid lead and inserts a row (200)', async () => {
    const e = leadEnv();
    const resp = await call('POST', '/api/leads', e, {
      email: 'qa@example.com', host: 'example.com', score: 67,
      score_bucket: 'mid', source_type: 'direct', cta_id: 'result_lead', consent: true,
    });
    expect(resp.status).toBe(200);
    expect(e.db._tables.leads).toHaveLength(1);
    expect(e.db._tables.leads[0].email).toBe('qa@example.com');
    expect(e.db._tables.leads[0].user_id).toBe('u_1');
  });

  it('accepts an anonymous lead without a token (200, user_id null)', async () => {
    const e = leadEnv();
    const url = new URL('https://worker.test/api/leads');
    const init = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'anon@example.com', cta_id: 'result_lead', consent: true }),
    };
    const resp = await handleProRoutes(new Request(url, init), e.env, {}, url, '/api/leads');
    expect(resp.status).toBe(200);
    expect(e.db._tables.leads[0].user_id).toBe(null);
  });

  it('rejects missing consent (400)', async () => {
    const e = leadEnv();
    const resp = await call('POST', '/api/leads', e, { email: 'qa@example.com', cta_id: 'result_lead', consent: false });
    expect(resp.status).toBe(400);
  });

  it('rejects an invalid email (400)', async () => {
    const e = leadEnv();
    const resp = await call('POST', '/api/leads', e, { email: 'nope', cta_id: 'result_lead', consent: true });
    expect(resp.status).toBe(400);
  });

  it('rejects an unknown cta_id (400)', async () => {
    const e = leadEnv();
    const resp = await call('POST', '/api/leads', e, { email: 'qa@example.com', cta_id: 'bogus', consent: true });
    expect(resp.status).toBe(400);
  });

  it('rejects an out-of-range score (400)', async () => {
    const e = leadEnv();
    const resp = await call('POST', '/api/leads', e, { email: 'qa@example.com', cta_id: 'result_lead', consent: true, score: 101 });
    expect(resp.status).toBe(400);
  });
});


