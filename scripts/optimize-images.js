/**
 * Creates a compressed .webp next to every PNG/JPG in public/assets/images
 * (max 1400px wide). The server automatically serves the .webp version
 * wherever the content references the original file.
 *
 * Usage: npm run images
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const DIR = path.join(__dirname, '..', 'public', 'assets', 'images');

function walk(d) {
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]
  );
}

(async () => {
  let before = 0, after = 0;
  for (const file of walk(DIR).filter((f) => /\.(png|jpe?g)$/i.test(f))) {
    const out = file.replace(/\.(png|jpe?g)$/i, '.webp');
    before += fs.statSync(file).size;
    if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(file).mtimeMs) {
      await sharp(file).resize({ width: 1400, withoutEnlargement: true }).webp({ quality: 78 }).toFile(out);
    }
    after += fs.statSync(out).size;
  }
  console.log(`Images: ${(before / 1048576).toFixed(1)} MB -> ${(after / 1048576).toFixed(1)} MB webp`);

  // 1200x630 JPEG social-share (Open Graph) versions: small, universally supported.
  const OG = path.join(DIR, 'og');
  fs.mkdirSync(OG, { recursive: true });
  for (const file of walk(DIR).filter((f) => /\.(png|jpe?g)$/i.test(f) && !f.includes(`${path.sep}og${path.sep}`))) {
    const out = path.join(OG, path.basename(file).replace(/\.(png|jpe?g)$/i, '.jpg'));
    if (!fs.existsSync(out)) await sharp(file).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 80, mozjpeg: true }).toFile(out);
  }

  // App / PWA icons from the logo
  const logo = path.join(DIR, 'rps-logo-header.png');
  const PUB = path.join(__dirname, '..', 'public');
  const icon = (size, out) =>
    sharp(logo).resize(size, size, { fit: 'contain', background: '#ffffff' }).flatten({ background: '#ffffff' }).png().toFile(path.join(PUB, out));
  await icon(180, 'apple-touch-icon.png');
  await icon(192, 'icon-192.png');
  await icon(512, 'icon-512.png');
  console.log('OG images + app icons generated');
})();
