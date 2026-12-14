/**
 * Machine-readable discovery files:
 *   /robots.txt              crawl rules + sitemap location, explicit AI-crawler policy
 *   /sitemap.xml             sitemap index
 *   /sitemap-pages.xml       core + guides       (with <image:image>)
 *   /sitemap-services.xml    services + industry (with <image:image>)
 *   /sitemap-locations.xml   all area pages
 *   /llms.txt                curated index for LLMs (GEO)
 *   /llms-full.txt           full Markdown content of every page
 *   /<page>.md, /index.md    Markdown alternate of each page
 *   /manifest.webmanifest    PWA / app metadata
 */
const express = require('express');
const site = require('../config/site');
const { abs } = require('./seo');

const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const PRIORITY = { home: '1.0', core: '0.9', hub: '0.9', service: '0.9', industry: '0.8', listing: '0.7', location: '0.7', guide: '0.7' };

function urlset(list) {
  const body = list
    .map((p) => {
      const imgs = (p.images || [])
        .filter((v, i, a) => a.findIndex((x) => x.src === v.src) === i)
        .slice(0, 10)
        .map((im) => `\n    <image:image><image:loc>${xmlEsc(abs(im.src))}</image:loc></image:image>`)
        .join('');
      return `  <url>\n    <loc>${xmlEsc(abs(p.path))}</loc>\n    <lastmod>${p.lastmod.slice(0, 10)}</lastmod>\n    <priority>${PRIORITY[p.type] || '0.5'}</priority>${imgs}\n  </url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${body}\n</urlset>\n`;
}

module.exports = function discovery(pages) {
  const r = express.Router();
  const indexable = () => [...pages.values()].filter((p) => !p.noindex);
  const groups = {
    pages: () => indexable().filter((p) => ['home', 'core', 'listing', 'guide'].includes(p.type)),
    services: () => indexable().filter((p) => ['service', 'industry'].includes(p.type)),
    locations: () => indexable().filter((p) => ['hub', 'location'].includes(p.type)),
  };
  const sortPages = (a) => a.sort((x, y) => (x.path === '/' ? -1 : y.path === '/' ? 1 : x.path.localeCompare(y.path)));

  const xml = (res, s) => res.type('application/xml; charset=utf-8').set('Cache-Control', 'public, max-age=3600').send(s);
  const txt = (res, s, type = 'text/plain') => res.type(`${type}; charset=utf-8`).set('Cache-Control', 'public, max-age=3600').send(s);

  r.get('/sitemap.xml', (req, res) => {
    const items = Object.entries(groups).map(([name, fn]) => {
      const last = fn().reduce((m, p) => (p.lastmod > m ? p.lastmod : m), '1970');
      return `  <sitemap>\n    <loc>${abs(`/sitemap-${name}.xml`)}</loc>\n    <lastmod>${last.slice(0, 10)}</lastmod>\n  </sitemap>`;
    });
    xml(res, `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items.join('\n')}\n</sitemapindex>\n`);
  });
  for (const [name, fn] of Object.entries(groups)) r.get(`/sitemap-${name}.xml`, (req, res) => xml(res, urlset(sortPages(fn()))));

  r.get('/robots.txt', (req, res) => {
    const allowAi = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'Bingbot', 'CCBot', 'Meta-ExternalAgent', 'Amazonbot', 'DuckAssistBot', 'MistralAI-User', 'cohere-ai'];
    txt(res, [
      `# robots.txt for ${site.name}`,
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /thank-you',
      'Disallow: /*?*utm_',
      '',
      '# AI search & assistant crawlers are welcome (GEO)',
      ...allowAi.flatMap((b) => [`User-agent: ${b}`, 'Allow: /', 'Disallow: /api/', '']),
      `Sitemap: ${abs('/sitemap.xml')}`,
      '',
    ].join('\n'));
  });

  r.get('/llms.txt', (req, res) => {
    const line = (p, label) => `- [${label || p.shortName}](${abs(p.path === '/' ? '/index.md' : p.path + '.md')}): ${p.description}`;
    const list = (t) => sortPages(indexable().filter((p) => t.includes(p.type)));
    txt(res, [
      `# ${site.name}`,
      '',
      `> ${site.description} Phone/WhatsApp: ${site.phone}. Email: ${site.email}. Hours: ${site.hours.text}. Languages: ${site.languages.join(', ')}.`,
      '',
      'Key facts:',
      `- Business type: Pest control company (residential & commercial), founded ${site.foundingDate}`,
      `- Service area: ${site.areaServed.join(', ')} (100+ localities)`,
      '- Free inspection and quote; same-day service in most areas; free follow-up if pests return under warranty',
      '- Uses Central Insecticides Board (CIB) approved, odourless and herbal options safe for children and pets',
      `- Website: ${site.baseUrl}  ·  Pricing: ${abs('/pest-control-charges-mumbai')}`,
      '',
      '## Main pages',
      ...list(['home', 'core']).map((p) => line(p, p.h1)),
      '',
      '## Services',
      ...list(['service']).map((p) => line(p, p.serviceName)),
      '',
      '## Commercial pest control by industry',
      ...list(['industry']).map((p) => line(p, p.serviceName)),
      '',
      '## Guides',
      ...list(['guide']).map((p) => line(p, p.h1)),
      '',
      '## Service areas',
      ...list(['hub', 'location']).map((p) => `- [Pest Control in ${p.area}](${abs(p.path + '.md')})`),
      '',
      '## Optional',
      `- [Full site content](${abs('/llms-full.txt')}): every page as Markdown`,
      `- [XML sitemap](${abs('/sitemap.xml')})`,
      '',
    ].join('\n'));
  });

  r.get('/llms-full.txt', (req, res) => {
    const order = ['home', 'core', 'service', 'industry', 'guide', 'hub', 'location', 'listing'];
    const list = indexable().sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || a.path.localeCompare(b.path));
    txt(res, `# ${site.name} — full site content\n\nSource: ${site.baseUrl}  ·  Phone: ${site.phone}  ·  Email: ${site.email}\n\n` +
      list.map((p) => `---\nURL: ${abs(p.path)}\n\n${p.markdown}`).join('\n'));
  });

  r.get(/^\/(.+)\.md$/, (req, res, next) => {
    const p = req.params[0] === 'index' ? '/' : '/' + req.params[0];
    const page = pages.get(p);
    if (!page || page.noindex) return next();
    res.set('Link', `<${abs(p)}>; rel="canonical"`);
    res.set('X-Robots-Tag', 'noindex'); // avoid duplicate-content indexing; still readable by AI agents
    txt(res, `${page.markdown}\n---\nSource: ${abs(p)}\n${site.name} · ${site.phone} · ${site.email}\n`, 'text/markdown');
  });

  r.get('/manifest.webmanifest', (req, res) => {
    res.type('application/manifest+json').send(JSON.stringify({
      name: site.name,
      short_name: site.shortName,
      description: site.description,
      lang: site.lang,
      start_url: '/?source=pwa',
      scope: '/',
      display: 'standalone',
      background_color: '#ffffff',
      theme_color: site.themeColor,
      categories: ['business', 'lifestyle'],
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      ],
      shortcuts: [
        { name: 'Call RPS', url: `tel:${site.phoneE164}` },
        { name: 'Get a Free Quote', url: '/contact#inquiry-form' },
      ],
    }));
  });

  // Search engines sometimes request these; answer cleanly instead of 404.
  r.get('/favicon.ico', (req, res) => res.redirect(301, '/favicon.png'));
  r.get('/humans.txt', (req, res) => txt(res, `/* TEAM */\n${site.name}\nContact: ${site.email}\nLocation: Mumbai, India\n`));
  r.get('/.well-known/security.txt', (req, res) => txt(res, `Contact: mailto:${site.email}\nPreferred-Languages: en, hi\nExpires: ${new Date(Date.now() + 365 * 864e5).toISOString()}\n`));

  return r;
};
