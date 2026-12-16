// Cloudflare Worker for the team-ledger demo.
// Each visitor gets a private space: one Durable Object, keyed by a random id in a cookie, holding the store.
// Visitors never see each other's edits. A space that is not used for 3 days is emptied by an alarm.
// Nothing here connects to a real database, drive, login or team: the only data is public/seed.js.
//
//   GET  /api/state   -> { store, today, product }   (today: the visitor's date, from request.cf.timezone)
//   POST /api/act     { as: role, action: {type, ...} } -> { ok, store, today, error?, ... }
//   POST /api/reset   -> { ok, store, today }

import { DurableObject } from 'cloudflare:workers';
import { act, clock } from '../public/ledger.js';
import { seed, SEED_VERSION, PRODUCT } from '../public/seed.js';

const KEEP_DAYS = 3;
const MAX_BODY = 8 * 1024;
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export class Space extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.store = await ctx.storage.get('store');
      if (this.store && this.store.version !== SEED_VERSION) this.store = null;   // reseeded on the next request, in that visitor's time zone
    });
  }

  /** Empty this visitor's space and put the starting data back, dated from today. */
  async reset(today) {
    await this.ctx.storage.deleteAll();
    this.store = seed(today);
    await this.ctx.storage.put('store', this.store);
    await this.keep();
  }

  /** Push the cleanup alarm KEEP_DAYS ahead; rewrite it at most once an hour. */
  async keep() {
    const at = Date.now() + KEEP_DAYS * 864e5;
    if (at - ((await this.ctx.storage.getAlarm()) || 0) > 36e5) await this.ctx.storage.setAlarm(at);
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
    this.store = null;
  }

  async fetch(request) {
    const url = new URL(request.url), now = clock(request.headers.get('x-tz') || 'UTC');
    if (!this.store) await this.reset(now.today);
    const state = extra => json({ ok: true, store: this.store, today: now.today, product: PRODUCT, ...extra });
    if (url.pathname === '/api/reset' && request.method === 'POST') {
      await this.reset(now.today);
      return state();
    }
    await this.keep();
    if (url.pathname === '/api/state' && request.method === 'GET') return state();
    if (url.pathname === '/api/act' && request.method === 'POST') {
      const raw = await request.text();
      if (raw.length > MAX_BODY) return json({ ok: false, error: 'bad' }, 413);
      let body;
      try { body = JSON.parse(raw); } catch { return json({ ok: false, error: 'bad' }, 400); }
      const next = structuredClone(this.store);
      const res = act(next, body.action, body.as, now);
      if (!res.ok) return json({ ok: false, error: res.error, store: this.store, today: now.today }, 200);
      this.store = next;
      await this.ctx.storage.put('store', this.store);
      return state(res);
    }
    return json({ ok: false, error: 'notFound' }, 404);
  }
}

const SPACE_ID = /^[0-9a-f-]{36}$/;
const cookie = (request, name) => (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))?.[1] || '';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const had = cookie(request, 'space'), space = SPACE_ID.test(had) ? had : crypto.randomUUID();
    let res;
    if (url.pathname.startsWith('/api/')) {
      const origin = request.headers.get('Origin');
      if (request.method !== 'GET' && origin && new URL(origin).host !== url.host) return json({ ok: false, error: 'bad' }, 403);
      // Dates follow the visitor's time zone, so "today" and "past due" match their calendar.
      const fwd = new Request(request);
      fwd.headers.set('x-tz', request.cf?.timezone || 'UTC');
      res = await env.SPACE.get(env.SPACE.idFromName(space)).fetch(fwd);
    } else res = await env.ASSETS.fetch(request);
    res = new Response(res.body, res);
    res.headers.set('x-robots-tag', 'noindex');
    res.headers.set('x-content-type-options', 'nosniff');
    res.headers.set('referrer-policy', 'no-referrer');
    if (!url.pathname.startsWith('/api/')) {
      res.headers.set('cache-control', 'no-cache');
      res.headers.set('content-security-policy', "default-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'");
    }
    if (space !== had) res.headers.append('set-cookie', `space=${space}; Path=/; Max-Age=604800; HttpOnly; SameSite=Lax${url.protocol === 'https:' ? '; Secure' : ''}`);
    return res;
  },
};
