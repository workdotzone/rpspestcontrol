/**
 * Redirect middleware — every rule resolves in ONE 301 hop (no chains).
 *  1. http  -> https          (when behind a proxy that sets X-Forwarded-Proto)
 *  2. www.  -> apex domain
 *  3. UPPER-case path -> lower-case
 *  4. //double//slashes, trailing slash, /index, .html/.php/.htm extensions
 *  5. explicit legacy map in config/redirects.js
 * The query string is preserved.
 */
const site = require('../config/site');
const map = require('../config/redirects');

const canonicalHost = new URL(site.baseUrl).host;
const FORCE = process.env.NODE_ENV === 'production' && process.env.FORCE_CANONICAL_HOST !== 'false';

module.exports = function redirects(pages) {
  // Never redirect away from a page that actually exists.
  for (const k of Object.keys(map)) if (pages.has(k)) delete map[k];

  return function (req, res, next) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const [rawPath, query = ''] = req.originalUrl.split(/\?(.*)/s);
    // Static files and .md alternates keep their casing/extension.
    if (/^\/(assets|js|css)\//.test(rawPath) || /\.(xml|txt|md|webmanifest|png|svg|jpg|webp|ico)$/i.test(rawPath)) return next();

    let p = rawPath;
    try { p = decodeURIComponent(p); } catch {}
    p = p.toLowerCase()
      .replace(/\/{2,}/g, '/')
      .replace(/\/index(\.(html?|php))?$/, '/')
      .replace(/\.(html?|php)$/, '');
    if (p.length > 1) p = p.replace(/\/+$/, '');
    if (map[p]) p = map[p];

    let host = req.headers.host || canonicalHost;
    let proto = (req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0];
    let needsHost = false;
    if (FORCE) {
      if (host !== canonicalHost) { host = canonicalHost; needsHost = true; }
      if (proto !== 'https') { proto = 'https'; needsHost = true; }
    }

    if (p !== rawPath || needsHost) {
      const [pathPart, hash] = p.split('#');
      const target = (needsHost ? `${proto}://${host}` : '') + encodeURI(pathPart) + (query ? `?${query}` : '') + (hash ? `#${hash}` : '');
      res.set('Cache-Control', 'public, max-age=86400');
      return res.redirect(301, target);
    }
    next();
  };
};
