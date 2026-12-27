/**
 * XPEDITION Phase 3A.1 — Milestone 3A.1.3: Multi-Provider Educational Multimedia Adapters
 *
 * Implements verified, policy-compliant adapters for:
 *   Provider A — Wikimedia Commons Extended (photos, diagrams, SVG, animated GIF, WebM/OGV video)
 *   Provider B — YouTube Official Data API v3 + IFrame Player (optional, env-gated YOUTUBE_API_KEY;
 *                NEVER scrapes, NEVER downloads/rehosts; includes clearly labeled fixture helper)
 *   Provider C — NASA Image & Video Library (official credential-free API with third-party rights check)
 *   Provider D — Openverse API (open-licensed educational images with strict attribution)
 *   Provider E — Curated OER (PhET CC-BY-4.0 HTML5 sims, OpenStax, MIT OCW — explicit embed rules)
 *   Provider F — Existing XPEDITION Deterministic Visual Engine (`synthesizeVisualSpecV2`)
 */

import crypto from 'crypto';
import { isAcceptableEducationalLicense } from '../wikimediaProvider';
import { synthesizeVisualSpecV2 } from '../visualSpecSynthesizer';
import { PROVIDER_POLICIES } from './quotaCache';
import {
  isAllowedProviderMediaUrl,
  isAuthorizedEmbedUrl,
  isSafeHttpsUrl,
  safeProviderJsonFetch,
  sanitizePlainText,
} from './securityUrlGuard';
import type {
  CommercialUsePermission,
  EducationalDifficulty,
  MultimediaIntentDecision,
  MultimediaIntentInput,
  MultimediaMediaType,
  MultimediaProviderId,
  MultimediaResourceV1,
} from './multimediaTypes';

export interface ProviderSearchContext {
  query: string;
  queryTokens: string[];
  conceptId: string;
  stepId: string;
  intent: MultimediaIntentDecision;
  allowNetwork: boolean;
  useYouTubeFixture?: boolean;
  fetchImpl?: typeof fetch;
}

export interface ProviderSearchOutput {
  provider: MultimediaProviderId;
  status: 'ok' | 'empty' | 'unconfigured' | 'timeout' | 'error' | 'fixture';
  resources: MultimediaResourceV1[];
  error?: string;
}

function makeResourceId(provider: MultimediaProviderId, seed: string): string {
  return `${provider}_${crypto.createHash('sha256').update(seed).digest('hex').slice(0, 14)}`;
}

function expiryIso(provider: MultimediaProviderId, nowMs = Date.now()): string {
  return new Date(nowMs + PROVIDER_POLICIES[provider].ttlHours * 3600 * 1000).toISOString();
}

function defaultFallback(conceptId: string, stepId: string): MultimediaResourceV1['fallbackResource'] {
  return {
    mediaType: 'scientific_diagram',
    title: `Deterministic Smart Board visual for ${conceptId.replace(/_/g, ' ')}`,
    description: `Accessible programmatic diagram and structured explanation for step ${stepId}.`,
  };
}

// ============================================================================
// PROVIDER A — WIKIMEDIA COMMONS EXTENDED (Images, Diagrams, GIFs, Open Videos)
// ============================================================================

const WIKIMEDIA_ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
  'image/gif',
  'video/webm',
  'video/ogg',
  'application/ogg',
]);

