/**
 * POST /api/inquiry — replaces the old process-inquiry.php.
 * Validates input, drops spam (honeypot + rate limit), then delivers the lead to
 *   - email, through Gmail (GMAIL_USER + GMAIL_APP_PASSWORD, sent to INQUIRY_TO), and/or
 *   - INQUIRY_WEBHOOK_URL (Google Apps Script, Zapier, Make, CRM...), and/or
 *   - data/inquiries.jsonl, on hosts with a persistent disk (not Vercel).
 * The visitor only sees /thank-you if at least one of them accepted it.
 * Otherwise they get a page to send the same details by WhatsApp or phone.
 */
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');

const site = require('../config/site');

const FILE = process.env.INQUIRY_FILE || path.join(__dirname, '..', 'data', 'inquiries.jsonl');
const FIELDS = ['firstName', 'lastName', 'email', 'phone', 'address', 'propertyType', 'serviceType', 'pestType', 'urgency', 'message', 'contactPermission', 'page'];
const recent = new Map(); // simple per-IP rate limit

const mailReady = () => Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);

async function sendEmail(d) {
  const user = process.env.GMAIL_USER.trim();
  const when = new Date(d.receivedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  const rows = [
    ['Name', `${d.firstName} ${d.lastName}`.trim()], ['Phone', d.phone], ['Email', d.email], ['Address', d.address],
    ['Property type', d.propertyType], ['Service', d.serviceType], ['Pest', d.pestType], ['Urgency', d.urgency],
    ['Details', d.message], ['Received', when],
  ].filter(([, v]) => v);
  const transport = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    // Google shows app passwords in groups of four; the spaces are not part of it.
    auth: { user, pass: process.env.GMAIL_APP_PASSWORD.replace(/\s+/g, '') },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 8000,
  });
  await transport.sendMail({
    from: { name: `${site.name} Website`, address: user },
    to: process.env.INQUIRY_TO || user,
    replyTo: d.email || undefined,
    subject: `New enquiry: ${d.firstName} ${d.lastName} - ${d.serviceType || 'pest control'}`.replace(/\s+/g, ' '),
    text: rows.map(([k, v]) => `${k}: ${v}`).join('\n'),
  });
}

async function sendWebhook(url, lead) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(lead),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`webhook returned ${r.status}`);
  // Apps Script reports script errors and login pages as HTTP 200 + HTML.
  if (new URL(url).hostname === 'script.google.com' && /text\/html/.test(r.headers.get('content-type') || '')) {
    throw new Error('Google Apps Script returned an HTML error or login page');
  }
}

function saveFile(lead) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.appendFileSync(FILE, JSON.stringify(lead) + '\n');
}

function fallbackPage(d) {
  const text = [
    'Hi RPS Pest Control, I need a pest control quote.',
    `Name: ${d.firstName} ${d.lastName}`.trim(),
    `Phone: ${d.phone}`,
    d.address && `Address: ${d.address}`,
    d.serviceType && `Service: ${d.serviceType}`,
    d.pestType && `Pest: ${d.pestType}`,
    d.urgency && `Urgency: ${d.urgency}`,
    d.message && `Details: ${d.message}`,
  ].filter(Boolean).join('\n');
  const btn = 'display:block;margin:12px 0;padding:14px;border-radius:8px;color:#fff;text-decoration:none;text-align:center;font-weight:700;background:';
  return `<!DOCTYPE html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Please send your enquiry by WhatsApp | ${site.name}</title></head>
<body style="font-family:sans-serif;max-width:480px;margin:48px auto;padding:0 20px;line-height:1.6">
<h1 style="font-size:1.5rem">We could not send your enquiry</h1>
<p>Sorry, the form is not working right now. Send the same details by WhatsApp (already filled in) or call us.</p>
<a style="${btn}#0b7a5b" href="https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}">Send by WhatsApp</a>
<a style="${btn}#8B1538" href="tel:${site.phoneE164}">Call ${site.phone}</a>
</body></html>`;
}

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
  const jobs = [];
  if (mailReady()) jobs.push(sendEmail(lead));
  if (process.env.INQUIRY_WEBHOOK_URL) jobs.push(sendWebhook(process.env.INQUIRY_WEBHOOK_URL, lead));
  // Vercel's disk is read-only, so a file there can never hold a lead.
  if (!process.env.VERCEL) jobs.push((async () => saveFile(lead))());

  // Await delivery: serverless hosts may stop the function once we respond.
  const results = await Promise.allSettled(jobs);
  for (const r of results) if (r.status === 'rejected') console.error('Inquiry delivery failed:', r.reason.message);

  res.set('Cache-Control', 'no-store');
  if (results.some((r) => r.status === 'fulfilled')) return res.redirect(303, '/thank-you');
  if (!jobs.length) console.error('Inquiry not delivered: set GMAIL_USER and GMAIL_APP_PASSWORD');
  res.status(503).send(fallbackPage(data));
};
