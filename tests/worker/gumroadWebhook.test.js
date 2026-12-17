import { describe, it, expect, afterEach, vi } from 'vitest';
import handler from '../../worker/payments.js';
import { hmacSha256, resolvePlan } from '../../worker/pro.js';
import { createMockDb } from './mock-db.js';

const SECRET = 'gumroad-webhook-secret';
const SELLER_ID = 'mNM4hF5PwxPsXG7nXtb4wA==';

function formReq(params, { token = SECRET, headers = {} } = {}) {
  const qs = token !== null ? `?token=${encodeURIComponent(token)}` : '';
  const body = new URLSearchParams(params).toString();
  return new Request(`https://worker.test/webhook/gumroad${qs}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers },
    body,
  });
}

describe('Gumroad webhook (/webhook/gumroad)', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('rejects missing secret configuration (503)', async () => {
    const db = createMockDb();
    const resp = await handler.fetch(formReq({ seller_id: SELLER_ID }), { DB: db });
    expect(resp.status).toBe(503);
  });

  it('rejects missing or invalid secret token (401)', async () => {
    const db = createMockDb();
    const respMissing = await handler.fetch(formReq({ seller_id: SELLER_ID }, { token: null }), {
      DB: db, GUMROAD_WEBHOOK_SECRET: SECRET,
    });
    expect(respMissing.status).toBe(401);

    const respBad = await handler.fetch(formReq({ seller_id: SELLER_ID }, { token: 'wrong' }), {
      DB: db, GUMROAD_WEBHOOK_SECRET: SECRET,
    });
    expect(respBad.status).toBe(401);
  });

  it('accepts x-gumroad-signature HMAC when token query param is absent', async () => {
    const db = createMockDb({ users: [{ id: 'u_sig', email: 'sig@example.com', plan: 'free' }] });
    const rawBody = new URLSearchParams({
      seller_id: SELLER_ID,
      resource_name: 'sale',
      sale_id: 'sale_sig_1',
      subscription_id: 'sub_sig_1',
      product_id: 'cOjb-JSWJHmxduzUh0iceg==',
      product_permalink: 'geoscore-pro-monthly',
      email: 'sig@example.com',
      price: '900',
    }).toString();
    const sig = await hmacSha256(rawBody, SECRET);
    const resp = await handler.fetch(
      new Request('https://worker.test/webhook/gumroad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'x-gumroad-signature': sig },
        body: rawBody,
      }),
      { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET }
    );
    expect(resp.status).toBe(200);
    expect(db._tables.subscriptions[0].plan).toBe('pro');
    expect(db._tables.users[0].plan).toBe('pro');
  });

  it('rejects wrong seller_id (403)', async () => {
    const db = createMockDb();
    const resp = await handler.fetch(
      formReq({ seller_id: 'attacker_seller', resource_name: 'sale', sale_id: 's1' }),
      { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET }
    );
    expect(resp.status).toBe(403);
    expect(db._tables.subscriptions).toHaveLength(0);
  });

  it('ignores test=true pings in production unless ALLOW_TEST_WEBHOOK=true', async () => {
    const db = createMockDb({ users: [{ id: 'u_1', email: 'test@example.com', plan: 'free' }] });
    const resp = await handler.fetch(
      formReq({
        seller_id: SELLER_ID,
        test: 'true',
        resource_name: 'sale',
        sale_id: 'sale_test',
        subscription_id: 'sub_test',
        product_permalink: 'geoscore-pro-monthly',
        email: 'test@example.com',
        price: '900',
      }),
      { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET }
    );
    expect(resp.status).toBe(200);
    expect(db._tables.subscriptions).toHaveLength(0);
  });

  it('ignores unrelated dengli.gumroad.com products and one-time Fix Pack sales', async () => {
    const db = createMockDb();
    for (const permalink of ['skudvt', 'quicknote-pro', 'geoscore-fixpack', 'geoscore-fixpack-extended']) {
      const resp = await handler.fetch(
        formReq({
          seller_id: SELLER_ID,
          resource_name: 'sale',
          sale_id: 'sale_' + permalink,
          product_permalink: permalink,
          email: 'buyer@example.com',
          price: '4900',
        }),
        { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET }
      );
      expect(resp.status).toBe(200);
    }
    expect(db._tables.subscriptions).toHaveLength(0);
  });

  it('activates Pro, Studio, Agency, and Annual plans and normalizes email case', async () => {
    const db = createMockDb({
      users: [{ id: 'u_1', email: 'buyer@example.com', plan: 'free' }],
    });
    const r1 = await handler.fetch(
      formReq({
        seller_id: SELLER_ID,
        resource_name: 'sale',
        sale_id: 'sale_pro',
        subscription_id: 'sub_pro',
        product_id: 'cOjb-JSWJHmxduzUh0iceg==',
        email: 'BUYER@Example.COM',
        price: '900',
      }),
      { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET }
    );
    expect(r1.status).toBe(200);
    expect(db._tables.subscriptions[0].email).toBe('buyer@example.com');
    expect(db._tables.subscriptions[0].plan).toBe('pro');
    expect(db._tables.subscriptions[0].status).toBe('active');
    expect(db._tables.users[0].plan).toBe('pro');

    const rStudio = await handler.fetch(
      formReq({
        seller_id: SELLER_ID,
        resource_name: 'sale',
        sale_id: 'sale_studio',
        subscription_id: 'sub_studio',
        product_permalink: 'geoscore-studio',
        email: 'studio@example.com',
        price: '2900',
      }),
      { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET }
    );
    expect(rStudio.status).toBe(200);
    expect(db._tables.subscriptions.find(s => s.email === 'studio@example.com').plan).toBe('studio');

    const rAgency = await handler.fetch(
      formReq({
        seller_id: SELLER_ID,
        resource_name: 'sale',
        sale_id: 'sale_agency',
        subscription_id: 'sub_agency',
        product_permalink: 'geoscore-agency',
        email: 'agency@example.com',
        price: '5900',
      }),
      { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET }
    );
    expect(rAgency.status).toBe(200);
    expect(db._tables.subscriptions.find(s => s.email === 'agency@example.com').plan).toBe('agency');

    const now = Math.floor(Date.now() / 1000);
    const rAnnual = await handler.fetch(
      formReq({
        seller_id: SELLER_ID,
        resource_name: 'sale',
        sale_id: 'sale_annual',
        subscription_id: 'sub_annual',
        product_permalink: 'geoscore-pro-annual',
        email: 'annual@example.com',
        price: '7900',
        recurrence: 'yearly',
      }),
      { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET }
    );
    expect(rAnnual.status).toBe(200);
    const annualSub = db._tables.subscriptions.find(s => s.email === 'annual@example.com');
    expect(annualSub.plan).toBe('pro');
    expect(annualSub.current_period_end).toBeGreaterThan(now + 360 * 86400);
  });

  it('prefers url_params[geoscore_uid] user email even if buyer checked out with another email on Gumroad', async () => {
    const db = createMockDb({
      users: [{ id: 'u_real', email: 'account@example.com', plan: 'free' }],
    });
    const resp = await handler.fetch(
      formReq({
        seller_id: SELLER_ID,
        resource_name: 'sale',
        sale_id: 'sale_uid',
        subscription_id: 'sub_uid',
        product_permalink: 'geoscore-pro-monthly',
        email: 'applepay-alias@icloud.com',
        'url_params[geoscore_uid]': 'u_real',
        price: '900',
      }),
      { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET }
    );
    expect(resp.status).toBe(200);
    expect(db._tables.subscriptions[0].email).toBe('account@example.com');
    expect(db._tables.users[0].plan).toBe('pro');
  });

  it('supports 7-day free trials (is_free_trial=true, price=0) and rejects non-trial $0', async () => {
    const db = createMockDb({ users: [{ id: 'u_t', email: 'trial@example.com', plan: 'free' }] });
    const futureIso = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
    const respTrial = await handler.fetch(
      formReq({
        seller_id: SELLER_ID,
        resource_name: 'sale',
        sale_id: 'sale_trial',
        subscription_id: 'sub_trial',
        product_permalink: 'geoscore-pro-monthly',
        email: 'trial@example.com',
        price: '0',
        is_free_trial: 'true',
        free_trial_ends_at: futureIso,
      }),
      { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET }
    );
    expect(respTrial.status).toBe(200);
    expect(db._tables.subscriptions[0].status).toBe('trialing');
    expect(db._tables.users[0].plan).toBe('pro');
    expect(await resolvePlan({ email: 'trial@example.com' }, { DB: db })).toBe('pro');

    const respZero = await handler.fetch(
      formReq({
        seller_id: SELLER_ID,
        resource_name: 'sale',
        sale_id: 'sale_zero',
        subscription_id: 'sub_zero',
        product_permalink: 'geoscore-pro-monthly',
        email: 'zero@example.com',
        price: '0',
      }),
      { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET }
    );
    expect(respZero.status).toBe(200);
    expect(db._tables.subscriptions).toHaveLength(1);
  });

  it('preserves access during cancellation until current_period_end, then revokes on subscription_ended/refund', async () => {
    const future = Math.floor(Date.now() / 1000) + 15 * 86400;
    const db = createMockDb({
      users: [{ id: 'u_c', email: 'cancel@example.com', plan: 'pro', subscription_id: 'sub_c' }],
      subscriptions: [{ email: 'cancel@example.com', plan: 'pro', status: 'active', subscription_id: 'sub_c', current_period_end: future }],
    });

    const cancelResp = await handler.fetch(
      formReq({
        seller_id: SELLER_ID,
        resource_name: 'cancellation',
        subscription_id: 'sub_c',
        product_permalink: 'geoscore-pro-monthly',
        email: 'cancel@example.com',
        cancelled_at: new Date().toISOString(),
      }),
      { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET }
    );
    expect(cancelResp.status).toBe(200);
    expect(db._tables.subscriptions[0].status).toBe('canceling');
    expect(db._tables.users[0].plan).toBe('pro');
    expect(await resolvePlan({ email: 'cancel@example.com' }, { DB: db })).toBe('pro');

    const subApiResp = await handler.fetch(
      new Request('https://worker.test/api/subscription?email=CANCEL@example.com', {
        headers: { Authorization: 'Bearer api-tok' },
      }),
      { DB: db, GEOSCORE_API_TOKEN: 'api-tok' }
    );
    expect(subApiResp.status).toBe(200);
    expect((await subApiResp.json()).plan).toBe('pro');

    const endedResp = await handler.fetch(
      formReq({
        seller_id: SELLER_ID,
        resource_name: 'subscription_ended',
        subscription_id: 'sub_c',
        product_permalink: 'geoscore-pro-monthly',
        ended_at: new Date().toISOString(),
      }),
      { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET }
    );
    expect(endedResp.status).toBe(200);
    expect(db._tables.subscriptions[0].status).toBe('canceled');
    expect(db._tables.users[0].plan).toBe('free');
  });

  it('deduplicates duplicate sale pings by event id', async () => {
    const db = createMockDb();
    const params = {
      seller_id: SELLER_ID,
      resource_name: 'sale',
      sale_id: 'sale_dup_1',
      subscription_id: 'sub_dup_1',
      product_permalink: 'geoscore-pro-monthly',
      email: 'dup@example.com',
      price: '900',
    };
    await handler.fetch(formReq(params), { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET });
    await handler.fetch(formReq(params), { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET });
    expect(db._tables.webhook_events).toHaveLength(1);
    expect(db._tables.subscriptions).toHaveLength(1);
  });

  it('verifies sale via Gumroad API when GUMROAD_ACCESS_TOKEN is configured', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      success: true,
      sale: { id: 'sale_api_1', refunded: true, chargebacked: false },
    }), { status: 200 })));
    const db = createMockDb();
    const resp = await handler.fetch(
      formReq({
        seller_id: SELLER_ID,
        resource_name: 'sale',
        sale_id: 'sale_api_1',
        subscription_id: 'sub_api_1',
        product_permalink: 'geoscore-pro-monthly',
        email: 'refunded@example.com',
        price: '900',
      }),
      { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET, GUMROAD_ACCESS_TOKEN: 'gr-token' }
    );
    expect(resp.status).toBe(200);
    expect(db._tables.subscriptions).toHaveLength(0);
  });

  it('rejects unverified Google OAuth email on /auth/google (401)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      aud: 'google-client-id',
      email: 'unverified@example.com',
      email_verified: 'false',
    }), { status: 200 })));
    const db = createMockDb();
    const resp = await handler.fetch(
      new Request('https://worker.test/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: 'fake-id-token' }),
      }),
      { DB: db, GOOGLE_CLIENT_ID: 'google-client-id', JWT_SECRET: 'jwt-sec' }
    );
    expect(resp.status).toBe(401);
    expect(db._tables.users).toHaveLength(0);
  });

  it('passes through QuickNote Pro pings verbatim to QUICKNOTE_GUMROAD_PING_URL without touching GeoScore D1', async () => {
    let forwarded = null;
    vi.stubGlobal('fetch', vi.fn(async (url, init) => {
      forwarded = { url, method: init.method, headers: init.headers, body: init.body };
      return new Response('OK', { status: 200 });
    }));
    const db = createMockDb();
    const rawBody = new URLSearchParams({
      seller_id: SELLER_ID,
      resource_name: 'sale',
      sale_id: 'qn_sale_1',
      product_id: 'ChYX-v_6-5MxcVT1TPJn7A==',
      product_permalink: 'quicknote-pro',
      email: 'qn-buyer@example.com',
      price: '2900',
    }).toString();
    const resp = await handler.fetch(
      new Request(`https://worker.test/webhook/gumroad?token=${encodeURIComponent(SECRET)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'x-gumroad-signature': 'sig-abc' },
        body: rawBody,
      }),
      {
        DB: db,
        GUMROAD_WEBHOOK_SECRET: SECRET,
        QUICKNOTE_GUMROAD_PING_URL: 'https://quicknote.example/gumroad-ping?token=qn-secret',
      }
    );
    expect(resp.status).toBe(200);
    expect(forwarded).toEqual({
      url: 'https://quicknote.example/gumroad-ping?token=qn-secret',
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'x-gumroad-signature': 'sig-abc',
      },
      body: rawBody,
    });
    expect(db._tables.webhook_events).toHaveLength(0);
    expect(db._tables.subscriptions).toHaveLength(0);
    expect(db._tables.users).toHaveLength(0);
  });

  it('passes through QuickNote Pro pings even when test=true without D1 writes', async () => {
    let forwardedBody = null;
    vi.stubGlobal('fetch', vi.fn(async (_url, init) => {
      forwardedBody = init.body;
      return new Response('OK', { status: 200 });
    }));
    const db = createMockDb();
    const resp = await handler.fetch(
      formReq({
        seller_id: SELLER_ID,
        test: 'true',
        resource_name: 'sale',
        sale_id: 'qn_test_1',
        product_id: 'ChYX-v_6-5MxcVT1TPJn7A==',
        email: 'test@example.com',
      }),
      {
        DB: db,
        GUMROAD_WEBHOOK_SECRET: SECRET,
        QUICKNOTE_GUMROAD_PING_URL: 'https://quicknote.example/gumroad-ping',
      }
    );
    expect(resp.status).toBe(200);
    expect(forwardedBody).toContain('test=true');
    expect(db._tables.webhook_events).toHaveLength(0);
    expect(db._tables.subscriptions).toHaveLength(0);
  });

  it('returns 502 when QuickNote Pro upstream fails or throws without touching D1', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('upstream err', { status: 500 })));
    const db = createMockDb();
    const env = {
      DB: db,
      GUMROAD_WEBHOOK_SECRET: SECRET,
      QUICKNOTE_GUMROAD_PING_URL: 'https://quicknote.example/gumroad-ping',
    };
    const r500 = await handler.fetch(
      formReq({ seller_id: SELLER_ID, product_id: 'ChYX-v_6-5MxcVT1TPJn7A==', sale_id: 'qn_err_1' }),
      env
    );
    expect(r500.status).toBe(502);
    expect(db._tables.webhook_events).toHaveLength(0);

    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network down'); }));
    const rThrow = await handler.fetch(
      formReq({ seller_id: SELLER_ID, product_id: 'ChYX-v_6-5MxcVT1TPJn7A==', sale_id: 'qn_err_2' }),
      env
    );
    expect(rThrow.status).toBe(502);
    expect(db._tables.webhook_events).toHaveLength(0);
  });

  it('ignores QuickNote Pro safely when QUICKNOTE_GUMROAD_PING_URL is unset', async () => {
    const db = createMockDb();
    const resp = await handler.fetch(
      formReq({
        seller_id: SELLER_ID,
        resource_name: 'sale',
        sale_id: 'qn_unset_1',
        product_id: 'ChYX-v_6-5MxcVT1TPJn7A==',
        email: 'buyer@example.com',
        price: '2900',
      }),
      { DB: db, GUMROAD_WEBHOOK_SECRET: SECRET }
    );
    expect(resp.status).toBe(200);
    expect(db._tables.subscriptions).toHaveLength(0);
  });
});
