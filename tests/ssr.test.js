'use strict';
/**
 * ssr-kit test suite. node:test, zero deps: `node --test tests/`.
 * fixture data only — nothing here touches the network or prod.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const kit = require('../index');

/** minimal res double with the vercel/node surface the kit uses. */
function mockRes() {
  return {
    statusCode: null,
    headers: {},
    body: '',
    writableEnded: false,
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    end(body) { this.body = body || ''; this.writableEnded = true; },
  };
}

test('escapeHtml escapes markup, quotes, and nulls', () => {
  assert.equal(kit.escapeHtml('<b>"x" & \'y\'</b>'),
    '&lt;b&gt;&quot;x&quot; &amp; &#x27;y&#x27;&lt;/b&gt;');
  assert.equal(kit.escapeHtml(null), '');
  assert.equal(kit.escapeHtml(0), '0');
});

test('pageShell emits title, og set, alternates, theme bootstrap', () => {
  const html = kit.pageShell({
    title: 'daily · oz',
    description: 'a tracker',
    url: 'https://daily.example/',
    siteName: 'daily',
    ogImage: { src: 'https://daily.example/assets/og-image.png', alt: 'glitch' },
    alternates: [{ href: 'https://api.example/entries.json', type: 'application/json', title: 'entries' }],
    body: '<p>hi</p>',
  });
  assert.match(html, /<title>daily · oz<\/title>/);
  assert.match(html, /property="og:image:width" content="1200"/);
  assert.match(html, /property="og:image:height" content="630"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.match(html, /<link rel="alternate" type="application\/json" href="https:\/\/api\.example\/entries\.json"/);
  assert.match(html, /casuconsulto-theme/);
  assert.match(html, /<p>hi<\/p>/);
  assert.doesNotMatch(html, /fonts\.googleapis|autocomplete="off"/);
});

test('endpointLinks labels default to last path segment', () => {
  const html = kit.endpointLinks([{ href: 'https://api.example/cads/entries.csv' }]);
  assert.match(html, />entries\.csv<\/a>/);
});

test('cacheHeaders is s-maxage + stale-while-revalidate', () => {
  assert.equal(kit.cacheHeaders(), 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
  assert.match(kit.cacheHeaders(5, 9), /s-maxage=5, stale-while-revalidate=9/);
});

test('negotiateFormat: json/txt only, everything else html', () => {
  assert.equal(kit.negotiateFormat({ format: 'json' }), 'json');
  assert.equal(kit.negotiateFormat({ format: 'txt' }), 'txt');
  assert.equal(kit.negotiateFormat({ format: 'yaml' }), 'html');
  assert.equal(kit.negotiateFormat({}), 'html');
});

test('router matches pathname, :params, and ?route= rewrite destinations', async () => {
  const router = kit.createRouter({
    '/': (ctx) => kit.sendHtml(ctx.res, 'root'),
    '/day/:date': (ctx) => kit.sendHtml(ctx.res, `day ${ctx.params.date}`),
    'cad-pems': (ctx) => kit.sendHtml(ctx.res, `route ${ctx.format}`),
  });
  let res = mockRes();
  await router({ url: '/' }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body, 'root');
  assert.match(res.headers['cache-control'], /s-maxage=60/);

  res = mockRes();
  await router({ url: '/day/2026-12-11' }, res);
  assert.equal(res.body, 'day 2026-12-11');

  res = mockRes();
  await router({ url: '/api/router?route=cad-pems&format=json' }, res);
  assert.equal(res.body, 'route json');
});

test('router 404s unknown paths and 500s honestly on handler throw', async () => {
  const router = kit.createRouter({
    '/boom': () => { throw new Error('secret stack detail'); },
  });
  let res = mockRes();
  await router({ url: '/nope' }, res);
  assert.equal(res.statusCode, 404);

  res = mockRes();
  await router({ url: '/boom' }, res);
  assert.equal(res.statusCode, 500);
  assert.doesNotMatch(res.body, /secret stack detail/);
  assert.equal(res.headers['cache-control'], 'no-store');
});

test('sendHtml cache:false is no-store (error pages never edge-cached)', () => {
  const res = mockRes();
  kit.sendHtml(res, 'err', { status: 502, cache: false });
  assert.equal(res.statusCode, 502);
  assert.equal(res.headers['cache-control'], 'no-store');
});

test('fetchJson returns parsed json via injected fetch', async () => {
  const fetchImpl = async () => ({ ok: true, status: 200, json: async () => ({ entries: [] }) });
  assert.deepEqual(await kit.fetchJson('https://api.example/x.json', { fetchImpl }), { entries: [] });
});

test('fetchJson throws FetchError on non-2xx, bad json, network failure', async () => {
  await assert.rejects(
    kit.fetchJson('https://api.example/x', { fetchImpl: async () => ({ ok: false, status: 503 }) }),
    (e) => e instanceof kit.FetchError && e.status === 503);
  await assert.rejects(
    kit.fetchJson('https://api.example/x', {
      fetchImpl: async () => ({ ok: true, status: 200, json: async () => { throw new Error('nope'); } }),
    }),
    /did not return json/);
  await assert.rejects(
    kit.fetchJson('https://api.example/x', {
      fetchImpl: async () => { throw new Error('dns went home'); },
    }),
    /dns went home/);
});

test('fetchJson times out instead of hanging the render', async () => {
  const fetchImpl = (url, opts) => new Promise((resolve, reject) => {
    opts.signal.addEventListener('abort', () => {
      const e = new Error('aborted'); e.name = 'AbortError'; reject(e);
    });
  });
  await assert.rejects(
    kit.fetchJson('https://api.example/slow', { fetchImpl, timeoutMs: 20 }),
    /timed out after 20ms/);
});

test('development badge injects once, before </body>', () => {
  const { BADGE_HTML, injectBadge } = require('../lib/badge');
  const once = injectBadge('<html><body>x</body></html>');
  assert.ok(once.includes('casu-preview-badge'));
  assert.ok(once.includes('>(under development)</a>'));
  // oz dec 13 2026: fixed bottom-right, out of flow, no added scroll
  assert.ok(BADGE_HTML.includes('position:fixed'));
  assert.ok(BADGE_HTML.includes('right:max(10px,env(safe-area-inset-right))'));
  assert.ok(BADGE_HTML.includes('bottom:max(10px,env(safe-area-inset-bottom))'));
  assert.ok(!BADGE_HTML.includes('left:'));
  assert.ok(!once.includes('>preview</a>'));
  assert.ok(once.endsWith('</body></html>'));
  assert.equal(injectBadge(once), once);
  assert.ok(injectBadge('no body').includes(BADGE_HTML));
});
