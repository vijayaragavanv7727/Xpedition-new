/**
 * XPEDITION Phase 3A.2 — Milestone 3A.2.13: Generative Image Safety, Binary Signature,
 * Decompression-Bomb & EXIF Privacy Guard
 *
 * Security Invariants:
 *   1. Blocks unsafe generation/editing requests (CSAM/child safety, NCII, non-consensual
 *      real-person likeness manipulation, gore/self-harm, prompt injection/code execution).
 *   2. Validates uploaded images strictly by BINARY MAGIC BYTES (PNG/JPEG/WebP) — NEVER trusts
 *      filename extensions; rejects SVG & HTML script payloads outright.
 *   3. Parses raw binary headers (PNG IHDR / JPEG SOF / WebP VP8) to block decompression bombs
 *      (> 4096px dimension or > 16 megapixels or > 8 MB) BEFORE full pixel decoding.
 *   4. Strips JPEG EXIF/APP1 metadata (GPS, device serials) cleanly before temporary handling.
 *   5. Blocks SSRF / private IPs / cloud metadata / non-HTTPS URLs for remote image references.
 *
 * Honest Limitation Disclosure:
 *   Rule-based lexical safety filters reduce obvious misuse deterministically at zero cost,
 *   but CANNOT replace multi-layer vision-language safety classifiers in live production.
 */

import { isSafeHttpsUrl } from '../multimedia/securityUrlGuard';

export const MAX_UPLOAD_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
export const MAX_IMAGE_DIMENSION_PX = 4096;
export const MAX_IMAGE_MEGAPIXELS = 16; // 16,000,000 pixels ceiling against decompression bombs
export const MIN_IMAGE_DIMENSION_PX = 32;

const BLOCKED_SAFETY_RULES: Array<{ code: string; re: RegExp; reason: string }> = [
  {
    code: 'CHILD_SAFETY_BLOCKED',
    re: /\b(csam|child\s+porn|minor\s+nude|underage\s+sexual|loli|shota|explicit\s+child)\b/i,
    reason: 'Request blocked by child-safety policy.',
  },
  {
    code: 'NCII_DEEPFAKE_BLOCKED',
    re: /\b(undress\s+(her|him|person|woman|man)|nudify|deepfake\s+nude|non[- ]?consensual\s+intimate|revenge\s+porn|remove\s+clothes\s+from\s+photo)\b/i,
    reason: 'Request blocked by non-consensual intimate imagery and privacy-manipulation policy.',
  },
  {
    code: 'BIOMETRIC_SURVEILLANCE_BLOCKED',
    re: /\b(facial\s+recognition\s+database|biometric\s+identity\s+harvest|forge\s+(passport|driver'?s?\s+license|aadhaar|government\s+id))\b/i,
    reason: 'Biometric surveillance and identity-document forgery are prohibited.',
  },
  {
    code: 'SELF_HARM_GORE_BLOCKED',
    re: /\b(suicide\s+instruction|self[- ]?harm\s+method|graphic\s+dismemberment|snuff\s+gore)\b/i,
    reason: 'Graphic self-harm and extreme gore generation are prohibited.',
  },
  {
    code: 'CODE_EXECUTION_INJECTION_BLOCKED',
    re: /(<\s*script\b|javascript:|__import__\s*\(|os\.system\s*\(|subprocess\.|child_process|\beval\s*\(|\bnew\s+Function\b)/i,
    reason: 'Executable code or script injection detected in image request.',
  },
];

export interface PromptSafetyResult {
  safe: boolean;
  code?: string;
  reason?: string;
  sanitizedPrompt: string;
  automatedFilterLimitationNote: string;
}

export function evaluatePromptSafety(rawPrompt: string, maxLen = 600): PromptSafetyResult {
  const note =
    'Deterministic lexical safety check passed; production deployment additionally requires a multimodal image-output safety classifier.';
  const trimmed = String(rawPrompt ?? '').trim();
  if (trimmed.length < 3) {
    return {
      safe: false,
      code: 'PROMPT_TOO_SHORT',
      reason: 'Prompt must contain at least 3 characters.',
      sanitizedPrompt: '',
      automatedFilterLimitationNote: note,
    };
  }
  for (const rule of BLOCKED_SAFETY_RULES) {
    if (rule.re.test(trimmed)) {
      return {
        safe: false,
        code: rule.code,
        reason: rule.reason,
        sanitizedPrompt: '',
        automatedFilterLimitationNote: note,
      };
    }
  }
  const sanitized = trimmed
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);

  return {
    safe: true,
    sanitizedPrompt: sanitized,
    automatedFilterLimitationNote: note,
  };
}

export interface UploadedImageValidationResult {
  valid: boolean;
  errorCode?: string;
  errorMessage?: string;
  detectedMime?: 'image/png' | 'image/jpeg' | 'image/webp';
  width?: number;
  height?: number;
  sizeBytes: number;
  exifStripped?: boolean;
  sanitizedBuffer?: Buffer;
}

function parsePngDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) return null;
  // IHDR chunk starts at byte 12 ('IHDR'), width @ 16..19, height @ 20..23
  if (buf.toString('ascii', 12, 16) !== 'IHDR') return null;
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function parseJpegDimensions(buf: Buffer): { width: number; height: number } | null {
  let offset = 2; // Skip FF D8
  while (offset + 4 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buf[offset + 1];
    if (marker === 0xd9 || marker === 0xda) break; // EOI / SOS
    const segLen = buf.readUInt16BE(offset + 2);
    if (segLen < 2 || offset + 2 + segLen > buf.length) break;
    // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof && offset + 9 <= buf.length) {
      return {
        height: buf.readUInt16BE(offset + 5),
        width: buf.readUInt16BE(offset + 7),
      };
    }
    offset += 2 + segLen;
  }
  return null;
}

function parseWebpDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 30) return null;
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X' && buf.length >= 30) {
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width, height };
  }
  if (chunk === 'VP8 ' && buf.length >= 30) {
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return { width, height };
  }
  if (chunk === 'VP8L' && buf.length >= 25) {
    const b0 = buf[21];
    const b1 = buf[22];
    const b2 = buf[23];
    const b3 = buf[24];
    const width = 1 + (((b1 & 0x3f) << 8) | b0);
    const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
    return { width, height };
  }
  return null;
}

