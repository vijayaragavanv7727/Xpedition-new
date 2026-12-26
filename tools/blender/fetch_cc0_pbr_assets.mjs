/**
 * XPEDITION Phase 4A.3-R — Verified CC0 PBR Texture, HDRI & Botanical Foliage Fetcher
 *
 * Downloads 100% CC0 Public Domain photogrammetric PBR texture sets & 1K sky HDRI
 * directly from the official Poly Haven API (https://api.polyhaven.com), optimizes
 * maps into lightweight 512x512 WebP via `sharp`, generates crisp 512x512 RGBA
 * botanical alpha-cutout foliage textures (oak leaves, birch leaves, pine boughs,
 * ferns, wildflower shrubs, radial mist/smoke sprites), and writes a verified
 * provenance & SHA-256 register (`assets-src/world3d/cc0_manifest.json`).
 *
 * Expenditure: ₹0. All external assets are verified CC0 1.0 Public Domain.
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const ROOT = path.resolve(process.cwd());
const SRC_TEX_DIR = path.join(ROOT, 'assets-src', 'world3d', 'textures');
const PUB_TEX_DIR = path.join(ROOT, 'public', 'world3d', 'textures');
const PUB_ENV_DIR = path.join(ROOT, 'public', 'world3d', 'env');
const MANIFEST_OUT = path.join(ROOT, 'assets-src', 'world3d', 'cc0_manifest.json');

fs.mkdirSync(SRC_TEX_DIR, { recursive: true });
fs.mkdirSync(PUB_TEX_DIR, { recursive: true });
fs.mkdirSync(PUB_ENV_DIR, { recursive: true });

const UA = 'XPEDITION-3D-AssetPipeline/1.0 (+https://xpedition-new.vercel.app)';

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function fetchBuffer(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function pickUrl(filesObj, mapKeys) {
  for (const key of mapKeys) {
    const entry = filesObj?.[key]?.['1k'];
    if (!entry) continue;
    if (entry.jpg?.url) return { mapKey: key, ext: 'jpg', url: entry.jpg.url };
    if (entry.png?.url) return { mapKey: key, ext: 'png', url: entry.png.url };
  }
  return null;
}

const POLYHAVEN_TEXTURES = [
  // Terrain splatting PBR layers (exported to BOTH public/world3d/textures AND assets-src)
  { id: 'leafy_grass', outName: 'terrain_grass', publish: true, size: 512 },
  { id: 'cobblestone_02', outName: 'terrain_cobble', publish: true, size: 512 },
  { id: 'forest_ground_04', outName: 'terrain_soil', publish: true, size: 512 },
  { id: 'cliff_side', outName: 'terrain_rock', publish: true, size: 512 },
  // Architectural & tree PBR materials (used by Blender GLB exporter)
  { id: 'castle_brick_07', outName: 'arch_stone', publish: false, size: 512 },
  { id: 'oak_wood_planks', outName: 'arch_oak', publish: false, size: 512 },
  { id: 'dark_wood', outName: 'arch_dark_timber', publish: false, size: 512 },
  { id: 'clay_plaster', outName: 'arch_plaster', publish: false, size: 512 },
  { id: 'grey_roof_tiles_02', outName: 'arch_roof_tiles', publish: false, size: 512 },
  { id: 'bark_brown_02', outName: 'tree_bark', publish: false, size: 512 },
];

const HDRI_CANDIDATES = [
  'kloofendal_48d_partly_cloudy_puresky',
  'meadow_2',
  'kloppenheim_06_puresky',
  'sunflowers_puresky',
];

async function downloadHdri() {
  for (const id of HDRI_CANDIDATES) {
    try {
      const info = await fetchJson(`https://api.polyhaven.com/info/${id}`);
      const files = await fetchJson(`https://api.polyhaven.com/files/${id}`);
      const hdrUrl = files?.hdri?.['1k']?.hdr?.url;
      if (!hdrUrl) continue;
      console.log(`[PolyHaven CC0] Downloading 1K HDRI: ${id} ...`);
      const buf = await fetchBuffer(hdrUrl);
      const outFile = path.join(PUB_ENV_DIR, 'kingdom_daylight_1k.hdr');
      fs.writeFileSync(outFile, buf);
      return {
        id,
        type: 'hdri',
        license: 'CC0 1.0 Universal (Poly Haven)',
        authors: Object.keys(info.authors || {}),
        sourceUrl: `https://polyhaven.com/a/${id}`,
        downloadUrl: hdrUrl,
        runtimePath: '/world3d/env/kingdom_daylight_1k.hdr',
        bytes: buf.length,
        sha256: sha256(buf),
      };
    } catch (err) {
      console.warn(`HDRI candidate ${id} skipped:`, err.message);
    }
  }
  throw new Error('Could not fetch any CC0 Poly Haven HDRI');
}

async function downloadPbrTexture(spec) {
  const info = await fetchJson(`https://api.polyhaven.com/info/${spec.id}`);
  const files = await fetchJson(`https://api.polyhaven.com/files/${spec.id}`);

  const diffuse = pickUrl(files, ['Diffuse', 'diff', 'col']);
  const normal = pickUrl(files, ['nor_gl', 'NormalGL']);
  const rough = pickUrl(files, ['Rough', 'rough', 'arm']);

  if (!diffuse || !normal) {
    throw new Error(`Missing Diffuse/NormalGL maps for ${spec.id}`);
  }

  console.log(`[PolyHaven CC0] Downloading PBR set: ${spec.id} -> ${spec.outName} ...`);
  const diffRaw = await fetchBuffer(diffuse.url);
  const normRaw = await fetchBuffer(normal.url);
  const roughRaw = rough ? await fetchBuffer(rough.url) : null;

  // Optimize into crisp 512x512 PNG (for Blender) & WebP (for Three.js runtime terrain)
  const diffPng = await sharp(diffRaw).resize(spec.size, spec.size).png({ compressionLevel: 7 }).toBuffer();
  const normPng = await sharp(normRaw).resize(spec.size, spec.size).png({ compressionLevel: 7 }).toBuffer();
  const roughPng = roughRaw
    ? await sharp(roughRaw).resize(spec.size, spec.size).grayscale().png({ compressionLevel: 7 }).toBuffer()
    : null;

  fs.writeFileSync(path.join(SRC_TEX_DIR, `${spec.outName}_diff.png`), diffPng);
  fs.writeFileSync(path.join(SRC_TEX_DIR, `${spec.outName}_nor.png`), normPng);
  if (roughPng) {
    fs.writeFileSync(path.join(SRC_TEX_DIR, `${spec.outName}_rough.png`), roughPng);
  }

  // Also produce rich royal-sapphire blue & deep slate-indigo tints from the CC0 roof tiles
  if (spec.outName === 'arch_roof_tiles') {
    await generateRoofTints(diffRaw, spec.size);
  }

  // Also grade arch_plaster into warm medieval parchment-cream stucco (never cold gray!)
  if (spec.outName === 'arch_plaster') {
    await generatePlasterCream(diffRaw, spec.size);
  }

  // Also grade terrain_rock into weathered cool alpine granite gray (eliminates muddy brown cliffs/boulders)
  if (spec.outName === 'terrain_rock') {
    await generateGraniteRock(diffRaw, spec.size);
  }

  // Publish lightweight WebP terrain textures directly to public/world3d/textures/
  const publishedFiles = [];
  if (spec.publish) {
    const diffWebp =
      spec.outName === 'terrain_rock'
        ? await sharp(path.join(SRC_TEX_DIR, 'terrain_rock_granite_diff.png')).webp({ quality: 82 }).toBuffer()
        : await sharp(diffRaw).resize(spec.size, spec.size).webp({ quality: 82 }).toBuffer();
    const normWebp = await sharp(normRaw).resize(spec.size, spec.size).webp({ quality: 84 }).toBuffer();
    fs.writeFileSync(path.join(PUB_TEX_DIR, `${spec.outName}_diff.webp`), diffWebp);
    fs.writeFileSync(path.join(PUB_TEX_DIR, `${spec.outName}_nor.webp`), normWebp);
    publishedFiles.push(
      `/world3d/textures/${spec.outName}_diff.webp`,
      `/world3d/textures/${spec.outName}_nor.webp`
    );
    if (roughRaw) {
      const roughWebp = await sharp(roughRaw).resize(spec.size, spec.size).grayscale().webp({ quality: 78 }).toBuffer();
      fs.writeFileSync(path.join(PUB_TEX_DIR, `${spec.outName}_rough.webp`), roughWebp);
      publishedFiles.push(`/world3d/textures/${spec.outName}_rough.webp`);
    }
  }

  return {
    id: spec.id,
    outName: spec.outName,
    type: 'pbr_texture_set',
    license: 'CC0 1.0 Universal (Poly Haven)',
    authors: Object.keys(info.authors || {}),
    sourceUrl: `https://polyhaven.com/a/${spec.id}`,
    maps: {
      diffuse: diffuse.url,
      normalGL: normal.url,
      roughness: rough?.url ?? null,
    },
    publishedFiles,
    sha256Diffuse: sha256(diffPng),
    sha256Normal: sha256(normPng),
  };
}

async function generateRoofTints(srcInput, size = 512) {
  // Deep rich royal cobalt/sapphire medieval ceramic roof tiles (Reference 2)
  const royalBlue = await sharp(srcInput)
    .resize(size, size)
    .modulate({ brightness: 0.74, saturation: 0.12 })
    .linear(1.1, -6)
    .tint({ r: 34, g: 66, b: 142 })
    .png({ compressionLevel: 7 })
    .toBuffer();
  // Weathered deep slate-indigo workshop/bridge roof tiles
  const slateBlue = await sharp(srcInput)
    .resize(size, size)
    .modulate({ brightness: 0.74, saturation: 0.16 })
    .linear(1.08, -6)
    .tint({ r: 52, g: 72, b: 106 })
    .png({ compressionLevel: 7 })
    .toBuffer();
  fs.writeFileSync(path.join(SRC_TEX_DIR, 'arch_roof_royal_blue_diff.png'), royalBlue);
  fs.writeFileSync(path.join(SRC_TEX_DIR, 'arch_roof_slate_diff.png'), slateBlue);
}

async function generatePlasterCream(srcInput, size = 512) {
  // Warm sunlit medieval lime-parchment stucco (never cold cement gray in shadow!)
  const warmCream = await sharp(srcInput)
    .resize(size, size)
    .modulate({ brightness: 1.06, saturation: 0.35 })
    .tint({ r: 228, g: 208, b: 174 })
    .png({ compressionLevel: 7 })
    .toBuffer();
  fs.writeFileSync(path.join(SRC_TEX_DIR, 'arch_plaster_cream_diff.png'), warmCream);
}

async function generateGraniteRock(srcInput, size = 512) {
  // Cool weathered alpine granite gray with subtle earthy moss undertone (eliminates muddy orange-brown rock!)
  const granitePng = await sharp(srcInput)
    .resize(size, size)
    .modulate({ brightness: 0.98, saturation: 0.22 })
    .linear(1.1, -4)
    .tint({ r: 150, g: 156, b: 150 })
    .png({ compressionLevel: 7 })
    .toBuffer();
  fs.writeFileSync(path.join(SRC_TEX_DIR, 'terrain_rock_granite_diff.png'), granitePng);
  const graniteWebp = await sharp(granitePng).webp({ quality: 84 }).toBuffer();
  fs.writeFileSync(path.join(PUB_TEX_DIR, 'terrain_rock_diff.webp'), graniteWebp);
}

/** Deterministic PRNG for procedural botanical SVG generation */
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates crisp 512x512 RGBA alpha-cutout botanical foliage textures via SVG -> sharp:
 *  - foliage_oak_cluster.png (layered serrated sunlit oak leaves on branching twigs)
 *  - foliage_birch_cluster.png (graceful bright yellow-green & golden birch leaves)
 *  - foliage_pine_bough.png (dense radiating alpine conifer needle sprigs)
 *  - foliage_fern_frond.png (arching woodland fern frond)
 *  - foliage_bush_flower.png (lush shrub cluster with royal-blue & golden blossoms)
 *  - fx_soft_mist.webp (radial feathered translucent mist/smoke particle sprite)
 */
