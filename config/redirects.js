/**
 * 301 permanent redirects. Keys are lower-case paths without trailing slash.
 * Add old URLs here whenever a page is renamed or removed so link equity is
 * preserved and visitors never hit a 404.
 *
 * Generic rules (handled in lib/redirects.js, no entry needed):
 *   http -> https, www -> apex, trailing slash, UPPER-case, /index(.html),
 *   *.html / *.php extensions, duplicate slashes.
 */
module.exports = {
  // Common legacy / alternate slugs
  '/home': '/',
  '/index': '/',
  '/about-us': '/about',
  '/aboutus': '/about',
  '/contact-us': '/contact',
  '/contactus': '/contact',
  '/get-a-quote': '/contact#inquiry-form',
  '/quote': '/contact#inquiry-form',
  '/service': '/services',
  '/our-services': '/services',
  '/pricing': '/pest-control-charges-mumbai',
  '/price': '/pest-control-charges-mumbai',
  '/charges': '/pest-control-charges-mumbai',
  '/pest-control-charges': '/pest-control-charges-mumbai',
  '/pest-control-price-mumbai': '/pest-control-charges-mumbai',
  '/blog': '/pest-control-guides',
  '/guides': '/pest-control-guides',
  '/process-inquiry': '/contact#inquiry-form',
  '/sitemap.html': '/sitemap',

  // Service slug variants
  '/silver-fish-pest-control': '/silverfish-pest-control',
  '/silverfish-control': '/silverfish-pest-control',
  '/wood-borer-pest-control': '/wood-borer-control',
  '/woodborer-control': '/wood-borer-control',
  '/bed-bug-pest-control': '/bed-bugs-pest-control',
  '/bedbug-pest-control': '/bed-bugs-pest-control',
  '/bed-bug-treatment': '/bed-bugs-pest-control',
  '/cockroach-control': '/cockroach-pest-control',
  '/termite-control': '/termite-pest-control',
  '/anti-termite-treatment': '/termite-pest-control',
  '/rodent-control': '/rodent-pest-control',
  '/rat-control': '/rodent-pest-control',
  '/mosquito-control': '/mosquito-pest-control',
  '/ant-control': '/ant-pest-control',
  '/spider-control': '/spider-pest-control',
  '/fly-control': '/fly-pest-control',
  '/lizard-control': '/lizard-pest-control',
  '/honey-bee-removal': '/honey-bee-pest-control',
  '/bee-removal': '/honey-bee-pest-control',
  '/dog-tick-pest-control': '/dog-ticks-pest-control',
  '/tick-control': '/dog-ticks-pest-control',
  '/herbal-pest-control': '/eco-friendly-pest-control',
  '/exterminator': '/exterminator-pest-control',

  // Location slug variants / misspellings seen on the old site
  '/pest-control-dombivili': '/pest-control-dombivli',
  '/pest-control-tilwala': '/pest-control-titwala',
  '/pest-control-andheri-east': '/pest-control-andheri',
  '/pest-control-andheri-west': '/pest-control-andheri',
  '/pest-control-in-mumbai': '/pest-control-mumbai',
  '/pest-control-in-thane': '/pest-control-thane',
  '/pest-control-in-navi-mumbai': '/pest-control-navi-mumbai',
  '/pest-control-santa-cruz': '/pest-control-santacruz',
  '/pest-control-vileparle': '/pest-control-vile-parle',
  '/pest-control-mira-bhayandar': '/pest-control-mira-road',
  '/pest-control-koparkhairane': '/pest-control-kopar-khairane',
  '/pest-control-cbd-belapur': '/pest-control-belapur',
  '/pest-control-sakinaka-andheri': '/pest-control-sakinaka',
};
