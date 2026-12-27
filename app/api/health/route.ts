/**
 * Xpedition Production Hardening — Health Check & Readiness Endpoint
 *
 * Provides a standardized endpoint (/api/health) for load balancers, Vercel health
 * probes, and uptime monitors. Verifies core dependencies while ensuring no internal
 * ports, credentials, or secrets are exposed.
 */

import { NextResponse } from 'next/server';
import { getProductionConfig } from '@/lib/config/productionConfig';
import { visualGenerationEngine } from '@/lib/visualGeneration';
import { comfyUICircuitBreaker } from '@/lib/visualGeneration/ComfyUICircuitBreaker';
import { getCacheAdapter } from '@/lib/cache/cacheAdapter';
import { getStorageBackend } from '@/lib/storage/storageBackend';
import { isSupabaseConfigured } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const config = getProductionConfig();
  const startTime = Date.now();

  const services: Record<string, { status: 'healthy' | 'degraded' | 'offline'; details?: string }> = {};

  // 1. Supabase Database & Auth readiness (no quota-consuming queries or secret exposure)
  if (isSupabaseConfigured) {
    services.database = { status: 'healthy', details: 'Cloud persistence configured' };
    services.auth = { status: 'healthy', details: 'Supabase GoTrue authentication configured' };
  } else {
    services.database = { status: 'degraded', details: 'Local offline persistence mode' };
    services.auth = { status: 'degraded', details: 'Authentication provider not configured' };
  }

  // 1b. Free-tier AI & multimedia provider configuration readiness (boolean presence only — zero API calls)
  const groqConfigured = Boolean(process.env.GROQ_API_KEY?.trim()) && process.env.GROQ_ENABLED !== 'false';
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim()) && process.env.GEMINI_ENABLED !== 'false';
  const youtubeConfigured = Boolean(process.env.YOUTUBE_API_KEY?.trim());
  services.aiProviders = {
    status: groqConfigured || geminiConfigured ? 'healthy' : 'degraded',
    details: `Groq=${groqConfigured ? 'ready' : 'off'}, Gemini=${geminiConfigured ? 'ready' : 'off'}, YouTube=${youtubeConfigured ? 'ready' : 'off'}`,
  };

  // 1c. Paid & experimental AI guardrail verification
  const paidFlagsSafe =
    process.env.PAID_AI_ENABLED !== 'true' &&
    process.env.SARVAM_TTS_ENABLED !== 'true' &&
    process.env.COMFYUI_ENABLED !== 'true' &&
    process.env.XIRA_SLM_ENABLED !== 'true' &&
    process.env.XIRA_GENERATIVE_IMAGE_ENABLED !== 'true';
  services.costGuardrails = {
    status: paidFlagsSafe ? 'healthy' : 'degraded',
    details: paidFlagsSafe ? 'Free-tier-only guardrails active' : 'One or more experimental/paid flags enabled',
  };

  // 2. Cache status
  const cache = getCacheAdapter();
  try {
    await cache.set('health:probe', 'ok', 5);
    const probe = await cache.get<string>('health:probe');
    services.cache = {
      status: probe === 'ok' ? 'healthy' : 'degraded',
      details: `Provider: ${config.cache.provider}`,
    };
  } catch (err: any) {
    services.cache = { status: 'degraded', details: 'Using in-memory cache fallback' };
  }

  // 3. Storage status
  const storage = getStorageBackend();
  services.storage = {
    status: 'healthy',
    details: `Provider: ${storage.getProviderName()}`,
  };

  // 4. Visual Generation Engine & ComfyUI Circuit Breaker status
  const circuitState = comfyUICircuitBreaker.getState();
  if (circuitState === 'OPEN') {
    services.visualEngine = {
      status: 'degraded',
      details: 'Circuit breaker OPEN (deterministic visual fallback active)',
    };
  } else {
    try {
      const isEngineHealthy = await visualGenerationEngine.isEngineHealthy();
      services.visualEngine = {
        status: isEngineHealthy ? 'healthy' : 'degraded',
        details: isEngineHealthy
          ? 'Diffusion engine ready'
          : 'ComfyUI offline (deterministic visual fallback active)',
      };
    } catch {
      services.visualEngine = {
        status: 'degraded',
        details: 'ComfyUI offline (deterministic visual fallback active)',
      };
    }
  }

  // Determine overall status
  const hasDegraded = Object.values(services).some((s) => s.status === 'degraded');
  const overallStatus = hasDegraded ? 'degraded' : 'healthy';

  const latencyMs = Date.now() - startTime;

  return NextResponse.json(
    {
      liveness: 'ok',
      readiness: overallStatus,
      status: overallStatus,
      version: '1.0.0',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      environment: config.env,
      latencyMs,
      services,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    }
  );
}