async function generateBotanicalAlphaTextures() {
  console.log('[XPEDITION Botanical] Generating crisp 512x512 RGBA alpha-cutout foliage textures...');

  // 1. Broadleaf Oak Leaf Cluster — Deep Rich Medieval Forest Greens (Reference 3)
  {
    const rng = makeRng(1041);
    const parts = [];
    // Central wooden twigs
    parts.push(`<path d="M256 490 Q254 340 256 120" stroke="#362413" stroke-width="11" fill="none" stroke-linecap="round"/>`);
    parts.push(`<path d="M255 370 Q175 315 110 245" stroke="#3d2916" stroke-width="7" fill="none" stroke-linecap="round"/>`);
    parts.push(`<path d="M256 340 Q335 285 405 225" stroke="#3d2916" stroke-width="7" fill="none" stroke-linecap="round"/>`);
    parts.push(`<path d="M256 235 Q195 190 140 135" stroke="#452f1a" stroke-width="5" fill="none" stroke-linecap="round"/>`);
    parts.push(`<path d="M256 220 Q320 175 375 130" stroke="#452f1a" stroke-width="5" fill="none" stroke-linecap="round"/>`);

    // 96 layered lobed oak leaves (deep shaded forest core -> rich sunlit emerald-moss tips; ZERO pale white!)
    const palette = ['#143012', '#1b3e17', '#234e1d', '#2d5f23', '#396f29', '#498031'];
    for (let i = 0; i < 96; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = 22 + Math.pow(rng(), 0.72) * 196;
      const cx = 256 + Math.cos(angle) * dist;
      const cy = 248 + Math.sin(angle) * dist * 0.96;
      const rot = (angle * 180) / Math.PI + 90 + (rng() - 0.5) * 65;
      const sc = 0.64 + rng() * 0.64;
      const lightBias = Math.min(1, Math.max(0, (dist / 215) * 0.58 + ((480 - cy) / 480) * 0.42 + (rng() - 0.5) * 0.2));
      const colIdx = Math.min(palette.length - 1, Math.floor(lightBias * palette.length));
      const col = palette[colIdx];
      parts.push(
        `<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${sc.toFixed(2)})">` +
        `<path d="M0 -42 C14 -34 22 -24 16 -12 C28 -4 28 10 16 18 C22 28 12 40 0 46 C-12 40 -22 28 -16 18 C-28 10 -28 -4 -16 -12 C-22 -24 -14 -34 0 -42 Z" fill="${col}" stroke="#10250d" stroke-width="1.4"/>` +
        `<path d="M0 -34 L0 40" stroke="#5c923c" stroke-opacity="0.32" stroke-width="1.4"/>` +
        `</g>`
      );
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${parts.join('')}</svg>`;
    await sharp(Buffer.from(svg)).png().toFile(path.join(SRC_TEX_DIR, 'foliage_oak_cluster.png'));
  }

  // 2. Woodland Birch / Dappled Olive-Emerald Leaf Cluster (Natural forest variation — NEVER pale yellow-white!)
  {
    const rng = makeRng(2052);
    const parts = [];
    parts.push(`<path d="M256 490 Q258 340 256 125" stroke="#423426" stroke-width="8" fill="none" stroke-linecap="round"/>`);
    parts.push(`<path d="M256 355 Q175 295 112 225" stroke="#4d3d2e" stroke-width="5" fill="none"/>`);
    parts.push(`<path d="M256 335 Q340 275 402 210" stroke="#4d3d2e" stroke-width="5" fill="none"/>`);

    const palette = ['#1e4218', '#29541f', '#356726', '#44792c', '#578b33', '#6c9c3a'];
    for (let i = 0; i < 108; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = 20 + Math.pow(rng(), 0.7) * 198;
      const cx = 256 + Math.cos(angle) * dist;
      const cy = 245 + Math.sin(angle) * dist * 0.94;
      const rot = (angle * 180) / Math.PI + 90 + (rng() - 0.5) * 65;
      const sc = 0.54 + rng() * 0.54;
      const lightBias = Math.min(1, Math.max(0, (dist / 210) * 0.55 + ((470 - cy) / 470) * 0.45 + (rng() - 0.5) * 0.2));
      const col = palette[Math.min(palette.length - 1, Math.floor(lightBias * palette.length))];
      parts.push(
        `<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${sc.toFixed(2)})">` +
        `<path d="M0 -34 C16 -18 20 8 0 34 C-20 8 -16 -18 0 -34 Z" fill="${col}" stroke="#163011" stroke-width="1.2"/>` +
        `<path d="M0 -28 L0 28" stroke="#8ab54f" stroke-opacity="0.28" stroke-width="1.2"/>` +
        `</g>`
      );
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${parts.join('')}</svg>`;
    await sharp(Buffer.from(svg)).png().toFile(path.join(SRC_TEX_DIR, 'foliage_birch_cluster.png'));
  }

  // 3. Alpine Pine Needle Bough Fan — Deep Rich Evergreen Spruce
  {
    const rng = makeRng(3063);
    const parts = [];
    parts.push(`<path d="M256 495 L256 95" stroke="#362313" stroke-width="12" stroke-linecap="round"/>`);
    const branchAngles = [-58, -42, -26, -12, 12, 26, 42, 58];
    const needlePalette = ['#0d2916', '#13371e', '#1a4726', '#22582e', '#2d6a36'];
    for (let b = 0; b < branchAngles.length; b++) {
      const deg = branchAngles[b];
      const rad = ((deg - 90) * Math.PI) / 180;
      const yStart = 430 - Math.abs(b - 3.5) * 58;
      const len = 185 + (4 - Math.abs(b - 3.5)) * 22;
      const ex = 256 + Math.cos(rad) * len;
      const ey = yStart + Math.sin(rad) * len;
      parts.push(`<line x1="256" y1="${yStart}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="#3e2817" stroke-width="5"/>`);
      for (let t = 0.1; t <= 1.0; t += 0.042) {
        const bx = 256 + (ex - 256) * t;
        const by = yStart + (ey - yStart) * t;
        for (const side of [-1, 1]) {
          const nAng = rad + side * (0.48 + rng() * 0.42);
          const nLen = 28 + rng() * 26;
          const nx = bx + Math.cos(nAng) * nLen;
          const ny = by + Math.sin(nAng) * nLen;
          const col = needlePalette[Math.min(needlePalette.length - 1, Math.floor((t * 0.7 + rng() * 0.4) * needlePalette.length))];
          parts.push(`<line x1="${bx.toFixed(1)}" y1="${by.toFixed(1)}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="${col}" stroke-width="4.4" stroke-linecap="round"/>`);
        }
      }
    }
    // Center crown needles
    for (let y = 100; y <= 440; y += 10) {
      for (const side of [-1, 1]) {
        const ang = -Math.PI / 2 + side * (0.55 + rng() * 0.35);
        const len = 34 + rng() * 24;
        const col = needlePalette[Math.floor(rng() * needlePalette.length)];
        parts.push(`<line x1="256" y1="${y}" x2="${(256 + Math.cos(ang) * len).toFixed(1)}" y2="${(y + Math.sin(ang) * len).toFixed(1)}" stroke="${col}" stroke-width="4.6" stroke-linecap="round"/>`);
      }
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${parts.join('')}</svg>`;
    await sharp(Buffer.from(svg)).png().toFile(path.join(SRC_TEX_DIR, 'foliage_pine_bough.png'));
  }

  // 4. Forest Fern Frond — Rich Deep Emerald Understory
  {
    const parts = [];
    parts.push(`<path d="M256 495 Q256 290 256 45" stroke="#224a18" stroke-width="7" fill="none" stroke-linecap="round"/>`);
    for (let i = 0; i < 18; i++) {
      const t = i / 17;
      const y = 460 - t * 400;
      const span = Math.sin(Math.pow(t, 0.75) * Math.PI) * 180 + 18;
      const col = i > 11 ? '#3b7324' : i > 5 ? '#2b5b1c' : '#1d4414';
      for (const side of [-1, 1]) {
        parts.push(
          `<path d="M256 ${y.toFixed(1)} Q${(256 + side * span * 0.55).toFixed(1)} ${(y - 16).toFixed(1)} ${(256 + side * span).toFixed(1)} ${(y - 8).toFixed(1)} Q${(256 + side * span * 0.52).toFixed(1)} ${(y + 10).toFixed(1)} 256 ${(y + 8).toFixed(1)} Z" fill="${col}"/>`
        );
      }
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${parts.join('')}</svg>`;
    await sharp(Buffer.from(svg)).png().toFile(path.join(SRC_TEX_DIR, 'foliage_fern_frond.png'));
  }

  // 5. Flowering Woodland Bush Cluster (Deep Forest Leaves + Royal Blue & Burnished Gold Wildflowers)
  {
    const rng = makeRng(5077);
    const parts = [];
    const greens = ['#153813', '#1e4a18', '#2a5f21', '#38722a'];
    for (let i = 0; i < 84; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = 18 + Math.pow(rng(), 0.72) * 188;
      const cx = 256 + Math.cos(ang) * dist;
      const cy = 262 + Math.sin(ang) * dist * 0.9;
      const rot = (ang * 180) / Math.PI + 90;
      const col = greens[Math.floor(rng() * greens.length)];
      parts.push(
        `<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${rot.toFixed(1)})">` +
        `<ellipse cx="0" cy="0" rx="18" ry="34" fill="${col}" stroke="#10290d" stroke-width="1.2"/>` +
        `</g>`
      );
    }
    // Delicate royal-blue & golden wildflower blossoms
    const flowers = ['#e2ae2c', '#f0c446', '#2c64cc', '#4b82e6', '#eef3fa'];
    for (let i = 0; i < 16; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = 35 + rng() * 145;
      const cx = 256 + Math.cos(ang) * dist;
      const cy = 248 + Math.sin(ang) * dist * 0.85;
      const fcol = flowers[i % flowers.length];
      parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10" fill="${fcol}" stroke="#1a3412" stroke-width="1"/>`);
      parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.5" fill="#b45309"/>`);
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${parts.join('')}</svg>`;
    await sharp(Buffer.from(svg)).png().toFile(path.join(SRC_TEX_DIR, 'foliage_bush_flower.png'));
  }

  // 6. Soft Radial Alpha-Feathered Mist / Smoke Sprite (Published directly for Three.js)
  {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
      <defs>
        <radialGradient id="g" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.72"/>
          <stop offset="42%" stop-color="#edf7ff" stop-opacity="0.34"/>
          <stop offset="76%" stop-color="#dbeeff" stop-opacity="0.09"/>
          <stop offset="100%" stop-color="#dbeeff" stop-opacity="0.0"/>
        </radialGradient>
      </defs>
      <circle cx="128" cy="128" r="126" fill="url(#g)"/>
    </svg>`;
    await sharp(Buffer.from(svg)).webp({ quality: 85 }).toFile(path.join(PUB_TEX_DIR, 'fx_soft_mist.webp'));
  }
}