export async function searchWikimediaMultimedia(ctx: ProviderSearchContext): Promise<ProviderSearchOutput> {
  if (!ctx.allowNetwork) return { provider: 'wikimedia_commons', status: 'empty', resources: [] };

  const apiUrl =
    'https://commons.wikimedia.org/w/api.php?' +
    new URLSearchParams({
      action: 'query',
      format: 'json',
      generator: 'search',
      gsrnamespace: '6',
      gsrlimit: '8',
      gsrsearch: ctx.query,
      prop: 'imageinfo',
      iiprop: 'url|mime|size|extmetadata',
      iiurlwidth: '960',
    }).toString();

  const fetched = await safeProviderJsonFetch<any>({
    provider: 'wikimedia_commons',
    url: apiUrl,
    timeoutMs: PROVIDER_POLICIES.wikimedia_commons.timeoutMs,
    fetchImpl: ctx.fetchImpl,
  });

  if (!fetched.ok) {
    return {
      provider: 'wikimedia_commons',
      status: fetched.error === 'timeout' ? 'timeout' : 'error',
      resources: [],
      error: fetched.error,
    };
  }

  if (fetched.data?.error) {
    return {
      provider: 'wikimedia_commons',
      status: 'error',
      resources: [],
      error: String(fetched.data.error.code || fetched.data.error.info || 'wikimedia_api_error'),
    };
  }

  const pages = Object.values(fetched.data?.query?.pages || {}) as any[];
  const nowIso = new Date().toISOString();
  const out: MultimediaResourceV1[] = [];

  for (const page of pages) {
    const info = Array.isArray(page?.imageinfo) ? page.imageinfo[0] : null;
    if (!info) continue;

    const mediaUrl = String(info.url || '');
    const thumbUrl = String(info.thumburl || mediaUrl);
    const descUrl = String(info.descriptionurl || '');
    const mime = String(info.mime || '').toLowerCase();
    const size = Number(info.size || 0);
    const width = Number(info.width || 0);
    const height = Number(info.height || 0);

    if (!WIKIMEDIA_ALLOWED_MIMES.has(mime)) continue;
    if (!isAllowedProviderMediaUrl('wikimedia_commons', mediaUrl)) continue;
    if (!isAllowedProviderMediaUrl('wikimedia_commons', descUrl)) continue;
    if (size <= 0 || size > 15 * 1024 * 1024) continue;
    if (!mime.startsWith('video/') && mime !== 'application/ogg' && (width < 240 || height < 180)) continue;

    // Prefer rendered PNG thumbUrl for SVGs so browsers display crisp labeled diagrams safely
    const safeThumb = isAllowedProviderMediaUrl('wikimedia_commons', thumbUrl) ? thumbUrl : null;
    const isSvg = mime === 'image/svg+xml';
    const renderUrl = isSvg && safeThumb ? safeThumb : mediaUrl;

    const ext = info.extmetadata || {};
    const licenseName = sanitizePlainText(ext.LicenseShortName?.value || '', 80);
    if (!isAcceptableEducationalLicense(licenseName)) continue;

    const rawLicUrl = String(ext.LicenseUrl?.value || '').trim();
    const licenseUrl =
      isSafeHttpsUrl(rawLicUrl) && /^https:\/\/(creativecommons\.org|commons\.wikimedia\.org)\//i.test(rawLicUrl)
        ? rawLicUrl
        : 'https://commons.wikimedia.org/wiki/Commons:Licensing';

    const creator = sanitizePlainText(ext.Artist?.value || ext.Credit?.value || 'Wikimedia Commons Contributor', 100);
    const title = sanitizePlainText(String(page.title || '').replace(/^File:/i, '').replace(/\.[a-z0-9]+$/i, ''), 140);
    const description = sanitizePlainText(ext.ImageDescription?.value || title, 280);
    const isGif = mime === 'image/gif';
    const isVideo = mime.startsWith('video/') || mime === 'application/ogg';

    // Down-rank/exclude non-English-only diagram filenames when learner language is English
    const nonEnglishDiagramRe =
      /[-_ (](zh|cn|tw|ja|ko|ru|ar|fa|he|hi|de|fr|es|pt|it|pl|nl|sv|uk|cs|tr|bs|vi|id|th|as|ta|te|ml|kn|bn)(?:[-_][a-z]{2})?[-_ ).]?$|\b(tamil|hindi|telugu|kannada|malayalam|bengali|arabic|russian|chinese|japanese|korean|french|german|spanish|italian|portuguese|polish|turkish|dutch)\b/i;
    const nonLatinScriptRe = /[\u0400-\u04FF\u0600-\u06FF\u0900-\u0DFF\u3000-\u9FFF\uAC00-\uD7AF]/;
    const isNonEnglishOnly =
      ctx.intent.language === 'english' &&
      (nonLatinScriptRe.test(title) || (nonEnglishDiagramRe.test(title) && !/\b(en|english)\b/i.test(title)));
    if (isNonEnglishOnly) continue;

    const mediaType: MultimediaMediaType = isVideo
      ? 'educational_video'
      : isGif
      ? 'gif_animation'
      : isSvg
      ? 'scientific_diagram'
      : 'static_image';

    const durationSeconds = typeof info.duration === 'number' && Number.isFinite(info.duration) ? Math.round(info.duration) : null;

    out.push({
      schemaVersion: '1.0.0',
      resourceId: makeResourceId('wikimedia_commons', mediaUrl),
      conceptId: ctx.conceptId,
      lessonStepId: ctx.stepId,
      mediaType,
      title,
      description,
      provider: 'wikimedia_commons',
      originalSourceUrl: descUrl,
      authorizedEmbedUrl: renderUrl,
      thumbnailUrl: safeThumb,
      creatorOrOrg: creator,
      licenseName,
      licenseUrl,
      attributionText: `${title} — ${creator} (${licenseName}, via Wikimedia Commons).`,
      embeddingPermission: 'allowed',
      commercialUsePermission: 'allowed',
      educationalRelevanceScore: 0.65,
      sourceTrustScore: 0.88,
      difficultyLevel: ctx.intent.difficulty,
      language: ctx.intent.language === 'tamil' ? 'english' : ctx.intent.language,
      durationSeconds,
      verifiedSegment: null,
      retrievedAt: nowIso,
      expiresAt: expiryIso('wikimedia_commons'),
      refreshPolicyHours: PROVIDER_POLICIES.wikimedia_commons.ttlHours,
      accessibility: {
        altText: `${title} (${mediaType.replace(/_/g, ' ')} from Wikimedia Commons)`,
        captionsAvailable: 'unknown',
        transcriptAvailable: 'unknown',
        reducedMotionSafe: !isGif,
        keyboardAccessible: true,
      },
      verificationStatus: 'verified_live',
      metadataRelevanceOnly: true,
      selectionReasonCodes: ['wikimedia_open_license_verified'],
      fallbackResource: defaultFallback(ctx.conceptId, ctx.stepId),
    });
  }

  return {
    provider: 'wikimedia_commons',
    status: out.length > 0 ? 'ok' : 'empty',
    resources: out,
  };
}

// ============================================================================
// PROVIDER B — YOUTUBE OFFICIAL DATA API v3 + IFRAME EMBED (OPTIONAL / FIXTURE)
// ============================================================================

