// Keeps prices equal to the Charges page and PIN codes on the right area page.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'content', 'pages');
const pages = fs.readdirSync(DIR).map((f) => {
  const p = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
  const text = [p.title, p.description, p.content.replace(/<style[\s\S]*?<\/style>/g, ''), ...p.faqs.map((x) => x.q + ' ' + x.a)].join('\n');
  return { path: p.path, text };
});
const area = (s) => pages.find((p) => p.path === '/pest-control-' + s).text;

// Prices that contradicted /pest-control-charges-mumbai.
const OLD_AREA = /₹(1,500-2,500|1,200-2,000|3,500-8,000|3,000-6,000|2,000-4,000|999\b)/;
const OLD = {
  '/about': /₹(499|800|1500)\b/,
  '/services': /₹11,\d{3}/,
  '/general-pest-control': /₹(3,500|6,000|8,000)/,
  '/residential-pest-control': /₹(2,500|5,000|12,000)/,
  '/mosquito-pest-control': /₹(2,000|2,500|3,000|4,000|5,000|8,000|15,000)/,
  '/termite-pest-control': /₹(5,000|8,000|12,000|25,000|40,000|5-8)/,
};

test('old conflicting prices are gone', () => {
  for (const p of pages) {
    if (p.path === '/' || p.path.startsWith('/pest-control-')) assert.doesNotMatch(p.text, OLD_AREA, p.path);
    if (OLD[p.path]) assert.doesNotMatch(p.text, OLD[p.path], p.path);
  }
});

test('Airoli and Andheri PIN codes are not on other area pages', () => {
  for (const p of pages) {
    if (p.path !== '/pest-control-airoli') assert.doesNotMatch(p.text, /\b400708\b/, p.path);
    if (p.path !== '/pest-control-andheri') assert.doesNotMatch(p.text, /\b(400069|400093)\b/, p.path);
  }
});

test('corrected area pages show their own PIN code (India Post data)', () => {
  const pins = {
    asangaon: 421601, boisar: 401501, chinchpokli: 400011, 'chuna-bhatti': 400022, colaba: 400005, kamothe: 410206,
    karjat: 410201, lokhandwala: 400053, mahalaxmi: 400034, 'mumbai-airport': 400099, parel: 400012, rabale: 400701,
    sakinaka: 400072, sanpada: 400705, shahpur: 421601, ulwe: 410206, wadala: 400031, 'ghodbunder-road': 400607,
    kasara: 421602, 'masjid-bandar': 400003, turbhe: 400703, vashi: 400703,
  };
  for (const [slug, pin] of Object.entries(pins)) assert.ok(area(slug).includes(String(pin)), slug);
  assert.match(area('nalasopara'), /Nalasopara East \(Pin 401209\)/);
  assert.match(area('malad'), /400097 for Malad East, 400064 for Malad West/);
});

test('rewritten area pages have their own local text, not the copied template', () => {
  const slugs = ['asangaon', 'boisar', 'chinchpokli', 'chuna-bhatti', 'colaba', 'ghodbunder-road', 'kamothe', 'karjat', 'kasara',
    'lokhandwala', 'mahalaxmi', 'masjid-bandar', 'mumbai-airport', 'parel', 'rabale', 'sakinaka', 'sanpada', 'shahpur', 'ulwe', 'wadala',
    'borivali', 'kandivali', 'malad', 'goregaon', 'kurla', 'chembur', 'mulund', 'kalyan', 'mira-road', 'vashi',
    'dombivli', 'vile-parle', 'versova', 'airoli', 'nerul', 'virar', 'vasai', 'nalasopara', 'panvel', 'jogeshwari',
    'vikhroli', 'kanjurmarg', 'dahisar', 'matunga', 'worli', 'prabhadevi', 'mahim', 'ghansoli', 'kopar-khairane', 'seawoods',
    'byculla', 'nariman-point', 'cst', 'mumbai-central', 'marine-lines', 'govandi', 'mankhurd', 'vidyavihar', 'juinagar', 'kalamboli',
    'ambivali', 'khopoli', 'nahur', 'saphale', 'mumbra', 'pune', 'naigaon', 'palghar', 'thakurli', 'diva',
    'thane', 'navi-mumbai', 'bandra', 'powai', 'ghatkopar', 'dadar', 'santacruz', 'khar', 'juhu', 'bhandup',
    'mumbai', 'fort', 'churchgate', 'lower-parel', 'grant-road', 'charni-road', 'sion', 'kharghar', 'belapur', 'turbhe',
    'andheri', 'bhayandar', 'bhiwandi', 'kalwa', 'titwala', 'ulhasnagar', 'ambernath', 'badlapur', 'rasayani', 'roha'];
  const seen = new Set();
  for (const s of slugs) {
    const t = area(s);
    assert.doesNotMatch(t, /rapidly growing node|Sectors 1-20|JB Nagar/, s);
    const lead = t.match(/<p class="area-lead">([^<]+)/)[1];
    assert.ok(!seen.has(lead), s);
    seen.add(lead);
  }
});
