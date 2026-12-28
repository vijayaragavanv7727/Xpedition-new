/**
 * XPEDITION Phase 6 — Android Brand Icon & Splash Generator
 *
 * Generates crisp adaptive & legacy launcher icons across all Android DPI
 * buckets (mdpi -> xxxhdpi) plus splash drawables from XPEDITION's official
 * vector logo (`public/favicon.svg`) using `sharp`.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const RES_DIR = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
const BRAND_BG = '#14543D';

const ICON_SVG = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#19664A"/>
      <stop offset="100%" stop-color="#0E3D2C"/>
    </linearGradient>
    <linearGradient id="leaf" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F8F7F2"/>
      <stop offset="100%" stop-color="#D1FAE5"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <g transform="translate(256 256)">
    <path d="M-120 -120 C-50 -120 -10 -70 0 -18 C10 -70 50 -120 120 -120 C120 -50 70 -10 18 0 C70 10 120 50 120 120 C50 120 10 70 0 18 C-10 70 -50 120 -120 120 C-120 50 -70 10 -18 0 C-70 -10 -120 -50 -120 -120 Z" fill="url(#leaf)"/>
    <circle cx="0" cy="0" r="24" fill="#14543D"/>
  </g>
</svg>
`);

const FOREGROUND_SVG = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 432 432">
  <defs>
    <linearGradient id="leaf" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#D1FAE5"/>
    </linearGradient>
  </defs>
  <g transform="translate(216 216) scale(0.76)">
    <path d="M-120 -120 C-50 -120 -10 -70 0 -18 C10 -70 50 -120 120 -120 C120 -50 70 -10 18 0 C70 10 120 50 120 120 C50 120 10 70 0 18 C-10 70 -50 120 -120 120 C-120 50 -70 10 -18 0 C-70 -10 -120 -50 -120 -120 Z" fill="url(#leaf)"/>
    <circle cx="0" cy="0" r="24" fill="#14543D"/>
  </g>
</svg>
`);

const SPLASH_SVG = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920">
  <defs>
    <linearGradient id="sbg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#19664A"/>
      <stop offset="55%" stop-color="#14543D"/>
      <stop offset="100%" stop-color="#0C3526"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#sbg)"/>
  <g transform="translate(540 860) scale(1.15)">
    <rect x="-130" y="-130" width="260" height="260" rx="64" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.22)" stroke-width="4"/>
    <path d="M-82 -82 C-34 -82 -7 -48 0 -12 C7 -48 34 -82 82 -82 C82 -34 48 -7 12 0 C48 7 82 34 82 82 C34 82 7 48 0 12 C-7 48 -34 82 -82 82 C-82 34 -48 7 -12 0 C-48 -7 -82 -34 -82 -82 Z" fill="#F8F7F2"/>
    <circle cx="0" cy="0" r="16" fill="#14543D"/>
  </g>
  <text x="540" y="1095" text-anchor="middle" fill="#F8F7F2" font-family="sans-serif" font-size="68" font-weight="800" letter-spacing="10">XPEDITION</text>
  <text x="540" y="1152" text-anchor="middle" fill="#D1FAE5" font-family="sans-serif" font-size="30" font-weight="500" letter-spacing="2">Plan. Learn. Explore. Grow.</text>
</svg>
`);

const MIPMAPS = [
  { dir: 'mipmap-mdpi', legacy: 48, foreground: 108 },
  { dir: 'mipmap-hdpi', legacy: 72, foreground: 162 },
  { dir: 'mipmap-xhdpi', legacy: 96, foreground: 216 },
  { dir: 'mipmap-xxhdpi', legacy: 144, foreground: 324 },
  { dir: 'mipmap-xxxhdpi', legacy: 192, foreground: 432 },
];

async function run() {
  for (const m of MIPMAPS) {
    const outDir = path.join(RES_DIR, m.dir);
    fs.mkdirSync(outDir, { recursive: true });
    await sharp(ICON_SVG).resize(m.legacy, m.legacy).png().toFile(path.join(outDir, 'ic_launcher.png'));
    await sharp(ICON_SVG).resize(m.legacy, m.legacy).png().toFile(path.join(outDir, 'ic_launcher_round.png'));
    await sharp(FOREGROUND_SVG).resize(m.foreground, m.foreground).png().toFile(path.join(outDir, 'ic_launcher_foreground.png'));
  }

  // Update adaptive icon background color to XPEDITION forest green (#14543D)
  const bgValuesPath = path.join(RES_DIR, 'values', 'ic_launcher_background.xml');
  fs.mkdirSync(path.dirname(bgValuesPath), { recursive: true });
  fs.writeFileSync(
    bgValuesPath,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BRAND_BG}</color>\n</resources>\n`,
    'utf8'
  );

  // Update drawable splash image
  const splashTargets = [
    { dir: 'drawable', w: 720, h: 1280 },
    { dir: 'drawable-port-mdpi', w: 320, h: 480 },
    { dir: 'drawable-port-hdpi', w: 480, h: 800 },
    { dir: 'drawable-port-xhdpi', w: 720, h: 1280 },
    { dir: 'drawable-port-xxhdpi', w: 960, h: 1600 },
    { dir: 'drawable-port-xxxhdpi', w: 1280, h: 1920 },
  ];
  for (const s of splashTargets) {
    const outDir = path.join(RES_DIR, s.dir);
    if (fs.existsSync(outDir)) {
      await sharp(SPLASH_SVG).resize(s.w, s.h).png().toFile(path.join(outDir, 'splash.png'));
    }
  }

  console.log('Generated XPEDITION Android launcher icons and splash screens.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