const TRUSTED_YOUTUBE_EDU_CHANNEL_HINTS = [
  'mit opencourseware',
  'khan academy',
  '3blue1brown',
  'veritasium',
  'crashcourse',
  'nasa',
  'ted-ed',
  'kurzgesagt',
  'physics girl',
  'amoeba sisters',
  'profesor',
  'university',
  'academy',
  'institute',
  'science',
];

export function parseIso8601DurationSeconds(iso: string): number | null {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(String(iso || '').trim());
  if (!m) return null;
  const h = Number(m[1] || 0);
  const min = Number(m[2] || 0);
  const s = Number(m[3] || 0);
  return h * 3600 + min * 60 + s;
}

/**
 * Clearly labeled deterministic YouTube fixtures used ONLY when `useYouTubeFixture: true`
 * (automated tests / browser QA when YOUTUBE_API_KEY is absent). NEVER returned as `verified_live`.
 */
const YOUTUBE_VERIFIED_FIXTURES: Array<{
  keywords: RegExp;
  videoId: string;
  title: string;
  channel: string;
  description: string;
  durationSeconds: number;
  mediaType: 'experiment_video' | 'educational_video';
}> = [
  {
    keywords: /electromagnetic induction|faraday|lenz/i,
    videoId: 'tC6E9J925pY',
    title: "Faraday's Law & Electromagnetic Induction Demonstration (Fixture)",
    channel: 'Educational Physics Lab (Fixture)',
    description: 'Moving a magnet through a copper wire coil induces measurable voltage and current.',
    durationSeconds: 245,
    mediaType: 'experiment_video',
  },
  {
    keywords: /doppler/i,
    videoId: 'h4OnBYrbCjY',
    title: 'The Doppler Effect — Moving Wavefronts Explained (Fixture)',
    channel: 'Educational Physics Lab (Fixture)',
    description: 'Visualizing compressed and stretched sound waves from a moving source.',
    durationSeconds: 195,
    mediaType: 'educational_video',
  },
  {
    keywords: /internal combustion|four-stroke|engine/i,
    videoId: 'ZQvfHyfgBtA',
    title: 'Four-Stroke Internal Combustion Engine Cycle (Fixture)',
    channel: 'Mechanical Engineering Open Edu (Fixture)',
    description: 'Intake, compression, power, and exhaust strokes inside an engine cylinder.',
    durationSeconds: 260,
    mediaType: 'educational_video',
  },
];

