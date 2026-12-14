/**
 * Builds the <head> SEO data and one connected JSON-LD @graph per page.
 *
 *  SEO : unique title/description, canonical, robots, hreflang, OG/Twitter
 *  AEO : FAQPage, HowTo-friendly headings, BreadcrumbList, Service/Article
 *  VSO : Speakable (h1, intro, FAQ) for voice assistants, short Q&A answers
 *  GEO : stable @id entity graph (Organization = LocalBusiness), areaServed,
 *        knowsAbout, sameAs, plus Markdown alternates + llms.txt
 */
const site = require('../config/site');

const abs = (p) => site.baseUrl + (p.startsWith('/') ? p : '/' + p);
const ORG_ID = site.baseUrl + '/#organization';
const SITE_ID = site.baseUrl + '/#website';

function ogImageFor(page) {
  const src = page.ogImage || site.defaultImage;
  const base = src.split('/').pop().replace(/\.(png|jpe?g|webp)$/i, '.jpg');
  return abs('/assets/images/og/' + base);
}

function clamp(s, n) {
  s = (s || '').replace(/\s+/g, ' ').trim();
  return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
}

function breadcrumbs(page, pages) {
  const crumbs = [{ name: 'Home', path: '/' }];
  const add = (p, name) => crumbs.push({ path: p, name: name || (pages.get(p) && pages.get(p).shortName) || p });
  switch (page.type) {
    case 'service':
      add('/services', 'Services');
      break;
    case 'industry':
      add('/services', 'Services');
      add('/commercial-pest-control', 'Commercial Pest Control');
      break;
    case 'location':
    case 'hub':
      add('/service-areas', 'Service Areas');
      break;
    case 'guide':
      add('/pest-control-guides', 'Pest Control Guides');
      break;
  }
  if (page.path !== '/') add(page.path, page.breadcrumbName || page.shortName);
  return crumbs;
}

function localBusiness() {
  const a = site.address;
  return {
    '@type': ['LocalBusiness', 'HomeAndConstructionBusiness'],
    '@id': ORG_ID,
    name: site.name,
    legalName: site.legalName,
    alternateName: ['RPS Pest Control Mumbai', 'RPS Pest Control Services'],
    description: site.description,
    url: site.baseUrl + '/',
    logo: { '@type': 'ImageObject', url: abs(site.logo), width: 158, height: 160 },
    image: abs('/assets/images/og/banner-home-page.jpg'),
    telephone: site.phone,
    email: site.email,
    foundingDate: site.foundingDate,
    priceRange: site.priceRange,
    currenciesAccepted: 'INR',
    paymentAccepted: site.paymentAccepted,
    address: {
      '@type': 'PostalAddress',
      ...(a.streetAddress ? { streetAddress: a.streetAddress } : {}),
      addressLocality: a.addressLocality,
      addressRegion: a.addressRegion,
      postalCode: a.postalCode,
      addressCountry: a.addressCountry,
    },
    geo: { '@type': 'GeoCoordinates', latitude: site.geo.latitude, longitude: site.geo.longitude },
    openingHoursSpecification: site.hours.spec.map((h) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: h.days,
      opens: h.opens,
      closes: h.closes,
    })),
    areaServed: site.areaServed.map((n) => ({ '@type': 'City', name: n })),
    contactPoint: [
      {
        '@type': 'ContactPoint',
        telephone: site.phone,
        contactType: 'customer service',
        areaServed: 'IN',
        availableLanguage: site.languages,
        hoursAvailable: { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: '00:00', closes: '23:59' },
      },
    ],
    knowsAbout: [
      'Pest control', 'Cockroach control', 'Termite treatment', 'Anti-termite treatment', 'Rodent control',
      'Bed bug treatment', 'Mosquito control', 'Integrated pest management', 'Commercial pest control',
    ],
    sameAs: site.sameAs,
  };
}

