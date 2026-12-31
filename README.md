# RPS Pest Control — Node.js website

The rpspestcontrol.com site, rebuilt on Node.js + Express. Every page is rendered on the
server, so Google, Bing and AI assistants see the full content on the first request.

## Run

```powershell
npm install
npm start          # http://localhost:3000
npm run check      # SEO audit of every page (run while the server is up)
```

Copy `.env.example` to `.env` for production settings (GA4, Search Console verification, lead webhook).

## Structure

| Path | What it is |
|---|---|
| `config/site.js` | Business name, phone, email, hours, area. Change it here and it updates everywhere, including the schema |
| `config/redirects.js` | 301 redirect map for old and alternate URLs |
| `content/pages/*.json` | Page content for all 136 pages imported from the live site. Edit the `content`, `title` and `description` fields |
| `lib/fixes.js` | Corrections to the imported content (wrong map, placeholder address, broken images…) |
| `lib/seo.js` | Meta tags and the JSON-LD @graph for each page |
| `lib/discovery.js` | sitemap.xml, robots.txt, llms.txt, llms-full.txt, `.md` pages, web manifest |
| `lib/extra-pages.js` | New pages: `/service-areas`, `/sitemap`, `/thank-you`, `/404` |
| `lib/inquiry.js` | Contact form handler. Leads go to Gmail, to the optional webhook, and to `data/inquiries.jsonl` on hosts with a disk (not Vercel) |
| `views/` | EJS layout: head, header, breadcrumbs, footer |

### Contact form leads (required on Vercel)
Vercel cannot save files, so enquiries are emailed through Gmail. Until this is set up, visitors
are asked to send their details by WhatsApp instead.

1. Turn on 2-Step Verification for the Gmail account, then create an app password at
   <https://myaccount.google.com/apppasswords>.
2. In Vercel, open **Settings > Environment Variables** and add `GMAIL_USER` (the Gmail address),
   `GMAIL_APP_PASSWORD` (the 16 letters) and `INQUIRY_TO` (who receives enquiries).
3. Redeploy, then send a test enquiry. Never put the password in the code or on GitHub.

Changing the Google account password cancels its app passwords, so create a new one afterwards.

**Optional: also save leads in a Google Sheet**

1. In a new Google Sheet, open **Extensions > Apps Script** and paste:

```js
function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  const cols = ['receivedAt', 'firstName', 'lastName', 'phone', 'email', 'address', 'propertyType', 'serviceType', 'pestType', 'urgency', 'message'];
  // The leading ' keeps values such as +91... as text, not formulas.
  SpreadsheetApp.getActiveSpreadsheet().getSheets()[0].appendRow(cols.map((c) => "'" + (d[c] || '')));
  return ContentService.createTextOutput('ok');
}
```

2. **Deploy > New deployment > Web app**. Execute as: Me. Who has access: Anyone. Copy the `/exec` URL and keep it private.
3. In Vercel, add it under **Settings > Environment Variables** as `INQUIRY_WEBHOOK_URL`, then redeploy.

### Updating a page
After editing a page's JSON, set `"updatedAt": "YYYY-MM-DD"` in it. The sitemap and schema use that date.

### Adding a page
Add `content/pages/<slug>.json` with `path`, `title`, `description`, `h1`, `content` and optionally `faqs`.
The server classifies it from the URL pattern. It then shows up in the sitemap, llms.txt, schema and breadcrumbs.

## SEO / AEO / VSO / GEO features

- **Technical SEO**: one H1 per page, a unique title and description, a self-referencing canonical, a `Link: rel=canonical` header, hreflang `en-IN` and x-default, and robots meta. A real 404 status with noindex. gzip, long-term caching for static files, security headers (CSP, HSTS).
- **Redirects**: one-hop 301s for http→https, www→apex, upper case→lower case, trailing slashes, `.html` and `.php` endings, `/index`, double slashes, and the legacy slug map.
- **Sitemaps**: a sitemap index split into pages, services and locations, with `lastmod` and image entries. There is also an HTML `/sitemap` and a `/service-areas` hub, so every area page sits 2 clicks from home.
- **Structured data**: a connected `@graph` with WebSite, LocalBusiness (NAP, geo, hours, areaServed, sameAs), WebPage, BreadcrumbList, Service and OfferCatalog per area, Article for guides, FAQPage and ItemList.
- **AEO / VSO (answer engines, voice)**: FAQPage built from the visible FAQs, `speakable` selectors (H1, intro, FAQ), and short conversational answers.
- **GEO (AI search)**: `/llms.txt`, `/llms-full.txt`, a Markdown copy of every page (`/about.md`, `/index.md`…) linked with `rel=alternate`, robots.txt rules that let GPTBot, ClaudeBot, PerplexityBot, Google-Extended and others crawl, and NAP that matches everywhere.
- **App / PWA**: a web manifest with icons, shortcuts and apple-touch-icon, so the site can be installed to the home screen.
- **Performance**: images converted to WebP (30.8 MB → 2.6 MB), the hero image preloaded, lazy images, the 1.8 MB React bundle replaced by a 2 KB script, and the icon font loaded without blocking.

## Deploy
Any Node 22+ host works: VPS + PM2 + Nginx, Render, Railway, or Hostinger/cPanel "Node.js App".

```powershell
npm ci --omit=dev
$env:NODE_ENV="production"; npm start
```

Behind Nginx/Cloudflare, forward `X-Forwarded-Proto` so the http→https redirect works.
After launch, submit `https://rpspestcontrol.com/sitemap.xml` in Google Search Console and Bing Webmaster Tools.

`npm run import` re-pulls content from the old live site (overwrites `content/pages`).
`npm run images` rebuilds the WebP, OG and app icons (needs the `sharp` dev dependency).