export async function searchYouTubeOfficial(ctx: ProviderSearchContext): Promise<ProviderSearchOutput> {
  const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
  const nowIso = new Date().toISOString();

  // Optional clearly-labeled fixture path ONLY when explicitly requested in test/QA harness
  if (!apiKey && ctx.useYouTubeFixture) {
    const matched = YOUTUBE_VERIFIED_FIXTURES.filter((f) => f.keywords.test(`${ctx.query} ${ctx.conceptId}`));
    const fixtures: MultimediaResourceV1[] = matched.map((f) => {
      const embedUrl = `https://www.youtube-nocookie.com/embed/${f.videoId}?rel=0&modestbranding=1`;
      return {
        schemaVersion: '1.0.0',
        resourceId: makeResourceId('youtube_official', `fixture_${f.videoId}`),
        conceptId: ctx.conceptId,
        lessonStepId: ctx.stepId,
        mediaType: f.mediaType,
        title: f.title,
        description: f.description,
        provider: 'youtube_official',
        originalSourceUrl: `https://www.youtube.com/watch?v=${f.videoId}`,
        authorizedEmbedUrl: embedUrl,
        thumbnailUrl: `https://i.ytimg.com/vi/${f.videoId}/hqdefault.jpg`,
        creatorOrOrg: f.channel,
        licenseName: 'Standard YouTube License (Official IFrame Embed)',
        licenseUrl: 'https://www.youtube.com/t/terms',
        attributionText: `${f.title} by ${f.channel} via YouTube Official IFrame Player (Test Fixture).`,
        embeddingPermission: 'allowed',
        commercialUsePermission: 'unknown',
        educationalRelevanceScore: 0.78,
        sourceTrustScore: 0.80,
        difficultyLevel: ctx.intent.difficulty,
        language: 'english',
        durationSeconds: f.durationSeconds,
        verifiedSegment: null,
        retrievedAt: nowIso,
        expiresAt: expiryIso('youtube_official'),
        refreshPolicyHours: PROVIDER_POLICIES.youtube_official.ttlHours,
        accessibility: {
          altText: f.title,
          captionsAvailable: 'yes',
          transcriptAvailable: 'unknown',
          reducedMotionSafe: true,
          keyboardAccessible: true,
        },
        verificationStatus: 'verified_fixture',
        metadataRelevanceOnly: true,
        selectionReasonCodes: ['youtube_official_fixture_for_missing_api_key'],
        fallbackResource: defaultFallback(ctx.conceptId, ctx.stepId),
      };
    });
    return {
      provider: 'youtube_official',
      status: fixtures.length > 0 ? 'fixture' : 'empty',
      resources: fixtures,
    };
  }

  if (!apiKey || !ctx.allowNetwork) {
    return {
      provider: 'youtube_official',
      status: 'unconfigured',
      resources: [],
      error: 'YOUTUBE_API_KEY not configured; skipped live YouTube Data API v3 call.',
    };
  }

  // Official YouTube Data API v3 search.list (videoEmbeddable=true, safeSearch=strict, videoCategoryId=27 Education)
  const searchUrl =
    'https://www.googleapis.com/youtube/v3/search?' +
    new URLSearchParams({
      part: 'snippet',
      type: 'video',
      q: ctx.query,
      maxResults: '5',
      safeSearch: 'strict',
      videoEmbeddable: 'true',
      videoSyndicated: 'true',
      relevanceLanguage: ctx.intent.language === 'tamil' ? 'ta' : 'en',
      key: apiKey,
    }).toString();

  const searchRes = await safeProviderJsonFetch<any>({
    provider: 'youtube_official',
    url: searchUrl,
    timeoutMs: PROVIDER_POLICIES.youtube_official.timeoutMs,
    fetchImpl: ctx.fetchImpl,
  });

  if (!searchRes.ok) {
    return {
      provider: 'youtube_official',
      status: searchRes.error === 'timeout' ? 'timeout' : 'error',
      resources: [],
      error: searchRes.error,
    };
  }

  const videoIds = (searchRes.data?.items || [])
    .map((it: any) => String(it?.id?.videoId || ''))
    .filter((id: string) => /^[A-Za-z0-9_-]{11}$/.test(id))
    .slice(0, 5);

  if (videoIds.length === 0) {
    return { provider: 'youtube_official', status: 'empty', resources: [] };
  }

  // Verify actual embeddability, public privacy status, duration, and captions via videos.list (1 quota unit)
  const detailsUrl =
    'https://www.googleapis.com/youtube/v3/videos?' +
    new URLSearchParams({
      part: 'snippet,contentDetails,status',
      id: videoIds.join(','),
      key: apiKey,
    }).toString();

  const detailsRes = await safeProviderJsonFetch<any>({
    provider: 'youtube_official',
    url: detailsUrl,
    timeoutMs: PROVIDER_POLICIES.youtube_official.timeoutMs,
    fetchImpl: ctx.fetchImpl,
  });

  if (!detailsRes.ok) {
    return {
      provider: 'youtube_official',
      status: detailsRes.error === 'timeout' ? 'timeout' : 'error',
      resources: [],
      error: detailsRes.error,
    };
  }

  const out: MultimediaResourceV1[] = [];
  for (const item of detailsRes.data?.items || []) {
    const id = String(item?.id || '');
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) continue;
    if (item?.status?.embeddable !== true || item?.status?.privacyStatus !== 'public') continue;

    const duration = parseIso8601DurationSeconds(item?.contentDetails?.duration || '');
    if (duration !== null && (duration < 20 || duration > 1800)) continue;

    const embedUrl = `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&enablejsapi=1`;
    if (!isAuthorizedEmbedUrl(embedUrl)) continue;

    const title = sanitizePlainText(item?.snippet?.title || '', 140);
    const description = sanitizePlainText(item?.snippet?.description || '', 280);
    const channel = sanitizePlainText(item?.snippet?.channelTitle || 'YouTube Educator', 100);
    const isEduChannel = TRUSTED_YOUTUBE_EDU_CHANNEL_HINTS.some((h) => channel.toLowerCase().includes(h));
    const hasCaptions = item?.contentDetails?.caption === 'true' ? 'yes' : 'unknown';
    const licenseRaw = String(item?.status?.license || 'youtube');
    const licenseName = licenseRaw === 'creativeCommon' ? 'CC BY 3.0 (YouTube)' : 'Standard YouTube License';
    const thumb = item?.snippet?.thumbnails?.high?.url || item?.snippet?.thumbnails?.default?.url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

    out.push({
      schemaVersion: '1.0.0',
      resourceId: makeResourceId('youtube_official', id),
      conceptId: ctx.conceptId,
      lessonStepId: ctx.stepId,
      mediaType: ctx.intent.realWorldDemoBeneficial ? 'experiment_video' : 'educational_video',
      title,
      description,
      provider: 'youtube_official',
      originalSourceUrl: `https://www.youtube.com/watch?v=${id}`,
      authorizedEmbedUrl: embedUrl,
      thumbnailUrl: isAllowedProviderMediaUrl('youtube_official', thumb) ? thumb : null,
      creatorOrOrg: channel,
      licenseName,
      licenseUrl: 'https://www.youtube.com/t/terms',
      attributionText: `${title} — ${channel} via YouTube Official IFrame Player (${licenseName}).`,
      embeddingPermission: 'allowed',
      commercialUsePermission: licenseRaw === 'creativeCommon' ? 'allowed' : 'unknown',
      educationalRelevanceScore: 0.72,
      sourceTrustScore: isEduChannel ? 0.88 : 0.68,
      difficultyLevel: ctx.intent.difficulty,
      language: ctx.intent.language,
      durationSeconds: duration,
      verifiedSegment: null,
      retrievedAt: nowIso,
      expiresAt: expiryIso('youtube_official'),
      refreshPolicyHours: PROVIDER_POLICIES.youtube_official.ttlHours,
      accessibility: {
        altText: `${title} — educational video by ${channel}`,
        captionsAvailable: hasCaptions,
        transcriptAvailable: 'unknown',
        reducedMotionSafe: true,
        keyboardAccessible: true,
      },
      verificationStatus: 'verified_live',
      metadataRelevanceOnly: true,
      selectionReasonCodes: [
        'youtube_api_embeddable_verified',
        ...(isEduChannel ? ['trusted_educational_channel_signal'] : []),
      ],
      fallbackResource: defaultFallback(ctx.conceptId, ctx.stepId),
    });
  }

  return {
    provider: 'youtube_official',
    status: out.length > 0 ? 'ok' : 'empty',
    resources: out,
  };
}