function graph(page, pages) {
  const url = abs(page.path === '/' ? '/' : page.path);
  const crumbs = breadcrumbs(page, pages);
  const g = [];

  g.push({
    '@type': 'WebSite',
    '@id': SITE_ID,
    url: site.baseUrl + '/',
    name: site.name,
    inLanguage: site.lang,
    publisher: { '@id': ORG_ID },
  });
  g.push(localBusiness());

  const webPage = {
    '@type': page.type === 'contact' || page.path === '/contact' ? 'ContactPage' : page.path === '/about' ? 'AboutPage' : page.type === 'listing' ? 'CollectionPage' : 'WebPage',
    '@id': url + '#webpage',
    url,
    name: page.title,
    description: page.description,
    inLanguage: site.lang,
    isPartOf: { '@id': SITE_ID },
    about: { '@id': ORG_ID },
    breadcrumb: { '@id': url + '#breadcrumb' },
    primaryImageOfPage: { '@type': 'ImageObject', url: ogImageFor(page) },
    dateModified: page.lastmod,
    speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '.hero-subtitle', '.page-header p', '.speakable-summary', '.faq-item'] },
  };
  g.push(webPage);

  g.push({
    '@type': 'BreadcrumbList',
    '@id': url + '#breadcrumb',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: abs(c.path) })),
  });

  if (page.type === 'service' || page.type === 'industry') {
    g.push({
      '@type': 'Service',
      '@id': url + '#service',
      name: page.serviceName,
      serviceType: page.serviceName,
      description: page.description,
      url,
      image: ogImageFor(page),
      provider: { '@id': ORG_ID },
      areaServed: site.areaServed.map((n) => ({ '@type': 'City', name: n })),
      audience: page.type === 'industry' ? { '@type': 'BusinessAudience' } : undefined,
      offers: { '@type': 'Offer', priceCurrency: 'INR', availability: 'https://schema.org/InStock', url: abs('/contact#inquiry-form') },
    });
  }

  if (page.type === 'location' || page.type === 'hub') {
    g.push({
      '@type': 'Service',
      '@id': url + '#service',
      name: `Pest Control in ${page.area}`,
      serviceType: 'Pest Control',
      description: page.description,
      url,
      provider: { '@id': ORG_ID },
      areaServed: { '@type': 'Place', name: `${page.area}, ${page.geoPlacename && page.geoPlacename.includes(',') ? page.geoPlacename.split(',').pop().trim() : 'Maharashtra'}, India` },
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: `Pest control services in ${page.area}`,
        itemListElement: ['Cockroach Control', 'Termite Control', 'Bed Bug Treatment', 'Rodent Control', 'Mosquito Control', 'General Pest Control'].map((n) => ({
          '@type': 'Offer',
          itemOffered: { '@type': 'Service', name: `${n} in ${page.area}` },
        })),
      },
    });
  }

  if (page.type === 'guide') {
    g.push({
      '@type': 'Article',
      '@id': url + '#article',
      headline: clamp(page.h1, 110),
      description: page.description,
      image: ogImageFor(page),
      mainEntityOfPage: { '@id': url + '#webpage' },
      author: { '@id': ORG_ID },
      publisher: { '@id': ORG_ID },
      datePublished: page.datePublished || page.importedAt,
      dateModified: page.lastmod,
      inLanguage: site.lang,
    });
  }

  if (page.path === '/services') {
    const items = [...pages.values()].filter((p) => p.type === 'service');
    g.push({
      '@type': 'ItemList',
      name: 'Pest control services',
      itemListElement: items.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.serviceName, url: abs(p.path) })),
    });
  }

  if (page.faqs && page.faqs.length) {
    g.push({
      '@type': 'FAQPage',
      '@id': url + '#faq',
      mainEntity: page.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    });
  }

  return JSON.stringify({ '@context': 'https://schema.org', '@graph': g }).replace(/</g, '\\u003c');
}

function head(page, pages) {
  const canonical = abs(page.path === '/' ? '/' : page.path);
  return {
    title: clamp(page.title, 65),
    description: clamp(page.description, 160),
    canonical,
    robots: page.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    ogImage: ogImageFor(page),
    ogType: page.type === 'guide' ? 'article' : 'website',
    markdownUrl: page.noindex ? null : canonical.replace(/\/$/, '/index') + '.md',
    geoPlacename: page.geoPlacename || (page.area ? `${page.area}, Mumbai` : 'Mumbai'),
    jsonld: page.noJsonld ? null : graph(page, pages),
    breadcrumbs: page.path === '/' ? [] : breadcrumbs(page, pages),
  };
}

module.exports = { head, abs };
