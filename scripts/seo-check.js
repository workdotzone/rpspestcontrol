/**
 * Automated SEO audit against a running server (default http://localhost:3000).
 * Checks every URL in the sitemap + every internal link found:
 *  - 200 status, single <h1>, title (<=65) & description (<=160) present + unique
 *  - canonical present and self-referencing, valid JSON-LD
 *  - no broken internal links or images, no redirect chains
 *  - redirect rules + 404 behaviour + discovery files
 * Usage: npm start (in another terminal)  then  npm run check
 */
const cheerio = require('cheerio');
const BASE = process.env.CHECK_URL || 'http://localhost:3000';
const SITE = require('../config/site').baseUrl;

const errors = [];
const warn = [];
const err = (m) => errors.push(m);

async function get(p, opts = {}) {
  return fetch(BASE + p, { redirect: 'manual', ...opts });
}

(async () => {
  // Discovery files
  for (const p of ['/robots.txt', '/sitemap.xml', '/sitemap-pages.xml', '/sitemap-services.xml', '/sitemap-locations.xml', '/llms.txt', '/llms-full.txt', '/manifest.webmanifest', '/index.md', '/about.md']) {
    const r = await get(p);
    if (r.status !== 200) err(`${p} -> ${r.status}`);
  }

  // Collect URLs from sitemaps
  const urls = [];
  for (const sm of ['pages', 'services', 'locations']) {
    const x = await (await get(`/sitemap-${sm}.xml`)).text();
    urls.push(...[...x.matchAll(/<url>\s*<loc>(.*?)<\/loc>/g)].map((m) => m[1].replace(SITE, '') || '/'));
  }
  console.log(`Sitemap URLs: ${urls.length}`);

  const titles = new Map(), descs = new Map(), links = new Set(), imgs = new Set();
  for (const u of urls) {
    const r = await get(u);
    if (r.status !== 200) { err(`${u} status ${r.status}`); continue; }
    const $ = cheerio.load(await r.text());
    const t = $('title').text(), d = $('meta[name=description]').attr('content') || '';
    const h1 = $('h1').length;
    if (h1 !== 1) err(`${u} has ${h1} <h1>`);
    if (!t) err(`${u} missing title`);
    if (t.length > 65) warn.push(`${u} title ${t.length} chars`);
    if (!d) err(`${u} missing description`);
    if (d.length > 160) warn.push(`${u} description ${d.length} chars`);
    titles.set(t, [...(titles.get(t) || []), u]);
    descs.set(d, [...(descs.get(d) || []), u]);
    const can = $('link[rel=canonical]').attr('href');
    if (can !== SITE + (u === '/' ? '/' : u)) err(`${u} canonical mismatch: ${can}`);
    $('script[type="application/ld+json"]').each((_, s) => {
      try { JSON.parse($(s).html()); } catch { err(`${u} invalid JSON-LD`); }
    });
    if (!$('script[type="application/ld+json"]').length) err(`${u} no JSON-LD`);
    $('a[href^="/"]').each((_, a) => links.add($(a).attr('href').split('#')[0]));
    $('img[src^="/"]').each((_, i) => imgs.add($(i).attr('src')));
    $('[style*="url("]').each((_, e) => { const m = ($(e).attr('style') || '').match(/url\(['"]?(\/[^'")]+)/); if (m) imgs.add(m[1]); });
    $('img:not([alt])').each(() => err(`${u} image without alt`));
  }
  for (const [t, us] of titles) if (us.length > 1) err(`Duplicate title "${t}" on ${us.join(', ')}`);
  for (const [d, us] of descs) if (us.length > 1) warn.push(`Duplicate description on ${us.join(', ')}`);

  for (const l of links) {
    if (!l || l.startsWith('/api/')) continue;
    const r = await get(l);
    if (r.status === 301) {
      const loc = r.headers.get('location');
      const r2 = await get(loc.replace(SITE, ''));
      if (r2.status !== 200) err(`Link ${l} -> ${loc} -> ${r2.status} (chain/broken)`);
      else warn.push(`Internal link ${l} redirects to ${loc} (update the link)`);
    } else if (r.status !== 200) err(`Broken internal link ${l} (${r.status})`);
  }
  for (const i of imgs) {
    const r = await get(i, { method: 'HEAD' });
    if (r.status !== 200) err(`Missing image ${i} (${r.status})`);
  }

  // Redirect rules
  const cases = [
    ['/About', '/about'], ['/about/', '/about'], ['/about.html', '/about'], ['/index.html', '/'],
    ['/pest-control-dombivili', '/pest-control-dombivli'], ['/silver-fish-pest-control', '/silverfish-pest-control'],
    ['/contact-us?x=1', '/contact?x=1'], ['/process-inquiry.php', '/contact#inquiry-form'], ['//services', '/services'],
  ];
  for (const [from, to] of cases) {
    const r = await get(from);
    const loc = r.headers.get('location');
    if (r.status !== 301 || loc !== to) err(`Redirect ${from}: expected 301 -> ${to}, got ${r.status} -> ${loc}`);
  }
  const nf = await get('/this-page-does-not-exist');
  if (nf.status !== 404) err(`404 page returns ${nf.status}`);
  if (!/noindex/.test(nf.headers.get('x-robots-tag') || '')) err('404 page not noindex');

  console.log(`Checked ${urls.length} pages, ${links.size} internal links, ${imgs.size} images, ${cases.length} redirects`);
  if (warn.length) console.log(`\nWarnings (${warn.length}):\n- ` + warn.slice(0, 40).join('\n- '));
  if (errors.length) { console.log(`\nERRORS (${errors.length}):\n- ` + errors.slice(0, 80).join('\n- ')); process.exit(1); }
  console.log('\nAll checks passed ✔');
})();