// ============================================================================
// PROVIDER C — NASA IMAGE AND VIDEO LIBRARY (OFFICIAL CREDENTIAL-FREE API)
// ============================================================================

const NASA_THIRD_PARTY_RIGHTS_RE = /\b(copyright|©|all rights reserved|getty|ap photo|reuters|courtesy of|permission required)\b/i;

export async function searchNasaLibrary(ctx: ProviderSearchContext): Promise<ProviderSearchOutput> {
  if (!ctx.allowNetwork) return { provider: 'nasa_library', status: 'empty', resources: [] };

  const apiUrl =
    'https://images-api.nasa.gov/search?' +
    new URLSearchParams({
      q: ctx.query,
      media_type: 'image',
      page_size: '6',
    }).toString();

  const fetched = await safeProviderJsonFetch<any>({
    provider: 'nasa_library',
    url: apiUrl,
    timeoutMs: PROVIDER_POLICIES.nasa_library.timeoutMs,
    fetchImpl: ctx.fetchImpl,
  });

  if (!fetched.ok) {
    return {
      provider: 'nasa_library',
      status: fetched.error === 'timeout' ? 'timeout' : 'error',
      resources: [],
      error: fetched.error,
    };
  }

  const items = fetched.data?.collection?.items || [];
  const nowIso = new Date().toISOString();
  const out: MultimediaResourceV1[] = [];

  for (const item of items.slice(0, 6)) {
    const meta = Array.isArray(item?.data) ? item.data[0] : null;
    const links = Array.isArray(item?.links) ? item.links : [];
    const imgLink = links.find((l: any) => l?.render === 'image' && typeof l?.href === 'string')?.href || '';
    if (!meta || !isAllowedProviderMediaUrl('nasa_library', imgLink)) continue;

    const nasaId = sanitizePlainText(meta.nasa_id || '', 80);
    if (!nasaId) continue;

    const title = sanitizePlainText(meta.title || nasaId, 140);
    const description = sanitizePlainText(meta.description || meta.description_508 || title, 280);
    const center = sanitizePlainText(meta.center || meta.secondary_creator || 'NASA', 80);
    const rightsNote = `${meta.secondary_creator || ''} ${meta.description || ''}`;
    const hasThirdPartyException = NASA_THIRD_PARTY_RIGHTS_RE.test(rightsNote);

    const commercialUsePermission: CommercialUsePermission = hasThirdPartyException ? 'unknown' : 'allowed';
    const licenseName = hasThirdPartyException
      ? 'NASA Media (Verify Third-Party Credit)'
      : 'Public Domain (NASA Media Usage Guidelines)';

    out.push({
      schemaVersion: '1.0.0',
      resourceId: makeResourceId('nasa_library', nasaId),
      conceptId: ctx.conceptId,
      lessonStepId: ctx.stepId,
      mediaType: 'static_image',
      title,
      description,
      provider: 'nasa_library',
      originalSourceUrl: `https://images.nasa.gov/details/${encodeURIComponent(nasaId)}`,
      authorizedEmbedUrl: imgLink,
      thumbnailUrl: imgLink,
      creatorOrOrg: center.startsWith('NASA') ? center : `NASA / ${center}`,
      licenseName,
      licenseUrl: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
      attributionText: `${title} — Courtesy ${center.startsWith('NASA') ? center : `NASA (${center})`}.`,
      embeddingPermission: 'allowed',
      commercialUsePermission,
      educationalRelevanceScore: 0.72,
      sourceTrustScore: 0.94,
      difficultyLevel: ctx.intent.difficulty,
      language: 'english',
      durationSeconds: null,
      verifiedSegment: null,
      retrievedAt: nowIso,
      expiresAt: expiryIso('nasa_library'),
      refreshPolicyHours: PROVIDER_POLICIES.nasa_library.ttlHours,
      accessibility: {
        altText: sanitizePlainText(meta.description_508 || title, 180),
        captionsAvailable: 'unknown',
        transcriptAvailable: 'unknown',
        reducedMotionSafe: true,
        keyboardAccessible: true,
      },
      verificationStatus: 'verified_live',
      metadataRelevanceOnly: true,
      selectionReasonCodes: [
        'nasa_official_library',
        ...(hasThirdPartyException ? ['nasa_third_party_rights_flagged_unknown'] : ['nasa_public_domain_guideline']),
      ],
      fallbackResource: defaultFallback(ctx.conceptId, ctx.stepId),
    });
  }

  return {
    provider: 'nasa_library',
    status: out.length > 0 ? 'ok' : 'empty',
    resources: out,
  };
}

// ============================================================================
// PROVIDER D — OPENVERSE OFFICIAL API (OPEN-LICENSED IMAGES)
// ============================================================================