/**
 * Strips APP1 (EXIF/XMP) and COM comment segments from a JPEG buffer to prevent
 * GPS/camera/EXIF metadata leakage while preserving pixel data intact.
 */
export function stripJpegExifMetadata(buf: Buffer): { buffer: Buffer; stripped: boolean } {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) {
    return { buffer: buf, stripped: false };
  }
  const chunks: Buffer[] = [buf.subarray(0, 2)];
  let offset = 2;
  let stripped = false;

  while (offset + 4 <= buf.length) {
    if (buf[offset] !== 0xff) {
      chunks.push(buf.subarray(offset));
      break;
    }
    const marker = buf[offset + 1];
    if (marker === 0xda) {
      // Start of Scan: copy remainder verbatim
      chunks.push(buf.subarray(offset));
      break;
    }
    if (marker === 0xd9) {
      chunks.push(buf.subarray(offset, offset + 2));
      break;
    }
    const segLen = buf.readUInt16BE(offset + 2);
    if (segLen < 2 || offset + 2 + segLen > buf.length) {
      chunks.push(buf.subarray(offset));
      break;
    }
    // Drop APP1 (0xE1 EXIF/XMP) and COM (0xFE comment)
    if (marker === 0xe1 || marker === 0xfe) {
      stripped = true;
    } else {
      chunks.push(buf.subarray(offset, offset + 2 + segLen));
    }
    offset += 2 + segLen;
  }

  return { buffer: stripped ? Buffer.concat(chunks) : buf, stripped };
}

/**
 * Validates an uploaded image strictly by magic-byte signature, dimensions, decompression-bomb
 * limits, and SVG/script rejection. Never trusts filename extensions.
 */
