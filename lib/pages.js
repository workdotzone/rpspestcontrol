/**
 * Loads every page from content/pages/*.json into memory at boot, classifies
 * it (service / location / industry / guide / core), derives names used for
 * schema + breadcrumbs, swaps images to WebP and pre-renders a Markdown
 * version for AI crawlers (GEO).
 */
const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio');
const { applyFixes } = require('./fixes');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'content', 'pages');
const PUBLIC = path.join(ROOT, 'public');

const GUIDES = new Set([
  '/how-to-get-rid-of-cockroaches-in-mumbai',
  '/signs-of-termite-infestation',
  '/how-to-check-for-bed-bugs',
  '/monsoon-pest-control-mumbai',
  '/how-to-get-rid-of-rats-in-mumbai',
  '/pest-control-before-moving-into-new-flat',
]);
const HUBS = new Set(['/pest-control-mumbai', '/pest-control-navi-mumbai', '/pest-control-thane']);
const CORE = new Set(['/about', '/services', '/contact', '/pest-control-guides', '/pest-control-charges-mumbai']);

function classify(p) {
  if (p === '/') return 'home';
  if (CORE.has(p)) return 'core';
  if (GUIDES.has(p)) return 'guide';
  if (/-pest-control-mumbai$/.test(p)) return 'industry';
  if (HUBS.has(p)) return 'hub';
  if (/^\/pest-control-/.test(p)) return 'location';
  if (/(-pest-control|-control)$/.test(p)) return 'service';
  return 'core';
}

const titleCase = (s) => s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

function deriveNames(page) {
  const h1 = page.h1 || '';
  if (page.type === 'location' || page.type === 'hub') {
    const m = h1.match(/Pest Control (?:Services )?in ([^|–—-]+)/i);
    page.area = (m ? m[1] : titleCase(page.path.replace('/pest-control-', ''))).trim();
    page.areaSlug = page.path.replace('/pest-control-', '');
  }
  if (page.type === 'service' || page.type === 'industry') {
    const src = h1.includes('•') ? page.title.split('|')[0] : h1;
    page.serviceName = src.replace(/\s+(in|for)\s+Mumbai.*$/i, '').replace(/\s+Mumbai\b.*$/i, '').replace(/\s*[|–—:].*$/, '').trim() || titleCase(page.path.slice(1));
  }
  page.shortName = page.serviceName || page.area || h1 || page.title;
}

// Swap .png/.jpg references for the optimised .webp when it exists.
const webpCache = new Map();
function toWebp(html) {
  return html.replace(/\/assets\/images\/[^"')\s]+\.(?:png|jpe?g)/gi, (src) => {
    if (!webpCache.has(src)) {
      const w = src.replace(/\.(png|jpe?g)$/i, '.webp');
      webpCache.set(src, fs.existsSync(path.join(PUBLIC, w)) ? w : src);
    }
    return webpCache.get(src);
  });
}

function addImageDims($) {
  // Explicit width/height prevents layout shift (CLS).
  $('img').each((_, el) => {
    const $el = $(el);
    if (!$el.attr('alt')) $el.attr('alt', '');
  });
}

function collectImages($) {
  const imgs = [];
  $('img[src^="/assets/"]').each((_, el) => imgs.push({ src: $(el).attr('src'), alt: $(el).attr('alt') || '' }));
  return imgs;
}

/** Plain Markdown rendition of the main content (for /page.md + llms-full.txt). */
function toMarkdown($, page) {
  const out = [`# ${page.h1}`, '', page.description, ''];
  const skip = '.locations-section, .location-links, .related-pages, .services-section .service-features, .cta-banner, .final-cta, .emergency-cta, .quick-cta, form, .map-section, style';
  const $c = cheerio.load($.html());
  $c(skip).remove();
  $c('h1').first().remove();
  const seen = new Set();
  $c('h2, h3, h4, p, li, tr').each((_, el) => {
    const tag = el.tagName.toLowerCase();
    const $el = $c(el);
    if (tag === 'p' && $el.closest('li').length) return;
    let text = tag === 'tr'
      ? '| ' + $el.find('th,td').map((i, c) => $c(c).text().replace(/\s+/g, ' ').trim()).get().join(' | ') + ' |'
      : $el.text().replace(/\s+/g, ' ').trim();
    if (!text || text.length < 2 || seen.has(text)) return;
    seen.add(text);
    if (tag === 'h2') out.push('', `## ${text}`, '');
    else if (tag === 'h3' || tag === 'h4') out.push('', `### ${text}`, '');
    else if (tag === 'li') out.push(`- ${text}`);
    else out.push(text, '');
  });
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

function load() {
  const pages = new Map();
  for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith('.json'))) {
    const page = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
    page.type = classify(page.path);
    // Stored date, not file mtime: deploys reset mtimes (Vercel reports 2018).
    page.lastmod = new Date(page.updatedAt || page.importedAt).toISOString();
    applyFixes(page);
    page.content = toWebp(page.content);
    deriveNames(page);
    const $ = cheerio.load(page.content, null, false);
    addImageDims($);
    page.content = $.html();
    page.images = collectImages($);
    // LCP candidate (hero background or first image) -> preloaded in <head>
    const bg = page.content.match(/url\(['"]?(\/assets\/images\/[^'")]+)['"]?\)/);
    page.heroImage = bg ? bg[1] : page.images[0] && page.images[0].src;
    if (bg && !page.images.some((i) => i.src === bg[1])) page.images.unshift({ src: bg[1], alt: page.h1 });
    page.markdown = toMarkdown($, page);
    pages.set(page.path, page);
  }
  return pages;
}

module.exports = { load, toWebp };
