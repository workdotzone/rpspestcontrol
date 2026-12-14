/**
 * Content corrections applied on top of the imported pages at load time, so a
 * fresh `npm run import` keeps them. Each fix fixes a real defect found on the
 * old site (wrong map, template placeholders, broken images, legacy form).
 */
const site = require('../config/site');

const global = [
  // Two images that 404 on the old site -> existing service images.
  ['/assets/images/eco-friendly-service.jpg', '/assets/images/services/eco-friendly-pest-control.jpg'],
  ['/assets/images/exterminator-service.jpg', '/assets/images/services/exterminator-pest-control.jpg'],
  // Typos in location labels
  ['Pest Control In Dombivili', 'Pest Control In Dombivli'],
  ['Pest Control In Tilwala', 'Pest Control In Titwala'],
];

const perPage = {
  '/contact': [
    // Template placeholder address
    [
      /<address class="contact-link">123 Main Street<br>City, State 12345<\/address>\s*<span class="contact-hours">Mon-Fri: 8AM - 5PM<\/span>/,
      `<address class="contact-link">Mumbai, Navi Mumbai &amp; Thane<br>Maharashtra, India</address>\n<span class="contact-hours">Doorstep service — we come to you</span>`,
    ],
    ['Come to our office', 'Areas we serve'],
    ['<h3>Visit Us</h3>', '<h3>Service Area</h3>'],
    ['Mon-Fri: 8AM - 6PM<br>24/7 Emergency Service', 'Mon–Sat: 8AM – 8PM<br>24/7 Emergency Service'],
    // US template FAQ answers
    [
      'We accept cash, checks, all major credit cards, and offer flexible financing options for larger projects.',
      'We accept cash, UPI and bank transfer. Commercial and annual maintenance contracts can be invoiced with GST.',
    ],
    [
      'We serve the entire metropolitan area and surrounding communities. Contact us to confirm we service your location.',
      'We serve Mumbai, Navi Mumbai, Thane, Mira-Bhayandar, Vasai-Virar, Kalyan-Dombivli and nearby areas. <a href="/service-areas">See all service areas</a> or call to confirm your locality.',
    ],
    ['<option value="wildlife">Wildlife Control</option>', '<option value="cockroach">Cockroach Control</option>\n<option value="bedbug">Bed Bug Treatment</option>'],
    // Form posts to the Node handler instead of the old PHP script
    ['action="/process-inquiry.php"', 'action="/api/inquiry"'],
    // Honeypot anti-spam field (hidden from humans)
    [
      '<button type="submit" class="btn btn-primary btn-lg">',
      '<div class="hp-field" aria-hidden="true"><label for="website">Website</label><input type="text" id="website" name="website" tabindex="-1" autocomplete="off"></div>\n<button type="submit" class="btn btn-primary btn-lg">',
    ],
    // Autocomplete hints = faster mobile form filling
    ['id="firstName" required=""', 'id="firstName" autocomplete="given-name" required=""'],
    ['id="lastName" required=""', 'id="lastName" autocomplete="family-name" required=""'],
    ['id="email" required=""', 'id="email" autocomplete="email" required=""'],
    ['id="phone" required=""', 'id="phone" autocomplete="tel" inputmode="tel" required=""'],
    ['id="address" required=""', 'id="address" autocomplete="street-address" required=""'],
    // Map pointed at the Empire State Building, New York
    [/<iframe src="https:\/\/www\.google\.com\/maps\/embed\?[^"]*"/, '<iframe title="RPS Pest Control service area - Mumbai" src="https://www.google.com/maps?q=Mumbai,+Maharashtra,+India&amp;z=10&amp;output=embed"'],
  ],
};

function applyFixes(page) {
  let c = page.content;
  for (const [a, b] of global) c = c.split(a).join(b);
  for (const [a, b] of perPage[page.path] || []) c = typeof a === 'string' ? c.split(a).join(b) : c.replace(a, b);
  // FAQ answers extracted for schema must match the visible (fixed) text.
  page.faqs = (page.faqs || []).map((f) => {
    let a = f.a;
    for (const [x, y] of perPage[page.path] || []) if (typeof x === 'string') a = a.split(x).join(y.replace(/<[^>]+>/g, ''));
    return { q: f.q, a };
  });
  page.content = c;
  return page;
}

module.exports = { applyFixes, site };
