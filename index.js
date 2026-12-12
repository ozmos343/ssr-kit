'use strict';
/**
 * ssr-kit — the shared server-rendering mechanism for casuconsulto
 * properties. plain commonjs, zero dependencies, because the whole
 * point is that adopting it costs a page ~20 lines, not a framework.
 *
 * consumers vendor lib/ into their deploy dir (vercel only ships the
 * project directory): copy lib/*.js to api/_ssr/ and require from
 * there. see README.md for the contract and the adoption recipe.
 */
const html = require('./lib/html');
const router = require('./lib/router');
const fetchLib = require('./lib/fetch');
const badge = require('./lib/badge');

module.exports = Object.assign({}, html, router, fetchLib, badge);
