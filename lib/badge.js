'use strict';
/**
 * development badge — the shared "development build is
 * serving canonically" (user-facing wording; identifiers stay
 * preview, oz dec 13 2026)
 * marker for the prod/preview toggle (oz dec 12 2026: ssr layer
 * is the router). canonical snippet lives in deploy-budget
 * service/toggle.py (BADGE_HTML); this is the byte-identical
 * node mirror for ssr-kit consumers. keep them identical.
 *
 * fixed bottom-right pill (always visible regardless of scroll, out of document flow — oz dec 13 2026), lowercase, safe-area aware; tap =
 * ?env=clear (drops a visitor override; a switch-level preview
 * honestly re-badges).
 */
const BADGE_HTML = '<a id="casu-preview-badge" href="?env=clear" '
  + 'title="development build serving on the canonical url — '
  + 'tap to clear your env override" '
  + 'style="position:fixed;right:max(10px,env(safe-area-inset-right));'
  + 'bottom:max(10px,env(safe-area-inset-bottom));z-index:2147483647;'
  + 'background:#ff2e88;color:#fff;font:600 12px/1 ui-monospace,'
  + 'monospace;letter-spacing:.08em;padding:6px 10px;'
  + 'border-radius:999px;text-decoration:none;'
  + 'box-shadow:0 2px 10px rgba(0,0,0,.45)">(under development)</a>';

/** insert the badge before </body> (else append); idempotent. */
function injectBadge(html) {
  if (html.includes('casu-preview-badge')) return html;
  const idx = html.toLowerCase().lastIndexOf('</body>');
  if (idx === -1) return html + BADGE_HTML;
  return html.slice(0, idx) + BADGE_HTML + html.slice(idx);
}

module.exports = { BADGE_HTML, injectBadge };
