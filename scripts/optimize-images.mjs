import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const BRAND_ICON_SRC = path.resolve('src/assets/brand/app_launcher.png');
const HERO_SRC = path.resolve('public/images/hero-training-1280.webp');
const OUT_IMAGES = path.resolve('public/images');
const OUT_PUBLIC = path.resolve('public');

fs.mkdirSync(OUT_IMAGES, { recursive: true });

function buildIcoFromPng(pngBuffer, size = 32) {
  // Single-entry PNG-encoded ICO container (universally supported in modern & legacy browsers)
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = 1 (icon)
  header.writeUInt16LE(1, 4); // count = 1

  const entry = Buffer.alloc(16);
  entry.writeUInt8(size >= 256 ? 0 : size, 0);
  entry.writeUInt8(size >= 256 ? 0 : size, 1);
  entry.writeUInt8(0, 2);
  entry.writeUInt8(0, 3);
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(pngBuffer.length, 8);
  entry.writeUInt32LE(22, 12);

  return Buffer.concat([header, entry, pngBuffer]);
}

async function run() {
  if (!fs.existsSync(BRAND_ICON_SRC)) {
    throw new Error(`Missing copied app launcher icon at ${BRAND_ICON_SRC}`);
  }

  // 1. Verify existing responsive photography assets
  const requiredPhotos = [
    'hero-training-640.avif',
    'hero-training-640.webp',
    'hero-training-1280.avif',
    'hero-training-1280.webp',
    'intro-studio-640.avif',
    'intro-studio-640.webp',
    'intro-studio-1280.avif',
    'intro-studio-1280.webp',
    'download-backdrop-640.avif',
    'download-backdrop-640.webp',
    'download-backdrop-1280.avif',
    'download-backdrop-1280.webp',
  ];
  for (const file of requiredPhotos) {
    const target = path.join(OUT_IMAGES, file);
    if (!fs.existsSync(target)) {
      throw new Error(`Missing responsive photo asset: ${target}`);
    }
  }

  // Ensure 800w intermediate hero image exists for crisp mobile DPR delivery
  await sharp(HERO_SRC)
    .resize(800, 450, { fit: 'cover', position: 'center' })
    .avif({ quality: 58, effort: 4 })
    .toFile(path.join(OUT_IMAGES, 'hero-training-800.avif'));
  await sharp(HERO_SRC)
    .resize(800, 450, { fit: 'cover', position: 'center' })
    .webp({ quality: 82 })
    .toFile(path.join(OUT_IMAGES, 'hero-training-800.webp'));

  // 2. Generate favicon PNGs, ICO, Apple Touch Icon & PWA Icons directly from official FitMate app_launcher.png
  const iconBase = sharp(BRAND_ICON_SRC);

  await iconBase.clone().resize(16, 16).png({ compressionLevel: 9 }).toFile(path.join(OUT_PUBLIC, 'favicon-16x16.png'));
  const png32 = await iconBase.clone().resize(32, 32).png({ compressionLevel: 9 }).toBuffer();
  fs.writeFileSync(path.join(OUT_PUBLIC, 'favicon-32x32.png'), png32);
  fs.writeFileSync(path.join(OUT_PUBLIC, 'favicon.ico'), buildIcoFromPng(png32, 32));
  await iconBase.clone().resize(48, 48).png({ compressionLevel: 9 }).toFile(path.join(OUT_PUBLIC, 'favicon-48x48.png'));

  // Rounded squircle icon variants for web UI & PWA
  const roundedMask = (size, radius) =>
    Buffer.from(
      `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg"><rect width="${size}" height="${size}" rx="${radius}" fill="#ffffff"/></svg>`
    );

  // Full-bleed square for apple-touch-icon (iOS applies native squircle mask)
  await iconBase.clone().resize(180, 180).flatten({ background: '#789CEB' }).png({ compressionLevel: 9 }).toFile(path.join(OUT_PUBLIC, 'apple-touch-icon.png'));

  // PWA icons
  await iconBase.clone().resize(192, 192).png({ compressionLevel: 9 }).toFile(path.join(OUT_PUBLIC, 'icon-192.png'));
  await iconBase.clone().resize(512, 512).png({ compressionLevel: 9 }).toFile(path.join(OUT_PUBLIC, 'icon-512.png'));

  // Maskable 512 icon with safe 14% padding over app's periwinkle gradient tone
  const paddedIcon380 = await iconBase.clone().resize(380, 380).toBuffer();
  await sharp({
    create: {
      width: 512,
      height: 512,
      channels: 4,
      background: '#8AB0FF',
    },
  })
    .composite([{ input: paddedIcon380, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT_PUBLIC, 'icon-maskable-512.png'));

  // Compact UI brand icons (WebP + PNG fallback) for navbar/footer/cards
  for (const size of [64, 128]) {
    const radius = Math.round(size * 0.24);
    const squircle = await iconBase
      .clone()
      .resize(size, size)
      .composite([{ input: roundedMask(size, radius), blend: 'dest-in' }])
      .png()
      .toBuffer();

    await sharp(squircle).webp({ quality: 90 }).toFile(path.join(OUT_IMAGES, `brand-icon-${size}.webp`));
    await sharp(squircle).avif({ quality: 75 }).toFile(path.join(OUT_IMAGES, `brand-icon-${size}.avif`));
    if (size === 128) {
      fs.writeFileSync(path.join(OUT_IMAGES, 'brand-icon-128.png'), squircle);
    }
  }

  console.log('Generated favicons, Apple touch icon, PWA icons, and crisp brand-icon assets from app_launcher.png');

  // 3. Generate Open Graph & Twitter share image (1200x630) featuring the real FitMate app icon
  const badge72 = await iconBase
    .clone()
    .resize(72, 72)
    .composite([{ input: roundedMask(72, 18), blend: 'dest-in' }])
    .png()
    .toBuffer();

  const ogOverlaySvg = Buffer.from(`
    <svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="scrim" x1="0" y1="0" x2="1200" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#0E0E11" stop-opacity="0.97"/>
          <stop offset="0.54" stop-color="#0E0E11" stop-opacity="0.90"/>
          <stop offset="1" stop-color="#0E0E11" stop-opacity="0.38"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="630" fill="url(#scrim)"/>
      <text x="166" y="132" fill="#FFFFFF" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="36" font-weight="800" letter-spacing="-0.8">FitMate</text>
      <text x="72" y="248" fill="#FFFFFF" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="56" font-weight="800" letter-spacing="-1.2">Run Your Gym Smarter.</text>
      <text x="72" y="318" fill="#A3C0FF" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="56" font-weight="800" letter-spacing="-1.2">Train Better Together.</text>
      <text x="72" y="388" fill="#D4D4D8" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="24" font-weight="400">QR attendance, membership plans, gym chat &amp; BMI tracking.</text>
      <text x="72" y="424" fill="#D4D4D8" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="24" font-weight="400">Built for iOS and Android.</text>
      <rect x="72" y="476" width="320" height="48" rx="24" fill="#18181B" stroke="#39FF14" stroke-opacity="0.55" stroke-width="1.5"/>
      <circle cx="102" cy="500" r="6" fill="#39FF14"/>
      <text x="120" y="506" fill="#FFFFFF" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="16" font-weight="700" letter-spacing="0.8">FREE FOR MEMBERS</text>
      <rect x="408" y="476" width="334" height="48" rx="24" fill="#18181B" stroke="#A3C0FF" stroke-opacity="0.45" stroke-width="1.5"/>
      <text x="575" y="506" text-anchor="middle" fill="#A3C0FF" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="16" font-weight="700" letter-spacing="0.8">SIMPLE PLAN FOR GYMS</text>
    </svg>
  `);

  const ogPipeline = sharp(HERO_SRC)
    .resize(1200, 630, { fit: 'cover', position: 'right' })
    .composite([
      { input: ogOverlaySvg, top: 0, left: 0 },
      { input: badge72, top: 82, left: 72 },
    ]);

  await ogPipeline.clone().jpeg({ quality: 88, mozjpeg: true }).toFile(path.join(OUT_IMAGES, 'og-fitmate.jpg'));
  await ogPipeline.clone().webp({ quality: 88 }).toFile(path.join(OUT_IMAGES, 'og-fitmate.webp'));

  console.log('Generated og-fitmate.jpg & og-fitmate.webp (1200x630)');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
