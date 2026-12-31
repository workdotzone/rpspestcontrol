/**
 * Pages that did not exist on the old site but strengthen SEO:
 *  /service-areas  hub that links every location page (shallow crawl depth)
 *  /sitemap        human-readable HTML sitemap
 *  /thank-you      form confirmation (noindex)
 *  /404            not-found template (noindex, served with status 404)
 */
const site = require('../config/site');

const REGIONS = [
  ['South Mumbai', ['colaba', 'fort', 'cst', 'churchgate', 'nariman-point', 'marine-lines', 'charni-road', 'grant-road', 'masjid-bandar', 'byculla', 'mumbai-central', 'mahalaxmi', 'chinchpokli', 'lower-parel', 'parel', 'worli', 'prabhadevi']],
  ['Western Suburbs', ['dadar', 'matunga', 'mahim', 'bandra', 'khar', 'santacruz', 'vile-parle', 'juhu', 'mumbai-airport', 'andheri', 'lokhandwala', 'versova', 'sakinaka', 'jogeshwari', 'goregaon', 'malad', 'kandivali', 'borivali', 'dahisar']],
  ['Central & Harbour Suburbs', ['sion', 'wadala', 'kurla', 'chembur', 'chuna-bhatti', 'govandi', 'mankhurd', 'ghatkopar', 'vidyavihar', 'vikhroli', 'kanjurmarg', 'powai', 'bhandup', 'nahur', 'mulund']],
  ['Thane & Kalyan-Dombivli', ['thane', 'ghodbunder-road', 'kalwa', 'mumbra', 'diva', 'dombivli', 'thakurli', 'kalyan', 'ulhasnagar', 'ambernath', 'badlapur', 'titwala', 'ambivali', 'bhiwandi', 'shahpur', 'asangaon', 'kasara', 'karjat', 'khopoli']],
  ['Navi Mumbai & Raigad', ['navi-mumbai', 'airoli', 'rabale', 'ghansoli', 'kopar-khairane', 'turbhe', 'vashi', 'sanpada', 'juinagar', 'nerul', 'seawoods', 'belapur', 'kharghar', 'kamothe', 'kalamboli', 'panvel', 'ulwe', 'rasayani', 'roha']],
  ['Mira-Bhayandar, Vasai-Virar & Palghar', ['mira-road', 'bhayandar', 'naigaon', 'vasai', 'nalasopara', 'virar', 'saphale', 'palghar', 'boisar']],
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function header(h1, sub) {
  return `<section class="page-header"><div class="container"><h1>${esc(h1)}</h1><p class="speakable-summary">${sub}</p></div></section>`;
}

function linkList(items) {
  return `<ul class="sitemap-list">${items.map((p) => `<li><a href="${p.path}">${esc(p.label)}</a></li>`).join('')}</ul>`;
}

function serviceAreas(pages) {
  const used = new Set();
  let html = header(
    'Pest Control Service Areas in Mumbai, Navi Mumbai & Thane',
    `RPS Pest Control provides doorstep pest control in ${[...pages.values()].filter((p) => p.type === 'location' || p.type === 'hub').length}+ localities across Mumbai, Navi Mumbai, Thane, Kalyan-Dombivli, Vasai-Virar and Palghar. Choose your area below or call <a href="tel:${site.phoneE164}">${site.phone}</a> to confirm a same-day slot.`
  );
  html += '<section class="sitemap-section"><div class="container">';
  html += `<p><strong>Main city pages:</strong> <a href="/pest-control-mumbai">Pest Control in Mumbai</a> · <a href="/pest-control-navi-mumbai">Pest Control in Navi Mumbai</a> · <a href="/pest-control-thane">Pest Control in Thane</a></p>`;
  for (const [region, slugs] of REGIONS) {
    const items = slugs
      .map((s) => pages.get('/pest-control-' + s))
      .filter(Boolean)
      .map((p) => (used.add(p.path), { path: p.path, label: `Pest Control in ${p.area}` }));
    if (items.length) html += `<h2>${region}</h2>` + linkList(items);
  }
  const rest = [...pages.values()].filter((p) => (p.type === 'location' || p.type === 'hub') && !used.has(p.path));
  if (rest.length) html += '<h2>Other Areas</h2>' + linkList(rest.map((p) => ({ path: p.path, label: `Pest Control in ${p.area}` })));
  html += '</div></section>';
  return html;
}

function htmlSitemap(pages) {
  const by = (t) => [...pages.values()].filter((p) => p.type === t && !p.noindex).sort((a, b) => a.shortName.localeCompare(b.shortName));
  let html = header('Sitemap', 'Every page on the RPS Pest Control website, grouped by topic.');
  html += '<section class="sitemap-section"><div class="container">';
  html += '<h2>Main Pages</h2>' + linkList([['/', 'Home'], ['/about', 'About Us'], ['/services', 'All Services'], ['/pest-control-charges-mumbai', 'Pest Control Charges in Mumbai'], ['/service-areas', 'Service Areas'], ['/pest-control-guides', 'Pest Control Guides'], ['/contact', 'Contact & Free Quote']].map(([path, label]) => ({ path, label })));
  html += '<h2>Pest Control Services</h2>' + linkList(by('service').map((p) => ({ path: p.path, label: p.serviceName })));
  html += '<h2>Commercial &amp; Industry</h2>' + linkList(by('industry').map((p) => ({ path: p.path, label: p.serviceName })));
  html += '<h2>Guides</h2>' + linkList(by('guide').map((p) => ({ path: p.path, label: p.h1 })));
  html += '<h2>Service Areas</h2>' + linkList([...by('hub'), ...by('location')].map((p) => ({ path: p.path, label: `Pest Control in ${p.area}` })));
  html += '<h2>For AI assistants</h2>' + linkList([{ path: '/llms.txt', label: 'llms.txt' }, { path: '/llms-full.txt', label: 'llms-full.txt (full content)' }, { path: '/sitemap.xml', label: 'XML Sitemap' }]);
  html += '</div></section>';
  return html;
}

function register(pages) {
  // These pages list the others, so they change when the newest page does.
  const now = [...pages.values()].reduce((m, p) => (p.lastmod > m ? p.lastmod : m), '');
  const base = { lastmod: now, faqs: [], images: [], importedAt: now };

  pages.set('/service-areas', {
    ...base, path: '/service-areas', type: 'listing',
    title: 'Pest Control Service Areas | Mumbai, Navi Mumbai & Thane | RPS',
    description: 'Find RPS Pest Control in your locality — 100+ areas across Mumbai, Navi Mumbai, Thane, Kalyan-Dombivli, Vasai-Virar and Palghar. Same-day service. Call +91-9920059059.',
    h1: 'Pest Control Service Areas', shortName: 'Service Areas',
    content: serviceAreas(pages),
  });
  pages.set('/sitemap', {
    ...base, path: '/sitemap', type: 'listing',
    title: 'Sitemap | RPS Pest Control Mumbai',
    description: 'All pages on the RPS Pest Control website: services, commercial pest control, service areas across Mumbai, Navi Mumbai and Thane, guides and pricing.',
    h1: 'Sitemap', shortName: 'Sitemap',
    content: htmlSitemap(pages),
  });
  pages.set('/thank-you', {
    ...base, path: '/thank-you', type: 'system', noindex: true,
    title: 'Thank You | RPS Pest Control', description: 'Your enquiry has been received.', h1: 'Thank You', shortName: 'Thank You',
    content: header('Thank you — we have received your enquiry', `Our team will call you shortly to schedule your free inspection. For urgent help call <a href="tel:${site.phoneE164}">${site.phone}</a> or <a href="https://wa.me/${site.whatsapp}" rel="noopener">WhatsApp us</a>.`) +
      '<section class="sitemap-section"><div class="container"><p><a class="btn btn-primary" href="/">Back to home</a> <a class="btn btn-secondary" href="/services">Browse services</a></p></div></section>',
  });
  pages.set('/404', {
    ...base, path: '/404', type: 'system', noindex: true,
    title: 'Page Not Found | RPS Pest Control', description: 'The page you are looking for does not exist.', h1: 'Page not found', shortName: 'Not Found',
    content: header('Sorry, this page could not be found', `It may have moved. Try one of these pages, or call <a href="tel:${site.phoneE164}">${site.phone}</a>.`) +
      '<section class="sitemap-section"><div class="container">' +
      linkList([['/', 'Home'], ['/services', 'All pest control services'], ['/service-areas', 'Service areas'], ['/pest-control-charges-mumbai', 'Pest control charges'], ['/contact', 'Contact us']].map(([path, label]) => ({ path, label }))) +
      '</div></section>',
  });
  for (const p of ['/service-areas', '/sitemap', '/thank-you', '/404']) {
    const page = pages.get(p);
    page.breadcrumbName = page.shortName;
    page.markdown = `# ${page.h1}\n\n${page.description}\n`;
  }
}

module.exports = { register };
