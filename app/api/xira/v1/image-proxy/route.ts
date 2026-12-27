import { NextResponse } from 'next/server';
import {
  fetchAndProcessEducationalImage,
  isAllowedProxyImageUrl,
} from '@/lib/xira/vision/imageProcessing';

export const runtime = 'nodejs';

/**
 * GET /api/xira/v1/image-proxy?url=...&w=960&lic=...
 *
 * SSRF-hardened, license-aware conventional educational image optimizer.
 * Only proxies strictly allowlisted public OER hosts (Wikimedia Commons, NASA, Openverse).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get('url') || '';
  const widthParam = Number(searchParams.get('w') || '960');
  const licenseName = searchParams.get('lic') || '';

  if (!rawUrl || !isAllowedProxyImageUrl(rawUrl)) {
    return NextResponse.json(
      { ok: false, error: 'Image URL is missing or outside the authorized educational allowlist.' },
      { status: 400 }
    );
  }

  const result = await fetchAndProcessEducationalImage({
    url: rawUrl,
    maxWidth: Number.isFinite(widthParam) ? widthParam : 960,
    licenseName,
    enhanceClarity: true,
  });

  if (!result.ok || !result.buffer) {
    return NextResponse.json(
      { ok: false, error: result.error || 'Unable to process image.' },
      { status: 502 }
    );
  }

  return new NextResponse(new Uint8Array(result.buffer), {
    status: 200,
    headers: {
      'Content-Type': result.contentType,
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      'X-Content-Type-Options': 'nosniff',
      'X-XIRA-Image-Processed': result.processed ? 'sharp-webp' : 'passthrough',
      'X-XIRA-Image-Ops': result.operations.join(','),
      'X-XIRA-Image-Cached': result.cached ? '1' : '0',
    },
  });
}
