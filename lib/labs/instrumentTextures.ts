'use client';

/**
 * XPEDITION Phase 7C-R2 — High-Resolution Procedural Instrument Scale & LCD Textures
 *
 * Generates crisp, high-contrast HTML5 CanvasTextures directly on 3D scientific
 * equipment (zero external network fetches, 100% CSP-safe, readable in Close-Up
 * Inspection mode on both desktop and mobile):
 *   - Vertical Meter Ruler (0–2.5 m with 10 cm major ticks & 2 cm minor ticks)
 *   - Semicircular Brass Protractor (-45° to +45° with 5°/15° ticks & degree labels)
 *   - Graduated Burette Scale (0–50 mL with 1 mL & 5 mL laboratory markings)
 *   - Digital Scientific LCD Display (Multimeter, DC Power Supply, pH Meter, Torque Gauge)
 *   - 3D Workstation Monitor Live Plot Texture (Linear Regression scatter + fit line)
 */

import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return [canvas, ctx];
}

export function createRulerTexture(): THREE.CanvasTexture | null {
  const pair = makeCanvas(256, 1024);
  if (!pair) return null;
  const [canvas, ctx] = pair;

  // Brushed anodized aluminum / cream wooden meter stick
  ctx.fillStyle = '#F3E7C9';
  ctx.fillRect(0, 0, 256, 1024);
  ctx.strokeStyle = '#927649';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 1018);

  // 0.0 m at top pivot -> 2.5 m at bottom
  const totalCm = 250;
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = '#1E293B';
  ctx.font = 'bold 28px monospace';
  ctx.textBaseline = 'middle';

  for (let cm = 0; cm <= totalCm; cm += 5) {
    const y = 36 + (cm / totalCm) * (1024 - 72);
    const isMajor = cm % 50 === 0;
    const isMid = cm % 10 === 0;
    const tickW = isMajor ? 82 : isMid ? 52 : 30;
    ctx.lineWidth = isMajor ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(8, y);
    ctx.lineTo(8 + tickW, y);
    ctx.stroke();

    if (isMajor) {
      ctx.fillText(`${(cm / 100).toFixed(1)}m`, 98, y);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createProtractorTexture(): THREE.CanvasTexture | null {
  const pair = makeCanvas(512, 256);
  if (!pair) return null;
  const [canvas, ctx] = pair;

  ctx.clearRect(0, 0, 512, 256);
  const cx = 256;
  const cy = 22;
  const r = 215;

  // Translucent brass/acrylic protractor arc
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI, false);
  ctx.closePath();
  ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
  ctx.fill();
  ctx.strokeStyle = '#14543D';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Ticks from -45° to +45° around downward vertical (PI/2)
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let deg = -45; deg <= 45; deg += 5) {
    const rad = Math.PI / 2 - (deg * Math.PI) / 180;
    const isMajor = deg % 15 === 0;
    const inner = isMajor ? r - 38 : r - 22;
    ctx.strokeStyle = deg === 0 ? '#DC2626' : '#0F172A';
    ctx.lineWidth = isMajor ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
    ctx.lineTo(cx + Math.cos(rad) * (r - 4), cy + Math.sin(rad) * (r - 4));
    ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = deg === 0 ? '#DC2626' : '#0F172A';
      ctx.fillText(`${deg}°`, cx + Math.cos(rad) * (r - 62), cy + Math.sin(rad) * (r - 62));
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createBuretteScaleTexture(): THREE.CanvasTexture | null {
  const pair = makeCanvas(256, 1024);
  if (!pair) return null;
  const [canvas, ctx] = pair;

  ctx.clearRect(0, 0, 256, 1024);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(0, 0, 256, 1024);

  ctx.strokeStyle = '#0F172A';
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 30px monospace';
  ctx.textBaseline = 'middle';

  for (let ml = 0; ml <= 50; ml += 1) {
    const y = 40 + (ml / 50) * (1024 - 80);
    const isMajor = ml % 5 === 0;
    const w = isMajor ? 92 : 42;
    ctx.lineWidth = isMajor ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(20 + w, y);
    ctx.stroke();

    if (isMajor) {
      ctx.fillText(`${ml} mL`, 122, y);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createDigitalLcdTexture(
  title: string,
  reading: string,
  subline: string,
  bgHex = '#0D261D',
  fgHex = '#4ADE80'
): THREE.CanvasTexture | null {
  const pair = makeCanvas(512, 256);
  if (!pair) return null;
  const [canvas, ctx] = pair;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 246);

  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(title.toUpperCase().slice(0, 26), 24, 46);

  ctx.fillStyle = fgHex;
  ctx.font = 'bold 74px monospace';
  ctx.fillText(reading.slice(0, 14), 24, 144);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(subline.slice(0, 34), 24, 214);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRegressionMonitorTexture(
  points: Array<{ x: number; y: number }>,
  slopeM: number,
  interceptB: number,
  mse: number,
  r2: number
): THREE.CanvasTexture | null {
  const pair = makeCanvas(640, 400);
  if (!pair) return null;
  const [canvas, ctx] = pair;

  ctx.fillStyle = '#0B1220';
  ctx.fillRect(0, 0, 640, 400);

  // Header bar
  ctx.fillStyle = '#14543D';
  ctx.fillRect(0, 0, 640, 48);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`y = ${slopeM.toFixed(2)}x + ${interceptB.toFixed(2)}  |  MSE: ${mse.toFixed(3)}  |  R²: ${r2.toFixed(3)}`, 18, 31);

  // Axes
  const padL = 58;
  const padB = 46;
  const padT = 68;
  const padR = 26;
  const plotW = 640 - padL - padR;
  const plotH = 400 - padT - padB;

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 4; i++) {
    const gy = padT + (i / 4) * plotH;
    ctx.beginPath();
    ctx.moveTo(padL, gy);
    ctx.lineTo(padL + plotW, gy);
    ctx.stroke();
  }

  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, padT + plotH);
  ctx.lineTo(padL + plotW, padT + plotH);
  ctx.stroke();

  const toX = (x: number) => padL + (Math.max(0, Math.min(8, x)) / 8) * plotW;
  const toY = (y: number) => padT + plotH - (Math.max(0, Math.min(18, y)) / 18) * plotH;

  // Residual bars
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.7)';
  ctx.lineWidth = 2;
  for (const p of points) {
    const pred = slopeM * p.x + interceptB;
    ctx.beginPath();
    ctx.moveTo(toX(p.x), toY(p.y));
    ctx.lineTo(toX(p.x), toY(pred));
    ctx.stroke();
  }

  // Fit line
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(toX(0), toY(interceptB));
  ctx.lineTo(toX(8), toY(slopeM * 8 + interceptB));
  ctx.stroke();

  // Data points
  for (const p of points) {
    ctx.fillStyle = '#34D399';
    ctx.beginPath();
    ctx.arc(toX(p.x), toY(p.y), 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#064E3B';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
