import { NextResponse } from 'next/server';
import {
  computeHighlightRanges,
  searchLocalTopics,
  type TopicSuggestion,
} from '@/lib/search/topicAutocompleteEngine';
import { scrubPii } from '@/lib/security/piiScrubber';

export const runtime = 'nodejs';

interface CacheEntry {
  suggestions: TopicSuggestion[];
  expiresAt: number;
}

const SUGGEST_CACHE = new Map<string, CacheEntry>();
const IN_FLIGHT = new Map<string, Promise<TopicSuggestion[]>>();
const RATE_BUCKETS = new Map<string, { count: number; resetAt: number }>();

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 120;
const RATE_LIMIT_MAX = 80; // per minute per client key
const RATE_WINDOW_MS = 60 * 1000;

const NON_EDU_TITLE_RE =
  /\((disambiguation|film|song|album|band|tv series|video game|novel|actor|footballer|episode)\)$/i;

function inferSubjectFromTitle(title: string): string {
  const low = title.toLowerCase();
  if (/\b(cell|dna|rna|photo|plant|heart|blood|enzyme|mitosis|meiosis|biology|osmosis|gene|neuro|organ|ecosystem|protein|bacteria|virus)\b/.test(low)) {
    return 'Biology';
  }
  if (/\b(atom|molecul|chem|acid|base|bond|reaction|stoichio|element|ion|electron|alkane|polymer|ph|redox|catalyst)\b/.test(low)) {
    return 'Chemistry';
  }
  if (/\b(quantum|relativity|force|newton|magnet|electric|circuit|wave|optic|thermo|energy|gravity|velocity|kinematics|photon|laser|plasma)\b/.test(low)) {
    return 'Physics';
  }
  if (/\b(neural|machine learning|deep learning|transformer|regression|clustering|ai|nlp|algorithm|data structure|sorting|binary|graph|compiler|operating system|sql|database|tcp|http|cryptography)\b/.test(low)) {
    return 'CS & AI';
  }
  if (/\b(python|javascript|typescript|java|rust|c\+\+|programming|recursion|object-oriented|function|git)\b/.test(low)) {
    return 'Programming';
  }
  if (/\b(calculus|derivative|integral|matrix|matrices|algebra|trigonometr|quadratic|probability|statistics|theorem|geometry|logarithm|fourier)\b/.test(low)) {
    return 'Mathematics';
  }
  if (/\b(planet|star|galaxy|solar|black hole|nebula|orbit|astronomy|cosmos|telescope|supernova)\b/.test(low)) {
    return 'Astronomy';
  }
  if (/\b(revolution|empire|war|civilization|ancient|medieval|treaty|dynasty|history)\b/.test(low)) {
    return 'History';
  }
  if (/\b(tectonic|volcano|climate|river|glacier|continent|ocean|geography|monsoon|atmosphere)\b/.test(low)) {
    return 'Geography';
  }
  if (/\b(supply|demand|inflation|gdp|economy|economic|market|monetary|fiscal)\b/.test(low)) {
    return 'Economics';
  }
  return 'Explore';
}

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const bucket = RATE_BUCKETS.get(clientKey);
  if (!bucket || now >= bucket.resetAt) {
    RATE_BUCKETS.set(clientKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (bucket.count >= RATE_LIMIT_MAX) return false;
  bucket.count++;
  return true;
}

async function fetchWikipediaOpenSearch(query: string): Promise<TopicSuggestion[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2400);
  try {
    const url =
      'https://en.wikipedia.org/w/api.php?' +
      new URLSearchParams({
        action: 'opensearch',
        search: query,
        limit: '6',
        namespace: '0',
        format: 'json',
      }).toString();

    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': 'XpeditionSearch/1.0 (https://xpedition-new.vercel.app; educational-autocomplete)',
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = await res.json();
    const titles: string[] = Array.isArray(data?.[1]) ? data[1] : [];

    const out: TopicSuggestion[] = [];
    for (const rawTitle of titles) {
      const title = String(rawTitle || '').trim();
      if (!title || title.length > 72) continue;
      if (NON_EDU_TITLE_RE.test(title)) continue;
      out.push({
        id: `dyn_${title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
        title,
        subject: inferSubjectFromTitle(title),
        conceptId: null,
        source: 'dynamic',
        score: title.toLowerCase().startsWith(query.toLowerCase()) ? 70 : 54,
        matchRanges: computeHighlightRanges(title, query),
      });
    }
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * GET /api/search/suggest?q=photo&subject=Biology
 *
 * Zero-AI-cost, cached, deduplicated, rate-limited dynamic topic suggestion endpoint.
 * Merges instant local indexed topics with Wikipedia OpenSearch for uncommon/new topics.
 */
export async function GET(request: Request) {
  const t0 = Date.now();
  const { searchParams } = new URL(request.url);
  const rawQ = scrubPii(searchParams.get('q') || '', 80)
    .replace(/[<>"'`\\;|{}[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const subjectFilter = (searchParams.get('subject') || '').trim().slice(0, 40) || null;

  if (rawQ.length < 2) {
    return NextResponse.json(
      { ok: true, query: rawQ, suggestions: [], cached: false, aiCalls: 0, latencyMs: Date.now() - t0 },
      { status: 200, headers: { 'Cache-Control': 'private, max-age=30' } }
    );
  }

  const clientKey = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  if (!checkRateLimit(clientKey)) {
    // Still return local results gracefully under rate limit
    const localOnly = searchLocalTopics(rawQ, { limit: 8, subjectFilter });
    return NextResponse.json(
      { ok: true, query: rawQ, suggestions: localOnly, cached: false, rateLimited: true, aiCalls: 0, latencyMs: Date.now() - t0 },
      { status: 200 }
    );
  }

  const cacheKey = `${rawQ.toLowerCase()}|${(subjectFilter || '').toLowerCase()}`;
  const hit = SUGGEST_CACHE.get(cacheKey);
  if (hit && Date.now() < hit.expiresAt) {
    return NextResponse.json(
      { ok: true, query: rawQ, suggestions: hit.suggestions, cached: true, aiCalls: 0, latencyMs: Date.now() - t0 },
      { status: 200, headers: { 'Cache-Control': 'public, max-age=120' } }
    );
  }

  let promise = IN_FLIGHT.get(cacheKey);
  if (!promise) {
    promise = (async () => {
      const local = searchLocalTopics(rawQ, { limit: 8, subjectFilter });
      // Only hit remote OpenSearch when local high-confidence matches are fewer than 6
      const strongLocal = local.filter((s) => s.score >= 70 && !s.isCorrection);
      const remote = strongLocal.length >= 6 ? [] : await fetchWikipediaOpenSearch(rawQ);

      const merged: TopicSuggestion[] = [];
      const seen = new Set<string>();
      for (const item of [...local, ...remote]) {
        const key = item.title.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        merged.push(item);
        if (merged.length >= 8) break;
      }

      if (SUGGEST_CACHE.size >= CACHE_MAX) {
        const oldest = SUGGEST_CACHE.keys().next().value;
        if (oldest) SUGGEST_CACHE.delete(oldest);
      }
      SUGGEST_CACHE.set(cacheKey, { suggestions: merged, expiresAt: Date.now() + CACHE_TTL_MS });
      return merged;
    })().finally(() => {
      IN_FLIGHT.delete(cacheKey);
    });
    IN_FLIGHT.set(cacheKey, promise);
  }

  const suggestions = await promise;
  return NextResponse.json(
    { ok: true, query: rawQ, suggestions, cached: false, aiCalls: 0, latencyMs: Date.now() - t0 },
    { status: 200, headers: { 'Cache-Control': 'public, max-age=120' } }
  );
}