async function main() {
  const localOnly = process.argv.includes('--local-regrade');
  if (localOnly) {
    console.log('[XPEDITION Local Re-Grade] Updating royal-blue roofs, warm parchment plaster, alpine granite rock & deep-green botanical textures from cached CC0 maps...');
    await generateRoofTints(path.join(SRC_TEX_DIR, 'arch_roof_tiles_diff.png'), 512);
    await generatePlasterCream(path.join(SRC_TEX_DIR, 'arch_plaster_diff.png'), 512);
    await generateGraniteRock(path.join(SRC_TEX_DIR, 'terrain_rock_diff.png'), 512);
    await generateBotanicalAlphaTextures();
    console.log('DONE! Local re-grade & botanical regeneration complete (zero network used).');
    return;
  }

  const hdriEntry = await downloadHdri();
  const textureEntries = [];
  for (const spec of POLYHAVEN_TEXTURES) {
    const entry = await downloadPbrTexture(spec);
    textureEntries.push(entry);
  }
  await generateBotanicalAlphaTextures();

  const manifest = {
    schemaVersion: '2.0.0',
    fetchedAtUtc: new Date().toISOString(),
    licenseSummary: 'All external assets verified CC0 1.0 Universal (Poly Haven); botanical alpha textures original XPEDITION procedural SVG.',
    hdri: hdriEntry,
    pbrTextures: textureEntries,
    originalBotanicalTextures: [
      'foliage_oak_cluster.png',
      'foliage_birch_cluster.png',
      'foliage_pine_bough.png',
      'foliage_fern_frond.png',
      'foliage_bush_flower.png',
      'fx_soft_mist.webp',
    ],
  };

  fs.writeFileSync(MANIFEST_OUT, JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`\nDONE! Verified CC0 HDRI + ${textureEntries.length} PBR sets + 6 botanical textures saved.`);
  console.log(`Manifest: ${MANIFEST_OUT}`);
}

main().catch((err) => {
  console.error('CC0 PBR fetch failed:', err);
  process.exit(1);
});