export async function searchOpenverseImages(ctx: ProviderSearchContext): Promise<ProviderSearchOutput> {
  if (!ctx.allowNetwork) return { provider: 'openverse', status: 'empty', resources: [] };

  const apiUrl =
    'https://api.openverse.org/v1/images/?' +
    new URLSearchParams({
      q: ctx.query,
      license: 'cc0,pdm,by,by-sa',
      page_size: '6',
      mature: 'false',
    }).toString();

  const fetched = await safeProviderJsonFetch<any>({
    provider: 'openverse',
    url: apiUrl,
    timeoutMs: PROVIDER_POLICIES.openverse.timeoutMs,
    fetchImpl: ctx.fetchImpl,
  });

  if (!fetched.ok) {
    return {
      provider: 'openverse',
      status: fetched.error === 'timeout' ? 'timeout' : 'error',
      resources: [],
      error: fetched.error,
    };
  }

  const results = Array.isArray(fetched.data?.results) ? fetched.data.results : [];
  const nowIso = new Date().toISOString();
  const out: MultimediaResourceV1[] = [];

  for (const item of results.slice(0, 6)) {
    const imgUrl = String(item?.url || '');
    const thumbUrl = String(item?.thumbnail || imgUrl);
    const landingUrl = String(item?.foreign_landing_url || '');
    const licenseCode = String(item?.license || '').toLowerCase();
    const licenseVer = String(item?.license_version || '').trim();
    if (!['cc0', 'pdm', 'by', 'by-sa'].includes(licenseCode)) continue;
    if (!isAllowedProviderMediaUrl('openverse', imgUrl) || !isSafeHttpsUrl(landingUrl)) continue;

    const title = sanitizePlainText(item?.title || ctx.query, 140);
    const creator = sanitizePlainText(item?.creator || item?.source || 'Openverse Contributor', 100);
    const licenseName =
      licenseCode === 'pdm'
        ? 'Public Domain Mark'
        : licenseCode === 'cc0'
        ? 'CC0 1.0'
        : `CC ${licenseCode.toUpperCase()}${licenseVer ? ` ${licenseVer}` : ''}`;
    const licenseUrl = isSafeHttpsUrl(String(item?.license_url || '')) ? String(item.license_url) : null;
    const attribution = sanitizePlainText(
      item?.attribution || `"${title}" by ${creator} is licensed under ${licenseName} (via Openverse).`,
      240
    );

    out.push({
      schemaVersion: '1.0.0',
      resourceId: makeResourceId('openverse', String(item?.id || imgUrl)),
      conceptId: ctx.conceptId,
      lessonStepId: ctx.stepId,
      mediaType: 'static_image',
      title,
      description: sanitizePlainText(item?.category || title, 200),
      provider: 'openverse',
      originalSourceUrl: landingUrl,
      authorizedEmbedUrl: imgUrl,
      thumbnailUrl: isSafeHttpsUrl(thumbUrl) ? thumbUrl : null,
      creatorOrOrg: creator,
      licenseName,
      licenseUrl,
      attributionText: attribution,
      embeddingPermission: 'allowed',
      commercialUsePermission: 'allowed',
      educationalRelevanceScore: 0.62,
      sourceTrustScore: 0.80,
      difficultyLevel: ctx.intent.difficulty,
      language: 'english',
      durationSeconds: null,
      verifiedSegment: null,
      retrievedAt: nowIso,
      expiresAt: expiryIso('openverse'),
      refreshPolicyHours: PROVIDER_POLICIES.openverse.ttlHours,
      accessibility: {
        altText: `${title} (${licenseName} via Openverse)`,
        captionsAvailable: 'unknown',
        transcriptAvailable: 'unknown',
        reducedMotionSafe: true,
        keyboardAccessible: true,
      },
      verificationStatus: 'verified_live',
      metadataRelevanceOnly: true,
      selectionReasonCodes: ['openverse_open_license_verified'],
      fallbackResource: defaultFallback(ctx.conceptId, ctx.stepId),
    });
  }

  return {
    provider: 'openverse',
    status: out.length > 0 ? 'ok' : 'empty',
    resources: out,
  };
}

// ============================================================================
// PROVIDER E — CURATED OPEN EDUCATIONAL RESOURCES (PhET, OpenStax, MIT OCW)
// ============================================================================

interface CuratedOerEntry {
  id: string;
  match: RegExp;
  title: string;
  description: string;
  mediaType: MultimediaMediaType;
  org: string;
  originalSourceUrl: string;
  authorizedEmbedUrl: string | null;
  licenseName: string;
  licenseUrl: string;
  embeddingPermission: 'allowed' | 'external_link_only';
  commercialUsePermission: CommercialUsePermission;
  difficulty: EducationalDifficulty;
}

