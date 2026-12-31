const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const net = require('net');
const express = require('express');
const nodemailer = require('nodemailer');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rps-'));
process.env.INQUIRY_FILE = path.join(dir, 'leads.jsonl');
const inquiry = require('../lib/inquiry');

const listen = (h) => new Promise((ok) => { const s = http.createServer(h).listen(0, '127.0.0.1', () => ok(s)); });
const url = (s) => `http://127.0.0.1:${s.address().port}/`;

let ip = 0;
async function submit(env, fields = {}) {
  for (const k of ['VERCEL', 'INQUIRY_WEBHOOK_URL', 'GMAIL_USER', 'GMAIL_APP_PASSWORD', 'INQUIRY_TO']) delete process.env[k];
  Object.assign(process.env, env);
  const app = express();
  app.set('trust proxy', true);
  app.post('/', express.urlencoded({ extended: false }), inquiry);
  const s = await listen(app);
  try {
    const r = await fetch(url(s), {
      method: 'POST', redirect: 'manual', headers: { 'x-forwarded-for': `10.0.0.${++ip}` },
      body: new URLSearchParams({ firstName: 'Test', phone: '+919000000000', message: '"><script>x</script>', ...fields }),
    });
    return { status: r.status, location: r.headers.get('location'), body: await r.text() };
  } finally { s.close(); }
}

test('disk host saves the lead', async () => {
  const r = await submit({});
  assert.equal(r.status, 303);
  assert.equal(r.location, '/thank-you');
  assert.equal(JSON.parse(fs.readFileSync(process.env.INQUIRY_FILE, 'utf8')).firstName, 'Test');
});

test('Vercel delivers through the webhook before responding', async () => {
  let got;
  const hook = await listen((q, s) => { let b = ''; q.on('data', (c) => (b += c)).on('end', () => { got = JSON.parse(b); s.end('ok'); }); });
  const r = await submit({ VERCEL: '1', INQUIRY_WEBHOOK_URL: url(hook) });
  hook.close();
  assert.equal(r.status, 303);
  assert.equal(got.phone, '+919000000000');
});

test('Vercel with no or failing webhook offers WhatsApp, not a false thank-you', async () => {
  const hook = await listen((q, s) => { s.statusCode = 500; s.end(); });
  for (const env of [{ VERCEL: '1' }, { VERCEL: '1', INQUIRY_WEBHOOK_URL: url(hook) }]) {
    const r = await submit(env);
    assert.equal(r.status, 503);
    assert.match(r.body, /wa\.me\/919920059059\?text=/);
    assert.doesNotMatch(r.body, /<script>/);
  }
  hook.close();
});

// Minimal SMTP server standing in for Gmail; records the conversation.
async function withSmtp(acceptLogin, fn) {
  const log = { auth: '', rcpt: '', data: '' };
  const s = net.createServer((c) => {
    let buf = '', inData = false;
    c.on('error', () => {});
    c.write('220 fake\r\n');
    c.on('data', (d) => {
      buf += d;
      for (let i; (i = buf.indexOf('\r\n')) >= 0;) {
        const l = buf.slice(0, i);
        buf = buf.slice(i + 2);
        if (inData) { if (l === '.') { inData = false; c.write('250 ok\r\n'); } else log.data += l + '\n'; }
        else if (/^EHLO/i.test(l)) c.write('250-fake\r\n250 AUTH PLAIN\r\n');
        else if (/^AUTH PLAIN/i.test(l)) { log.auth = Buffer.from(l.slice(11), 'base64').toString(); c.write(acceptLogin ? '235 ok\r\n' : '535 bad credentials\r\n'); }
        else if (/^DATA/i.test(l)) { inData = true; c.write('354 go\r\n'); }
        else if (/^QUIT/i.test(l)) c.end('221 bye\r\n');
        else { if (/^RCPT/i.test(l)) log.rcpt += l; c.write('250 ok\r\n'); }
      }
    });
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  const real = nodemailer.createTransport;
  nodemailer.createTransport = (o) => {
    log.host = o.host;
    return real.call(nodemailer, { ...o, host: '127.0.0.1', port: s.address().port, secure: false, ignoreTLS: true });
  };
  try { return await fn(log); } finally { nodemailer.createTransport = real; s.close(); }
}
const gmail = { VERCEL: '1', GMAIL_USER: 'sender@example.com', GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop', INQUIRY_TO: 'owner@example.com' };

test('enquiry is emailed to INQUIRY_TO with the customer as reply-to', () => withSmtp(true, async (log) => {
  const r = await submit(gmail, { email: 'customer@example.com', serviceType: 'termite' });
  assert.equal(r.status, 303);
  assert.equal(log.host, 'smtp.gmail.com');
  assert.equal(log.auth, '\0sender@example.com\0abcdefghijklmnop');
  assert.match(log.rcpt, /owner@example\.com/);
  assert.match(log.data, /Reply-To: customer@example\.com/i);
  assert.match(log.data, /Subject: New enquiry: Test - termite/);
  assert.match(log.data, /Phone: \+919000000000/);
}));

test('wrong app password offers WhatsApp, not a false thank-you', () => withSmtp(false, async () => {
  const r = await submit(gmail);
  assert.equal(r.status, 503);
  assert.match(r.body, /wa\.me/);
}));

test('invalid phone is rejected', async () => {
  assert.equal((await submit({}, { phone: 'x' })).status, 400);
});

test('lastmod ignores file mtimes', () => {
  const pages = require('../lib/pages').load();
  require('../lib/extra-pages').register(pages);
  const real = fs.statSync;
  fs.statSync = (...a) => Object.assign(real(...a), { mtime: new Date('2018-10-20') });
  try {
    for (const p of require('../lib/pages').load().values()) assert.ok(p.lastmod >= '2026-12', p.path);
  } finally { fs.statSync = real; }
  for (const p of pages.values()) assert.ok(p.lastmod >= '2026-12' && p.lastmod <= new Date().toISOString(), p.path);
});