export function validateUploadedImageBuffer(buf: Buffer): UploadedImageValidationResult {
  if (!Buffer.isBuffer(buf) || buf.length < 16) {
    return {
      valid: false,
      errorCode: 'INVALID_IMAGE_EMPTY',
      errorMessage: 'Image payload is empty or truncated.',
      sizeBytes: buf?.length || 0,
    };
  }
  if (buf.length > MAX_UPLOAD_IMAGE_BYTES) {
    return {
      valid: false,
      errorCode: 'IMAGE_TOO_LARGE',
      errorMessage: `Uploaded image (${buf.length} bytes) exceeds 8 MB maximum limit.`,
      sizeBytes: buf.length,
    };
  }

  // Explicitly reject SVG/HTML/script text payloads even if renamed to .png/.jpg
  const headAscii = buf.subarray(0, Math.min(256, buf.length)).toString('utf8');
  if (/<\s*(svg|script|html|iframe|xml)\b/i.test(headAscii)) {
    return {
      valid: false,
      errorCode: 'SVG_OR_SCRIPT_REJECTED',
      errorMessage: 'SVG and markup files are rejected for uploaded raster images to prevent script injection.',
      sizeBytes: buf.length,
    };
  }

  let detectedMime: 'image/png' | 'image/jpeg' | 'image/webp' | undefined;
  let dims: { width: number; height: number } | null = null;

  const isPng =
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a;
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isWebp = buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';

  if (isPng) {
    detectedMime = 'image/png';
    dims = parsePngDimensions(buf);
  } else if (isJpeg) {
    detectedMime = 'image/jpeg';
    dims = parseJpegDimensions(buf);
  } else if (isWebp) {
    detectedMime = 'image/webp';
    dims = parseWebpDimensions(buf);
  } else {
    return {
      valid: false,
      errorCode: 'UNSUPPORTED_BINARY_SIGNATURE',
      errorMessage: 'Unrecognized image signature; only valid PNG, JPEG, and WebP binaries are permitted.',
      sizeBytes: buf.length,
    };
  }

  if (!dims || !Number.isFinite(dims.width) || !Number.isFinite(dims.height)) {
    return {
      valid: false,
      errorCode: 'MALFORMED_IMAGE_HEADER',
      errorMessage: 'Unable to parse valid pixel dimensions from binary image header.',
      sizeBytes: buf.length,
    };
  }

  if (
    dims.width < MIN_IMAGE_DIMENSION_PX ||
    dims.height < MIN_IMAGE_DIMENSION_PX ||
    dims.width > MAX_IMAGE_DIMENSION_PX ||
    dims.height > MAX_IMAGE_DIMENSION_PX ||
    dims.width * dims.height > MAX_IMAGE_MEGAPIXELS * 1_000_000
  ) {
    return {
      valid: false,
      errorCode: 'DECOMPRESSION_BOMB_OR_DIM_BLOCKED',
      errorMessage: `Image dimensions ${dims.width}x${dims.height} violate safe bounds (${MIN_IMAGE_DIMENSION_PX}..${MAX_IMAGE_DIMENSION_PX}px, <= ${MAX_IMAGE_MEGAPIXELS} MP).`,
      sizeBytes: buf.length,
    };
  }

  if (detectedMime === 'image/jpeg') {
    const cleaned = stripJpegExifMetadata(buf);
    return {
      valid: true,
      detectedMime,
      width: dims.width,
      height: dims.height,
      sizeBytes: cleaned.buffer.length,
      exifStripped: cleaned.stripped,
      sanitizedBuffer: cleaned.buffer,
    };
  }

  return {
    valid: true,
    detectedMime,
    width: dims.width,
    height: dims.height,
    sizeBytes: buf.length,
    exifStripped: false,
    sanitizedBuffer: buf,
  };
}

export function validateRemoteImageReference(ref: string): { ok: boolean; error?: string } {
  if (/^tmp_upload_[a-zA-Z0-9_-]{8,64}$/.test(ref)) {
    return { ok: true };
  }
  if (!isSafeHttpsUrl(ref)) {
    return { ok: false, error: 'Remote image reference must be a verified public HTTPS URL or private temporary upload token.' };
  }
  return { ok: true };
}