const VERIFIED_OER_CATALOG: readonly CuratedOerEntry[] = [
  {
    id: 'phet_faradays_law',
    match: /electromagnetic induction|faraday|lenz|magnetic flux/i,
    title: "PhET: Faraday's Law Interactive Simulation",
    description: 'Move a bar magnet near single and double coils to observe induced voltage, current direction, and magnetic field lines.',
    mediaType: 'interactive_simulation',
    org: 'PhET Interactive Simulations (University of Colorado Boulder)',
    originalSourceUrl: 'https://phet.colorado.edu/en/simulations/faradays-law',
    authorizedEmbedUrl: 'https://phet.colorado.edu/sims/html/faradays-law/latest/faradays-law_en.html',
    licenseName: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    embeddingPermission: 'allowed',
    commercialUsePermission: 'allowed',
    difficulty: 'intermediate',
  },
  {
    id: 'phet_projectile_motion',
    match: /projectile motion|parabolic trajectory/i,
    title: 'PhET: Projectile Motion Simulation',
    description: 'Launch projectiles with variable angle, initial speed, mass, and optional air resistance.',
    mediaType: 'interactive_simulation',
    org: 'PhET Interactive Simulations (University of Colorado Boulder)',
    originalSourceUrl: 'https://phet.colorado.edu/en/simulations/projectile-motion',
    authorizedEmbedUrl: 'https://phet.colorado.edu/sims/html/projectile-motion/latest/projectile-motion_en.html',
    licenseName: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    embeddingPermission: 'allowed',
    commercialUsePermission: 'allowed',
    difficulty: 'intermediate',
  },
  {
    id: 'phet_wave_interference',
    match: /wave interference|doppler|superposition|sound wave/i,
    title: 'PhET: Wave Interference Simulation',
    description: 'Explore constructive and destructive interference in water, sound, and light waves.',
    mediaType: 'interactive_simulation',
    org: 'PhET Interactive Simulations (University of Colorado Boulder)',
    originalSourceUrl: 'https://phet.colorado.edu/en/simulations/wave-interference',
    authorizedEmbedUrl: 'https://phet.colorado.edu/sims/html/wave-interference/latest/wave-interference_en.html',
    licenseName: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    embeddingPermission: 'allowed',
    commercialUsePermission: 'allowed',
    difficulty: 'intermediate',
  },
  {
    id: 'phet_molecule_shapes',
    match: /chemical bonding|molecular geometry|vsepr|water molecule/i,
    title: 'PhET: Molecule Shapes 3D Simulation',
    description: 'Build molecules interactively to inspect bond angles and lone-pair repulsion in 3D.',
    mediaType: 'external_3d_resource',
    org: 'PhET Interactive Simulations (University of Colorado Boulder)',
    originalSourceUrl: 'https://phet.colorado.edu/en/simulations/molecule-shapes',
    authorizedEmbedUrl: 'https://phet.colorado.edu/sims/html/molecule-shapes/latest/molecule-shapes_en.html',
    licenseName: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    embeddingPermission: 'allowed',
    commercialUsePermission: 'allowed',
    difficulty: 'intermediate',
  },
  {
    id: 'phet_circuit_kit',
    match: /electrical circuit|ohm'?s law|kirchhoff|resistor/i,
    title: 'PhET: Circuit Construction Kit DC',
    description: 'Wire batteries, bulbs, resistors, and switches while measuring voltage and current.',
    mediaType: 'interactive_simulation',
    org: 'PhET Interactive Simulations (University of Colorado Boulder)',
    originalSourceUrl: 'https://phet.colorado.edu/en/simulations/circuit-construction-kit-dc',
    authorizedEmbedUrl: 'https://phet.colorado.edu/sims/html/circuit-construction-kit-dc/latest/circuit-construction-kit-dc_en.html',
    licenseName: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    embeddingPermission: 'allowed',
    commercialUsePermission: 'allowed',
    difficulty: 'beginner',
  },
  {
    id: 'openstax_biology_photosynthesis',
    match: /photosynthesis|chloroplast|calvin cycle/i,
    title: 'OpenStax Biology 2e — Photosynthesis',
    description: 'Peer-reviewed open textbook chapter covering light-dependent reactions and the Calvin cycle.',
    mediaType: 'educational_illustration',
    org: 'OpenStax (Rice University)',
    originalSourceUrl: 'https://openstax.org/books/biology-2e/pages/8-1-overview-of-photosynthesis',
    authorizedEmbedUrl: null,
    licenseName: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    embeddingPermission: 'external_link_only',
    commercialUsePermission: 'allowed',
    difficulty: 'intermediate',
  },
  {
    id: 'openstax_anatomy_circulation',
    match: /blood circulation|human heart|cardiac/i,
    title: 'OpenStax Anatomy & Physiology 2e — Cardiovascular System',
    description: 'Peer-reviewed open educational reference on pulmonary and systemic blood circulation.',
    mediaType: 'educational_illustration',
    org: 'OpenStax (Rice University)',
    originalSourceUrl: 'https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy',
    authorizedEmbedUrl: null,
    licenseName: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    embeddingPermission: 'external_link_only',
    commercialUsePermission: 'allowed',
    difficulty: 'intermediate',
  },
  {
    id: 'mit_ocw_algorithms',
    match: /sorting algorithm|binary search|graph traversal|hash table|operating system/i,
    title: 'MIT OpenCourseWare — Introduction to Algorithms',
    description: 'Open lecture notes and algorithmic analyses (CC BY-NC-SA 4.0 — external educational link only).',
    mediaType: 'scientific_diagram',
    org: 'MIT OpenCourseWare',
    originalSourceUrl: 'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/',
    authorizedEmbedUrl: null,
    licenseName: 'CC BY-NC-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
    embeddingPermission: 'external_link_only',
    commercialUsePermission: 'non_commercial',
    difficulty: 'advanced',
  },
];

