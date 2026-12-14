/**
 * One-time importer: pulls every URL listed in the live sitemap of
 * https://rpspestcontrol.com, extracts the page content (between header and
 * footer) plus its SEO metadata and FAQs, and stores it as JSON in
 * content/pages. Also downloads the CSS and images the pages use into public/.
 *
 * Usage:  npm run import
 * Re-running overwrites content/pages/*.json (hand-written pages in
 * content/custom are never touched).
 */
const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio');

const ORIGIN = 'https://rpspestcontrol.com';
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'content', 'pages');
const PUBLIC = path.join(ROOT, 'public');
const UA = 'Mozilla/5.0 (compatible; site-migration-importer/1.0)';

fs.mkdirSync(OUT, { recursive: true });

const assets = new Set();

async function get(url, binary = false) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA } });
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return binary ? Buffer.from(await r.arrayBuffer()) : await r.text();
    } catch (e) {
      if (i === 2) throw e;
      await new Promise((res) => setTimeout(res, 800 * (i + 1)));
    }
  }
}

function classify(p) {
  if (p === '/') return 'home';
  if (['/about', '/services', '/contact', '/pest-control-guides', '/pest-control-charges-mumbai'].includes(p)) return 'core';
  if (/-pest-control-mumbai$/.test(p)) return 'industry';
  if (/^\/pest-control-/.test(p)) return 'location';
  if (/(-pest-control|-control)$/.test(p)) return 'service';
  return 'guide';
}

function collectAssets($) {
  $('img[src], source[srcset], link[href]').each((_, el) => {
    const v = $(el).attr('src') || $(el).attr('href') || '';
    if (v.startsWith('/assets/') || v.startsWith('/favicon')) assets.add(v.split('?')[0]);
  });
  $('[style*="url("]').each((_, el) => {
    for (const m of ($(el).attr('style') || '').matchAll(/url\(['"]?(\/[^'")]+)['"]?\)/g)) assets.add(m[1]);
  });
}

function extractFaqs($) {
  const faqs = [];
  const seen = new Set();
  const push = (q, a) => {
    q = q.replace(/\s+/g, ' ').trim();
    a = a.replace(/\s+/g, ' ').trim();
    if (!q || !a || seen.has(q.toLowerCase())) return;
    seen.add(q.toLowerCase());
    faqs.push({ q, a });
  };
  $('.faq-item').each((_, el) => {
    const $el = $(el);
    if ($el.is('details')) {
      const q = $el.find('summary').first().text();
      const clone = $el.clone();
      clone.find('summary').remove();
      push(q, clone.text());
    } else {
      const q = $el.find('.faq-question, h3, h4').first().text();
      const a = $el.find('.faq-answer, .accordion-content, p').first().text();
      push(q, a);
    }
  });
  return faqs;
}

function extractPage(p, html) {
  const $ = cheerio.load(html, { decodeEntities: false });
  collectAssets($);

  const meta = {
    path: p,
    type: classify(p),
    title: $('title').first().text().trim(),
    description: $('meta[name="description"]').attr('content') || '',
    keywords: $('meta[name="keywords"]').attr('content') || '',
    ogImage: ($('meta[property="og:image"]').attr('content') || '').replace(ORIGIN, ''),
    geoPlacename: $('meta[name="geo.placename"]').attr('content') || '',
    h1: $('h1').first().text().replace(/\s+/g, ' ').trim(),
    faqs: extractFaqs($),
    importedAt: new Date().toISOString(),
  };

  // Body content = everything between the site header and footer.
  const body = $('body');
  body.find('script, noscript, .top-bar, header.main-header, footer.main-footer, .rps-mobile-cta, #scrollToTop').remove();
  // Remove the inquiry-only SPA shell (contact page) - it is rebuilt server side.
  // Strip duplicate inline microdata; JSON-LD is generated centrally instead.
  body.find('[itemscope],[itemprop],[itemtype]').each((_, el) => {
    $(el).removeAttr('itemscope').removeAttr('itemprop').removeAttr('itemtype');
  });
  // Absolute self-links -> relative.
  body.find('a[href^="' + ORIGIN + '"]').each((_, el) => {
    $(el).attr('href', $(el).attr('href').replace(ORIGIN, '') || '/');
  });
  // Lazy-load images (except the first one / hero).
  body.find('img').each((i, el) => {
    if (i > 0 && !$(el).attr('loading')) $(el).attr('loading', 'lazy');
    if (!$(el).attr('decoding')) $(el).attr('decoding', 'async');
  });
  // External links: safe rel.
  body.find('a[href^="http"]').each((_, el) => {
    if (!$(el).attr('href').startsWith(ORIGIN)) $(el).attr('rel', 'noopener');
  });

  let content = body.html() || '';
  content = content.replace(/<!--[\s\S]*?-->/g, '').replace(/\n\s*\n+/g, '\n').trim();
  return { ...meta, content };
}

async function pool(items, n, fn) {
  const results = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const idx = i++;
        results[idx] = await fn(items[idx], idx);
      }
    })
  );
  return results;
}

(async () => {
  const sm = await get(ORIGIN + '/sitemap.xml');
  const paths = [...sm.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].replace(ORIGIN, '') || '/');
  console.log(`Sitemap lists ${paths.length} URLs`);

  const index = [];
  await pool(paths, 6, async (p) => {
    try {
      const html = await get(ORIGIN + p);
      const page = extractPage(p, html);
      const file = p === '/' ? 'index' : p.slice(1);
      fs.writeFileSync(path.join(OUT, file + '.json'), JSON.stringify(page, null, 2));
      index.push({ path: p, type: page.type, title: page.title, faqs: page.faqs.length, bytes: page.content.length });
      process.stdout.write('.');
    } catch (e) {
      console.error('\nFAILED', p, e.message);
    }
  });
  console.log(`\nImported ${index.length} pages`);

  // Stylesheets + things they reference.
  for (const css of ['/assets/styles-CvuQucZa.css', '/assets/css/style.min.css']) assets.add(css);
  for (const f of ['/favicon.svg', '/favicon.png', '/apple-touch-icon.png', '/assets/images/banner-home-page.png']) assets.add(f);

  const list = [...assets];
  for (const a of list.filter((x) => x.endsWith('.css'))) {
    try {
      const css = await get(ORIGIN + a);
      for (const m of css.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)) {
        if (m[1].startsWith('data:') || m[1].startsWith('http')) continue;
        assets.add(path.posix.resolve(path.posix.dirname(a), m[1]).split('?')[0].split('#')[0]);
      }
    } catch {}
  }

  let ok = 0;
  await pool([...assets], 6, async (a) => {
    const dest = path.join(PUBLIC, a);
    if (fs.existsSync(dest)) return ok++;
    try {
      const buf = await get(ORIGIN + a, true);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, buf);
      ok++;
    } catch (e) {
      console.error('asset failed', a, e.message);
    }
  });
  console.log(`Downloaded ${ok}/${assets.size} assets`);
  fs.writeFileSync(path.join(ROOT, 'content', 'import-report.json'), JSON.stringify(index.sort((a, b) => a.path.localeCompare(b.path)), null, 2));
})();
