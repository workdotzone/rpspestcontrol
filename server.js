/**
 * RPS Pest Control — Express server.
 * Every page is server-rendered HTML (no client-side rendering), so search
 * engines and AI crawlers see the full content on the first request.
 */
const path = require('path');
const fs = require('fs');
const express = require('express');
const compression = require('compression');
const helmet = require('helmet');

const site = require('./config/site');
const { load } = require('./lib/pages');
const seo = require('./lib/seo');
const redirects = require('./lib/redirects');
const discovery = require('./lib/discovery');
const extraPages = require('./lib/extra-pages');

const PORT = process.env.PORT || 3000;
const app = express();
const pages = load();
extraPages.register(pages);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', true);
app.disable('x-powered-by');
app.locals.site = site;
app.locals.assetVersion = Date.now().toString(36); // cache-busts /css and /js on each deploy

app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'", "'unsafe-inline'", 'https://www.googletagmanager.com'],
        'script-src-attr': ["'unsafe-inline'"], // non-blocking stylesheet onload
        'style-src': ["'self'", "'unsafe-inline'", 'https://cdnjs.cloudflare.com'],
        'font-src': ["'self'", 'https://cdnjs.cloudflare.com', 'data:'],
        'img-src': ["'self'", 'data:', 'https:'],
        'frame-src': ['https://www.google.com', 'https://maps.google.com'],
        'connect-src': ["'self'", 'https://www.google-analytics.com', 'https://*.google-analytics.com'],
        'form-action': ["'self'"],
        'upgrade-insecure-requests': process.env.NODE_ENV === 'production' ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
    strictTransportSecurity: process.env.NODE_ENV === 'production' ? { maxAge: 31536000, includeSubDomains: true } : false,
  })
);
app.use(compression());
app.use(redirects(pages));

// Static assets: long cache for images/css/js, short for root files.
app.use(
  express.static(path.join(__dirname, 'public'), {
    index: false,
    setHeaders(res, file) {
      if (/[\\/]assets[\\/]/.test(file)) res.set('Cache-Control', 'public, max-age=31536000, immutable');
      else res.set('Cache-Control', 'public, max-age=86400');
    },
  })
);

// Sitemaps, robots.txt, llms.txt, manifest, Markdown alternates.
app.use(discovery(pages));

// Contact form
app.use('/api/inquiry', express.urlencoded({ extended: false, limit: '20kb' }));
app.post('/api/inquiry', require('./lib/inquiry'));

function render(res, page, status = 200) {
  res.status(status);
  if (!page.noindex) res.set('Link', `<${seo.abs(page.path)}>; rel="canonical"`);
  else res.set('X-Robots-Tag', 'noindex, follow');
  res.set('Cache-Control', page.noindex ? 'no-store' : 'public, max-age=600, stale-while-revalidate=86400');
  res.render('page', { page, meta: seo.head(page, pages), pages });
}

app.get('*', (req, res, next) => {
  const page = pages.get(req.path);
  if (!page) return next();
  render(res, page);
});

// 404 — real 404 status, noindex, helpful links (no soft-404s).
app.use((req, res) => {
  render(res, pages.get('/404'), 404);
});

app.use((err, req, res, _next) => {
  console.error(err);
  res.status(500).send('Something went wrong. Please call ' + site.phone);
});

app.listen(PORT, () => {
  console.log(`RPS Pest Control running on http://localhost:${PORT}  (${pages.size} pages)`);
});

module.exports = app;
