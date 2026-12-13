# ssr-kit

the shared server-rendering mechanism for casuconsulto properties.
plain commonjs, zero dependencies, node 18+. born dec 11 2026, when
oz called it: no prebaked assets, content is entries + manifest in a
database rendered on demand, prebaking belongs at the cdn edge cache
— not committed in repos. dumb clients get data via endpoints linked
from the page source itself. this kit is that doctrine, minus the
copy-paste each new page would otherwise start with. copy-paste is
how you get eleven slightly different religions; this is the one
church, such as it is.

## the contract

a page built on this kit promises:

- **full html on arrival.** no js required to read it. js enhances
  (toggles, charts), never gatekeeps. a page that needs a script to
  confess its contents is a hostage note.
- **its data endpoints are linked from its source** —
  `<link rel="alternate">` for json/csv/txt, plus visible links in
  the prose. a client with no browser still finds the data.
- **`?format=json|txt`** answers with the dumb-client version
  (usually a 307 to the canonical api endpoint).
- **edge cache, not repo cache.** rendered pages ship
  `s-maxage` + `stale-while-revalidate`; the cdn holds the copy.
  error pages ship `no-store` so an outage never gets cached —
  nobody wants yesterday's fire preserved in amber.
- **honest failure.** upstream down means a readable 502 with
  endpoint links. never fake entries, never a blank 500. if the
  kitchen is closed, the sign says so; it does not serve cardboard
  and call it dinner.
- **everything from an api goes through `escapeHtml`.** no field is
  "probably fine". "probably fine" is how the `<script>` tag gets
  tenure.

## what's in the box

- `lib/router.js` — `createRouter(routes)`: route table in,
  `(req, res)` handler out. keys are pathnames (`/`, `/day/:date`)
  or route names matched against `?route=` (how vercel rewrites
  reach the function). plus `sendHtml`, `redirect`, `cacheHeaders`,
  `negotiateFormat`.
- `lib/html.js` — `pageShell({...})`: doctype, viewport, theme
  bootstrap (shared `casuconsulto-theme` key, dark default), title,
  description, the full og/twitter set (1200x630 image), alternate
  links, your body. plus `escapeHtml`, `endpointLinks`.
- `lib/badge.js` — `BADGE_HTML` + `injectBadge(html)`: the
  shared development badge ("(under development)" pill) for the prod/development toggle (dec 12
  2026, ssr layer is the router). byte-identical mirror of
  deploy-budget `service/toggle.py`; keep them identical. two copies,
  one truth, and the truth is enforced by vigilance, which is to say
  by whoever edits second and feels the shame.
- `lib/fetch.js` — `fetchJson(url, {timeoutMs, fetchImpl})` with a
  4s default timeout and a `FetchError` that says what actually
  happened. injectable fetch, because tests shouldn't need a network.

## adopting it (~20 lines)

vercel only ships the project directory, so consumers **vendor** the
kit: copy `lib/*.js` into `api/_ssr/` inside the project (underscore
modules don't become functions). `scripts/vendor.sh <project>/api/_ssr`
does the copy; re-run it when the kit changes. the vendored copies
are identical files — if you edit one in place, you've forked it,
and future you will have opinions about that.

```js
// api/router.js — the project's single serverless function.
// static literal requires only: vercel's bundler ships what it can
// see, and a dynamic require deploys a function missing its handlers.
const { createRouter, sendHtml, redirect } = require('./_ssr/router');
const { pageShell, escapeHtml: esc } = require('./_ssr/html');
const { fetchJson } = require('./_ssr/fetch');

async function things(ctx) {
  if (ctx.format === 'json') return redirect(ctx.res, 'https://api.casuconsulto.click/things.json');
  const data = await fetchJson('https://api.casuconsulto.click/things.json');
  const body = '<div class="wrap"><h1>things</h1>'
    + data.things.map((t) => `<p>${esc(t.name)}</p>`).join('') + '</div>';
  return sendHtml(ctx.res, pageShell({
    title: 'things · oz',
    description: 'the things, rendered on demand',
    url: 'https://things.casuconsulto.click/',
    siteName: 'casuconsulto',
    ogImage: { src: 'https://things.casuconsulto.click/assets/og-image.png', alt: 'things' },
    alternates: [{ href: 'https://api.casuconsulto.click/things.json', type: 'application/json', title: 'things, json' }],
    headExtra: '<link rel="stylesheet" href="/assets/site.css" />',
    body,
  }));
}

module.exports = createRouter({ '/': things, things });
```

then point the public urls at it in `vercel.json`:

```json
{ "rewrites": [{ "source": "/", "destination": "/api/router?route=things" }] }
```

one function per project, however many pages — that's the whole
point on a hobby plan with a function cap. static assets keep
serving as files; only rewrite the routes you mean to render.

**deploy trap, learned the loud way elsewhere:** if a static
`index.html` already sits at a path you're rewriting to the
function, vercel's filesystem may win over the rewrite and the old
prebaked page keeps serving, smiling, like nothing happened. when you
cut a route over, rename the static file (keep it as a fallback at
another path if you like) and curl the live url to prove the function
answered. trust is not a verification strategy.

## first consumer

daily's cads/pems + lifelog page (`~/workspace/vercel-apps/daily/`,
`api/router.js` + `api/_render-cad-pems.js`), mirrored on the hub at
`/cad-pems`. renderer is a pure function, handler owns fetching and
status codes, tests live with the project.

## tests

```
node --test 'tests/*.test.js'
```

fixture data only; nothing touches the network or prod. tests ship
in the repo (oz, dec 11) — if you run a check on this code, the
check lives here, where the next person can find it instead of
reinventing it from vibes.
