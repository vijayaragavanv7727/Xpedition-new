/**
 * XPEDITION Phase 6 / v1.0.1 — Official Four-Petal Green Logo Asset Generator
 *
 * Uses the exact four-petal green XPEDITION mark from `components/XpeditionLogo.tsx`
 * to generate:
 *   - Android adaptive & legacy launcher icons (`mdpi` -> `xxxhdpi`)
 *   - Android splash screens (`drawable` + `drawable-port-*`)
 *   - Website `public/apple-touch-icon.png` (180x180)
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const RES_DIR = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
const BRAND_BG = '#F8F7F2';

// Exact 4-petal XPEDITION green logo from components/XpeditionLogo.tsx
const FOUR_PETAL_MARK = `
  <path d="M18 18 C14 8 8 4 5 7 C2 10 6 16 18 18 Z" fill="#1B5E43"/>
  <path d="M17 17 C13.5 9 8.5 6 6 8.5 C3.5 11 7 15 17 17 Z" fill="#32956D" opacity="0.65"/>
  <path d="M15 15 C11 10 8 8 7 9 C6 10 8 13 15 15 Z" fill="#47B888" opacity="0.45"/>

  <path d="M18 18 C22 8 28 4 31 7 C34 10 30 16 18 18 Z" fill="#16513A"/>
  <path d="M19 17 C22.5 9 27.5 6 30 8.5 C32.5 11 29 15 19 17 Z" fill="#2C8862" opacity="0.65"/>
  <path d="M21 15 C25 10 28 8 29 9 C30 10 28 13 21 15 Z" fill="#47B888" opacity="0.45"/>

  <path d="M18 18 C14 28 8 32 5 29 C2 26 6 20 18 18 Z" fill="#134733"/>
  <path d="M17 19 C13.5 27 8.5 30 6 27.5 C3.5 25 7 21 17 19 Z" fill="#277D5A" opacity="0.65"/>
  <path d="M15 21 C11 26 8 28 7 27 C6 26 8 23 15 21 Z" fill="#47B888" opacity="0.45"/>

  <path d="M18 18 C22 28 28 32 31 29 C34 26 30 20 18 18 Z" fill="#103D2C"/>
  <path d="M19 19 C22.5 27 27.5 30 30 27.5 C32.5 25 29 21 19 19 Z" fill="#216E4F" opacity="0.65"/>
  <path d="M21 21 C25 26 28 28 29 27 C30 26 28 23 21 21 Z" fill="#47B888" opacity="0.45"/>

  <circle cx="18" cy="18" r="2.2" fill="#F8F7F2"/>
`;

const ICON_SVG = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="#F8F7F2"/>
  <g transform="translate(56 56) scale(11.1111)">
    ${FOUR_PETAL_MARK}
  </g>
</svg>
`);

const FOREGROUND_SVG = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 432 432">
  <g transform="translate(88 88) scale(7.1111)">
    ${FOUR_PETAL_MARK}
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
  <rect x="405" y="725" width="270" height="270" rx="68" fill="#F8F7F2"/>
  <g transform="translate(432 752) scale(6.0)">
    ${FOUR_PETAL_MARK}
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

  // Adaptive icon background warm ivory (#F8F7F2) to showcase the official green 4-petal mark cleanly
  const bgValuesPath = path.join(RES_DIR, 'values', 'ic_launcher_background.xml');
  fs.mkdirSync(path.dirname(bgValuesPath), { recursive: true });
  fs.writeFileSync(
    bgValuesPath,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BRAND_BG}</color>\n</resources>\n`,
    'utf8'
  );

  // Splash screens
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

  // Sync website apple-touch-icon.png with the exact same official green 4-petal logo
  await sharp(ICON_SVG).resize(180, 180).png().toFile(path.join(ROOT, 'public', 'apple-touch-icon.png'));

  console.log('Generated official 4-petal green XPEDITION icons, splash screens, and apple-touch-icon.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