export function searchCuratedOer(ctx: ProviderSearchContext): ProviderSearchOutput {
  const target = `${ctx.query} ${ctx.conceptId}`;
  const nowIso = new Date().toISOString();
  const out: MultimediaResourceV1[] = [];

  for (const entry of VERIFIED_OER_CATALOG) {
    if (!entry.match.test(target)) continue;
    if (entry.authorizedEmbedUrl && !isAuthorizedEmbedUrl(entry.authorizedEmbedUrl)) continue;
    out.push({
      schemaVersion: '1.0.0',
      resourceId: makeResourceId('oer_curated', entry.id),
      conceptId: ctx.conceptId,
      lessonStepId: ctx.stepId,
      mediaType: entry.mediaType,
      title: entry.title,
      description: entry.description,
      provider: 'oer_curated',
      originalSourceUrl: entry.originalSourceUrl,
      authorizedEmbedUrl: entry.authorizedEmbedUrl,
      thumbnailUrl: null,
      creatorOrOrg: entry.org,
      licenseName: entry.licenseName,
      licenseUrl: entry.licenseUrl,
      attributionText: `${entry.title} — ${entry.org} (${entry.licenseName}).`,
      embeddingPermission: entry.embeddingPermission,
      commercialUsePermission: entry.commercialUsePermission,
      educationalRelevanceScore: 0.86,
      sourceTrustScore: 0.96,
      difficultyLevel: entry.difficulty,
      language: 'english',
      durationSeconds: null,
      verifiedSegment: null,
      retrievedAt: nowIso,
      expiresAt: expiryIso('oer_curated'),
      refreshPolicyHours: PROVIDER_POLICIES.oer_curated.ttlHours,
      accessibility: {
        altText: entry.title,
        captionsAvailable: 'unknown',
        transcriptAvailable: 'unknown',
        reducedMotionSafe: true,
        keyboardAccessible: true,
      },
      verificationStatus: entry.embeddingPermission === 'allowed' ? 'verified_deterministic' : 'external_link_only',
      metadataRelevanceOnly: false,
      selectionReasonCodes: ['verified_oer_institution', entry.embeddingPermission === 'allowed' ? 'phet_cc_by_embed_permitted' : 'external_link_only_policy'],
      fallbackResource: defaultFallback(ctx.conceptId, ctx.stepId),
    });
  }

  return {
    provider: 'oer_curated',
    status: out.length > 0 ? 'ok' : 'empty',
    resources: out,
  };
}

// ============================================================================
// PROVIDER F — EXISTING XPEDITION DETERMINISTIC VISUAL ENGINE
// ============================================================================

export function buildLocalDeterministicResource(input: MultimediaIntentInput, intent: MultimediaIntentDecision): MultimediaResourceV1 {
  const synth = synthesizeVisualSpecV2({
    conceptSlug: input.conceptSlug,
    conceptName: input.conceptName,
    subject: input.subject,
    stepId: input.stepId,
    stepNumber: input.stepNumber ?? 1,
    stepTitle: input.stepTitle,
    learningObjective: input.learningObjective,
    conciseTheory: input.conciseTheory,
  });

  const mappedMediaType: MultimediaMediaType =
    synth.spec.kind === 'math_graph' || synth.spec.kind === 'interactive_chart'
      ? 'math_graph'
      : synth.spec.kind === 'scientific_simulation'
      ? 'interactive_simulation'
      : synth.spec.kind === 'procedural_3d'
      ? 'procedural_3d'
      : intent.isAbstractOrLowVisual
      ? 'text_fallback'
      : 'scientific_diagram';

  const nowIso = new Date().toISOString();
  return {
    schemaVersion: '1.0.0',
    resourceId: makeResourceId('xpedition_deterministic', `${input.conceptSlug}::${input.stepId}::${synth.spec.kind}`),
    conceptId: input.conceptSlug,
    lessonStepId: input.stepId,
    mediaType: mappedMediaType,
    title: synth.spec.title,
    description: synth.spec.caption || synth.spec.explanation,
    provider: 'xpedition_deterministic',
    originalSourceUrl: `https://xpedition-new.vercel.app/class/${encodeURIComponent(input.conceptSlug)}`,
    authorizedEmbedUrl: null,
    thumbnailUrl: null,
    creatorOrOrg: 'XPEDITION XIRA Vision Deterministic Engine',
    licenseName: 'XPEDITION Original Programmatic Visual',
    licenseUrl: null,
    attributionText: 'Deterministic educational visual rendered locally by XPEDITION XIRA Vision.',
    embeddingPermission: 'allowed',
    commercialUsePermission: 'allowed',
    educationalRelevanceScore: synth.matched ? 0.90 : 0.72,
    sourceTrustScore: 0.95,
    difficultyLevel: intent.difficulty,
    language: intent.language,
    durationSeconds: null,
    verifiedSegment: null,
    retrievedAt: nowIso,
    expiresAt: expiryIso('xpedition_deterministic'),
    refreshPolicyHours: PROVIDER_POLICIES.xpedition_deterministic.ttlHours,
    accessibility: {
      altText: synth.spec.altText,
      captionsAvailable: 'yes',
      transcriptAvailable: 'yes',
      reducedMotionSafe: true,
      keyboardAccessible: true,
    },
    verificationStatus: 'verified_deterministic',
    metadataRelevanceOnly: false,
    selectionReasonCodes: ['deterministic_local_engine', `tier_${synth.tier}`],
    fallbackResource: defaultFallback(input.conceptSlug, input.stepId),
  };
}
