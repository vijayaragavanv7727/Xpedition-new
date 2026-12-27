/**
 * Pure TypeScript Scannable QR Code Matrix & SVG Generator (Byte Mode, ECC-L, Versions 1–6)
 *
 * Zero external dependencies, zero network calls. Generates a genuine ISO/IEC 18004
 * scannable QR code for authorized public Passport verification URLs.
 * NEVER used for decorative/fake QR codes — only rendered when public sharing is active.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data: Uint8Array, eccLen: number): Uint8Array {
  const gen = rsGeneratorPoly(eccLen);
  const rem = new Uint8Array(eccLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < eccLen - 1; j++) rem[j] = rem[j + 1];
    rem[eccLen - 1] = 0;
    for (let j = 0; j < eccLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
  }
  return rem;
}

// Version 1..6 ECC-L capacity table (single block for v1..v2, 1 block for v3..v4, 2 blocks for v5..v6)
const VERSION_SPECS: Array<{ ver: number; size: number; dataCodewords: number; eccPerBlock: number; blocks: number; align: number[] }> = [
  { ver: 1, size: 21, dataCodewords: 19, eccPerBlock: 7, blocks: 1, align: [] },
  { ver: 2, size: 25, dataCodewords: 34, eccPerBlock: 10, blocks: 1, align: [6, 18] },
  { ver: 3, size: 29, dataCodewords: 55, eccPerBlock: 15, blocks: 1, align: [6, 22] },
  { ver: 4, size: 33, dataCodewords: 80, eccPerBlock: 20, blocks: 1, align: [6, 26] },
  { ver: 5, size: 37, dataCodewords: 108, eccPerBlock: 26, blocks: 1, align: [6, 30] },
  { ver: 6, size: 41, dataCodewords: 136, eccPerBlock: 18, blocks: 2, align: [6, 34] },
];

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text.slice(0, 130));
  const spec = VERSION_SPECS.find((s) => bytes.length + 2 <= s.dataCodewords) || VERSION_SPECS[VERSION_SPECS.length - 1];
  const size = spec.size;

  // 1. Encode Byte Mode bitstream
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  // Terminator & byte padding
  const maxBits = spec.dataCodewords * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  let padToggle = 0;
  while (bits.length < maxBits) {
    pushBits(padToggle % 2 === 0 ? 0xec : 0x11, 8);
    padToggle++;
  }

  const dataBytes = new Uint8Array(spec.dataCodewords);
  for (let i = 0; i < spec.dataCodewords; i++) {
    let v = 0;
    for (let b = 0; b < 8; b++) v = (v << 1) | bits[i * 8 + b];
    dataBytes[i] = v;
  }

  // 2. Interleave blocks + RS ECC
  const blockLen = spec.dataCodewords / spec.blocks;
  const dataBlocks: Uint8Array[] = [];
  const eccBlocks: Uint8Array[] = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = dataBytes.slice(b * blockLen, (b + 1) * blockLen);
    dataBlocks.push(slice);
    eccBlocks.push(rsComputeEcc(slice, spec.eccPerBlock));
  }
  const codewords: number[] = [];
  for (let i = 0; i < blockLen; i++) for (let b = 0; b < spec.blocks; b++) codewords.push(dataBlocks[b][i]);
  for (let i = 0; i < spec.eccPerBlock; i++) for (let b = 0; b < spec.blocks; b++) codewords.push(eccBlocks[b][i]);

  // 3. Build matrix & function patterns
  const mat: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const isFunc: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    mat[r][c] = dark;
    isFunc[r][c] = true;
  };

  const drawFinder = (tr: number, tc: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = tr + r;
        const cc = tc + c;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const dark =
          inOuter &&
          (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        setFunc(rr, cc, dark);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment pattern
  if (spec.align.length >= 2) {
    const c = spec.align[1];
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        setFunc(c + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
      }
    }
  }

  // Reserve format info & dark module
  for (let i = 0; i <= 8; i++) {
    if (!isFunc[8][i]) setFunc(8, i, false);
    if (!isFunc[i][8]) setFunc(i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    setFunc(8, size - 1 - i, false);
    setFunc(size - 1 - i, 8, false);
  }
  setFunc(size - 8, 8, true);

  // 4. Place data bits with mask 0 ((r + c) % 2 === 0)
  const cwBits: number[] = [];
  for (const cw of codewords) for (let b = 7; b >= 0; b--) cwBits.push((cw >>> b) & 1);
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (isFunc[r][c]) continue;
        const bit = bitIdx < cwBits.length ? cwBits[bitIdx++] === 1 : false;
        const mask = (r + c) % 2 === 0;
        mat[r][c] = bit !== mask;
      }
    }
    upward = !upward;
  }

  // 5. Write Format Info for ECC-L (01) + Mask 0 (000) -> 0x77c4 (15 bits)
  const fmt = 0x77c4;
  for (let i = 0; i <= 5; i++) setFunc(8, i, ((fmt >>> (14 - i)) & 1) === 1);
  setFunc(8, 7, ((fmt >>> 8) & 1) === 1);
  setFunc(8, 8, ((fmt >>> 7) & 1) === 1);
  setFunc(7, 8, ((fmt >>> 6) & 1) === 1);
  for (let i = 9; i < 15; i++) setFunc(14 - i, 8, ((fmt >>> (14 - i)) & 1) === 1);

  for (let i = 0; i < 8; i++) setFunc(8, size - 1 - i, ((fmt >>> i) & 1) === 1);
  for (let i = 8; i < 15; i++) setFunc(size - 15 + i, 8, ((fmt >>> i) & 1) === 1);

  return mat;
}
