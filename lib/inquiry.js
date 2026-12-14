/**
 * POST /api/inquiry — replaces the old process-inquiry.php.
 * Validates input, drops spam (honeypot + timing), appends the lead to
 * data/inquiries.jsonl and optionally forwards it to INQUIRY_WEBHOOK_URL
 * (e.g. a Google Apps Script, Zapier, Make or CRM webhook).
 */
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'inquiries.jsonl');
const FIELDS = ['firstName', 'lastName', 'email', 'phone', 'address', 'propertyType', 'serviceType', 'pestType', 'urgency', 'message', 'contactPermission', 'page'];
const recent = new Map(); // simple per-IP rate limit

module.exports = async function inquiry(req, res) {
  const b = req.body || {};
  if (b.website) return res.redirect(303, '/thank-you'); // honeypot: bots fill hidden field

  const ip = req.ip;
  const now = Date.now();
  const hits = (recent.get(ip) || []).filter((t) => now - t < 10 * 60e3);
  if (hits.length >= 5) return res.status(429).send('Too many requests. Please call us instead.');
  recent.set(ip, [...hits, now]);

  const data = {};
  for (const f of FIELDS) data[f] = String(b[f] || '').trim().slice(0, f === 'message' ? 2000 : 200);
  const phoneOk = /^[+\d][\d\s-]{7,15}$/.test(data.phone);
  const emailOk = !data.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email);
  if (!data.firstName || !phoneOk || !emailOk) {
    return res.status(400).send('Please go back and enter your name and a valid phone number.');
  }

  const lead = { receivedAt: new Date().toISOString(), ip, userAgent: req.get('user-agent'), ...data };
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.appendFileSync(FILE, JSON.stringify(lead) + '\n');
  console.log('New inquiry:', data.firstName, data.phone, data.serviceType);

  if (process.env.INQUIRY_WEBHOOK_URL) {
    fetch(process.env.INQUIRY_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(lead),
    }).catch((e) => console.error('Webhook failed:', e.message));
  }
  res.redirect(303, '/thank-you');
};
