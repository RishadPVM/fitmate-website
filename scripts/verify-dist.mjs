import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('dist');
const pages = [
  'index.html',
  'for-gyms/index.html',
  'for-members/index.html',
  'bmi-calculator/index.html',
  'faq/index.html',
  'privacy/index.html',
  'terms/index.html',
];

let hasError = false;

function luminance(hex) {
  const clean = hex.replace('#', '');
  const nums = [0, 2, 4].map((i) => {
    const c = parseInt(clean.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * nums[0] + 0.7152 * nums[1] + 0.0722 * nums[2];
}

function contrastRatio(hex1, hex2) {
  const l1 = luminance(hex1);
  const l2 = luminance(hex2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

console.log('=== WCAG Contrast Checks ===');
const checks = [
  ['#FFFFFF', '#0E0E11', 'Primary Text on Primary BG'],
  ['#D4D4D8', '#0E0E11', 'Secondary Text on Primary BG'],
  ['#D4D4D8', '#18181B', 'Secondary Text on Card BG'],
  ['#A1A1AA', '#18181B', 'Muted Text on Card BG'],
  ['#A3C0FF', '#0E0E11', 'Primary Accent on Primary BG'],
  ['#0E0E11', '#A3C0FF', 'Button Text on Primary Accent'],
  ['#39FF14', '#18181B', 'Lime Accent on Card BG'],
  ['#0E0E11', '#39FF14', 'Dark Text on Lime Button'],
];
for (const [fg, bg, label] of checks) {
  const ratio = contrastRatio(fg, bg);
  console.log(`${label}: ${ratio.toFixed(2)}:1 (${ratio >= 4.5 ? 'AA PASS' : 'FAIL < 4.5'})`);
  if (ratio < 4.5) hasError = true;
}

const validRoutes = new Set(['/', '/for-gyms/', '/for-members/', '/bmi-calculator/', '/faq/', '/privacy/', '/terms/']);

for (const page of pages) {
  const fullPath = path.join(distDir, page);
  if (!fs.existsSync(fullPath)) {
    console.error(`MISSING PAGE: ${page}`);
    hasError = true;
    continue;
  }

  const html = fs.readFileSync(fullPath, 'utf8');
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/);
  const descMatch = html.match(/<meta name="description" content="([^"]*)"/);
  const canonMatch = html.match(/<link rel="canonical" href="([^"]*)"/);
  const h1Count = (html.match(/<h1\b/g) || []).length;
  const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];

  console.log(`\n=== ${page} ===`);
  console.log('Title:', titleMatch?.[1], `(${titleMatch?.[1]?.length ?? 0} chars)`);
  console.log('Meta description length:', descMatch?.[1]?.length);
  console.log('Canonical:', canonMatch?.[1]);
  console.log('H1 count:', h1Count);
  console.log('JSON-LD blocks:', ldMatches.length);

  if (h1Count !== 1) {
    console.error(`ERROR: Expected exactly 1 H1 on ${page}, found ${h1Count}`);
    hasError = true;
  }

  if (!descMatch?.[1] || descMatch[1].length > 165 || descMatch[1].length < 70) {
    console.error(`ERROR: Meta description out of range (${descMatch?.[1]?.length}) on ${page}`);
    hasError = true;
  }

  ldMatches.forEach((m, i) => {
    try {
      const parsed = JSON.parse(m[1]);
      console.log(`  Schema[${i}]:`, parsed['@type'], parsed['@type'] === 'FAQPage' ? `(${parsed.mainEntity.length} Qs)` : '');
    } catch (e) {
      console.error(`ERROR: Invalid JSON-LD on ${page}:`, e.message);
      hasError = true;
    }
  });

  // Check local asset & route references
  const assetRefs = [...html.matchAll(/(?:src|srcset|href)="([^"]+)"/g)]
    .map((m) => m[1])
    .flatMap((val) => val.split(',').map((s) => s.trim().split(' ')[0]))
    .filter((u) => u.startsWith('/') && !u.startsWith('/#'));

  for (const ref of new Set(assetRefs)) {
    const cleanRef = ref.split('#')[0];
    if (validRoutes.has(cleanRef)) {
      const routeFile = cleanRef === '/' ? 'index.html' : path.join(cleanRef.slice(1), 'index.html');
      if (!fs.existsSync(path.join(distDir, routeFile))) {
        console.error(`MISSING ROUTE: ${ref} referenced in ${page}`);
        hasError = true;
      }
    } else if (!fs.existsSync(path.join(distDir, cleanRef))) {
      console.error(`MISSING ASSET: ${ref} referenced in ${page}`);
      hasError = true;
    }
  }

  // Verify same-page #anchor targets exist
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  const localAnchors = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
  const brokenAnchors = [...new Set(localAnchors)].filter((a) => !ids.has(a));
  if (brokenAnchors.length > 0) {
    console.error(`BROKEN ANCHORS on ${page}:`, brokenAnchors);
    hasError = true;
  }

  // Visible text guardrails (future roadmap terms & tech leaks)
  const visibleText = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

  const forbiddenTerms = [
    /\bAI\b/,
    /\bartificial intelligence\b/i,
    /\bdoctors?\b/i,
    /\bhealthcare\b/i,
    /\bhealth score/i,
    /\bdiet plan/i,
    /\bworkout plan/i,
    /\bdatabase\b/i,
    /\bbackend\b/i,
    /\bAstro\b/i,
    /\bPostgreSQL\b/i,
    /\bMongoDB\b/i,
  ];
  for (const rx of forbiddenTerms) {
    if (rx.test(visibleText)) {
      console.error(`FORBIDDEN CONTENT MATCH (${rx}) on ${page}`);
      hasError = true;
    }
  }
}

const requiredStaticFiles = [
  'sitemap.xml',
  'robots.txt',
  'site.webmanifest',
  'favicon.ico',
  'favicon.svg',
  'favicon-16x16.png',
  'favicon-32x32.png',
  'favicon-48x48.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
  'images/og-fitmate.jpg',
  'images/brand-icon-64.webp',
  'images/brand-icon-128.webp',
];
console.log('\n=== Static Files ===');
for (const file of requiredStaticFiles) {
  const exists = fs.existsSync(path.join(distDir, file));
  console.log(`${file}:`, exists ? 'OK' : 'MISSING');
  if (!exists) hasError = true;
}

if (hasError) {
  process.exit(1);
}
console.log('\nALL STATIC SEO, CONTRAST, ASSET & CONTENT GUARDRAIL CHECKS PASSED!');
