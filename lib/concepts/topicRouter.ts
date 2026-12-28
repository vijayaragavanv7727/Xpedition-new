/**
 * XPEDITION Phase 7C-R — Centralized Universal Topic-to-Classroom Router
 *
 * Separates human-readable Display Names from canonical Concept IDs:
 *   - Resolves existing catalogue concepts & aliases synchronously (zero AI calls)
 *   - Generates deterministic, URL-safe, duplicate-free stable concept IDs for
 *     arbitrary educational topics containing spaces, parentheses, ampersands,
 *     hyphens, programming symbols (C++, C#, .NET, Node.js), Unicode, and
 *     abbreviations (DBMS, SQL, DSA, OOP, OS, AI & DS, etc.)
 *   - Strictly rejects empty, malformed, control-character, XSS, path-traversal,
 *     and SQL-injection inputs before routing
 *   - Preserves 100% backward compatibility with existing `/class?concept=<id>`
 *     and `/class/<id>` links (including legacy URLs that passed display names)
 */

import { listCanonicalConcepts, lookupConcept, normalizeConceptId } from './conceptRegistry';
import type { ClassIntent } from './types';

export const MAX_TOPIC_QUERY_LENGTH = 140;

export interface ResolvedTopicRoute {
  valid: true;
  kind: 'curated' | 'dynamic';
  /** Safe canonical or stable concept slug (`[a-z0-9_]+`, <= 96 chars) */
  conceptId: string;
  /** Clean human-readable display name for UI & Universal Lesson Engine */
  displayName: string;
  /** Query string sent to Universal Lesson Engine when `kind === 'dynamic'` */
  query: string;
  /** Canonical classroom href */
  href: string;
}

export interface RejectedTopicRoute {
  valid: false;
  reason: 'empty' | 'malformed' | 'unsafe' | 'too_long';
  message: string;
}

export type TopicRouteResult = ResolvedTopicRoute | RejectedTopicRoute;

const UNSAFE_INPUT_PATTERNS: RegExp[] = [
  /[\u0000-\u001F\u007F]/, // ASCII control characters
  /<\s*\/?\s*(script|iframe|object|embed|svg|img|style|link|meta)\b/i,
  /\b(javascript|vbscript|data)\s*:/i,
  /\bon[a-z]+\s*=/i,
  /(?:^|[\\/])\.\.(?:[\\/]|$)/, // path traversal
  /;\s*(drop|delete|truncate|alter|insert|update)\s+/i,
  /\bunion\s+(?:all\s+)?select\b/i,
];

/** Well-known educational abbreviations mapped to clean expanded queries for dynamic generation. */
const ABBREVIATION_EXPANSIONS: Record<string, string> = {
  dbms: 'Database Management Systems (DBMS)',
  'dbms_and_sql': 'Database Management Systems (DBMS & SQL)',
  dsa: 'Data Structures & Algorithms (DSA)',
  oop: 'Object-Oriented Programming (OOP)',
  oops: 'Object-Oriented Programming (OOP)',
  os: 'Operating Systems',
  cn: 'Computer Networks',
  sql: 'SQL & Relational Databases',
  'ai_and_ds': 'Artificial Intelligence & Data Science',
  ai: 'Artificial Intelligence',
  ml: 'Machine Learning',
  dl: 'Deep Learning',
  nlp: 'Natural Language Processing',
  cpp: 'C++ Programming',
  csharp: 'C# Programming',
  dotnet: '.NET Framework & C#',
  nodejs: 'Node.js Runtime',
  nextjs: 'Next.js Framework',
  html: 'HTML Web Fundamentals',
  css: 'CSS Styling & Layout',
  js: 'JavaScript Programming',
  ts: 'TypeScript Programming',
  tcp_ip: 'TCP/IP Networking',
  http: 'HTTP & Web Protocols',
  dna: 'DNA Structure & Replication',
  rna: 'RNA & Protein Synthesis',
  atp: 'ATP & Cellular Energy',
  pid: 'PID Control Systems',
};

function shortStableHash(input: string): string {
  // Deterministic 32-bit FNV-1a hex hash (works identically in browser & Node.js)
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Validates that a raw topic input is safe and non-empty.
 */
export function validateRawTopicInput(raw: unknown): { ok: true; cleaned: string } | RejectedTopicRoute {
  if (typeof raw !== 'string') {
    return { valid: false, reason: 'empty', message: 'No educational topic was provided.' };
  }
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return { valid: false, reason: 'empty', message: 'Please enter an educational topic.' };
  }
  if (cleaned.length > MAX_TOPIC_QUERY_LENGTH) {
    return {
      valid: false,
      reason: 'too_long',
      message: `Topic name is too long (maximum ${MAX_TOPIC_QUERY_LENGTH} characters).`,
    };
  }
  for (const pat of UNSAFE_INPUT_PATTERNS) {
    if (pat.test(cleaned)) {
      return {
        valid: false,
        reason: 'unsafe',
        message: 'The concept link contains invalid or unsupported characters.',
      };
    }
  }
  // Must contain at least one letter or digit in any Unicode script
  if (!/[\p{L}\p{N}]/u.test(cleaned)) {
    return {
      valid: false,
      reason: 'malformed',
      message: 'Please provide a recognizable educational concept name.',
    };
  }
  return { ok: true, cleaned };
}

/**
 * Converts any valid educational topic title or symbol-rich name (e.g.
 * "Database Management Systems (DBMS & SQL)", "Data Structures & Algorithms (DSA)",
 * "C++", "C#", "AI & DS", "Newton's Laws", Unicode topics) into a deterministic,
 * URL-safe canonical slug (`^[a-z0-9_]+$`, <= 80 chars).
 */
export function toStableConceptSlug(displayOrId: string): string {
  const pre = displayOrId
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  // Preserve technical language/STEM tokens before stripping punctuation
  const tokenSafe = pre
    .replace(/\bc\+\+/g, 'cpp')
    .replace(/\bc#/g, 'csharp')
    .replace(/\bf#/g, 'fsharp')
    .replace(/\.net\b/g, 'dotnet')
    .replace(/\bnode\.js\b/g, 'nodejs')
    .replace(/\bnext\.js\b/g, 'nextjs')
    .replace(/\bvue\.js\b/g, 'vuejs')
    .replace(/\breact\.js\b/g, 'reactjs')
    .replace(/&/g, ' and ')
    .replace(/[’']/g, '')
    .replace(/[()[\]{},:;—–\-/+\\|?!."`~*=@$%^<>]+/g, ' ')
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (tokenSafe && tokenSafe.length >= 2) {
    return tokenSafe.slice(0, 76).replace(/_+$/g, '');
  }
  if (tokenSafe.length === 1 && /[a-z0-9]/.test(tokenSafe)) {
    return `topic_${tokenSafe}_${shortStableHash(displayOrId).slice(0, 6)}`;
  }
  // Pure non-Latin Unicode topic (e.g. Tamil, Hindi, Japanese): deterministic hash slug
  return `topic_u_${shortStableHash(displayOrId)}`;
}

let titleIndexCache: Map<string, string> | null = null;
function getTitleToCanonicalIdMap(): Map<string, string> {
  if (titleIndexCache) return titleIndexCache;
  const map = new Map<string, string>();
  for (const c of listCanonicalConcepts()) {
    map.set(c.title.toLowerCase().trim(), c.id);
    map.set(toStableConceptSlug(c.title), c.id);
    for (const alias of c.aliases || []) {
      map.set(alias.toLowerCase().trim(), c.id);
      map.set(toStableConceptSlug(alias), c.id);
    }
  }
  titleIndexCache = map;
  return map;
}

/**
 * Resolves any concept ID, autocomplete selection, or free-text display name
 * into a validated, canonical classroom route.
 */
export function resolveTopicRoute(
  rawConceptIdOrQuery: unknown,
  rawDisplayQuery?: unknown,
  options?: { intent?: ClassIntent; step?: string | number | null }
): TopicRouteResult {
  const primaryCheck = validateRawTopicInput(rawConceptIdOrQuery);
  const displayCheck =
    typeof rawDisplayQuery === 'string' && rawDisplayQuery.trim()
      ? validateRawTopicInput(rawDisplayQuery)
      : null;

  if (!('ok' in primaryCheck)) {
    // If primary concept param is empty/invalid but display query is valid, fall back to display query
    if (displayCheck && 'ok' in displayCheck) {
      return resolveTopicRoute(displayCheck.cleaned, undefined, options);
    }
    return primaryCheck;
  }

  if (displayCheck && !('ok' in displayCheck)) {
    return displayCheck;
  }

  const rawPrimary = primaryCheck.cleaned;
  const rawDisplay = displayCheck && 'ok' in displayCheck ? displayCheck.cleaned : '';

  // 1. Direct canonical registry lookup (fast exact match for curated lessons)
  const strictNorm = normalizeConceptId(rawPrimary);
  if (strictNorm) {
    const direct = lookupConcept(strictNorm);
    if (direct && direct.concept.hasClassLesson) {
      return buildCuratedRoute(direct.concept.id, direct.concept.title, options);
    }
  }

  // 2. Stable slug + title/alias lookup against catalogue (prevents duplicate records)
  const stableSlug = toStableConceptSlug(rawPrimary);
  const bySlug = lookupConcept(stableSlug);
  if (bySlug && bySlug.concept.hasClassLesson) {
    return buildCuratedRoute(bySlug.concept.id, bySlug.concept.title, options);
  }

  const titleMap = getTitleToCanonicalIdMap();
  const matchedByTitle =
    titleMap.get(rawPrimary.toLowerCase()) ||
    titleMap.get(stableSlug) ||
    (rawDisplay ? titleMap.get(rawDisplay.toLowerCase()) || titleMap.get(toStableConceptSlug(rawDisplay)) : undefined);
  if (matchedByTitle) {
    const curated = lookupConcept(matchedByTitle);
    if (curated && curated.concept.hasClassLesson) {
      return buildCuratedRoute(curated.concept.id, curated.concept.title, options);
    }
  }

  // 3. Valid educational topic not in static catalogue -> route to Universal Lesson Engine
  const expandedAbbr = ABBREVIATION_EXPANSIONS[stableSlug];
  const displayName = rawDisplay || expandedAbbr || rawPrimary.replace(/_/g, ' ').trim();
  const query = rawDisplay || expandedAbbr || rawPrimary.replace(/_/g, ' ').trim();

  const params = new URLSearchParams({ concept: stableSlug });
  if (query && query.toLowerCase() !== stableSlug.replace(/_/g, ' ')) {
    params.set('q', query);
  }
  if (options?.intent && options.intent !== 'learn') {
    params.set('intent', options.intent);
  }
  if (options?.step !== undefined && options?.step !== null && String(options.step).trim()) {
    params.set('step', String(options.step).trim());
  }

  return {
    valid: true,
    kind: 'dynamic',
    conceptId: stableSlug,
    displayName,
    query,
    href: `/class?${params.toString()}`,
  };
}

function buildCuratedRoute(
  conceptId: string,
  displayName: string,
  options?: { intent?: ClassIntent; step?: string | number | null }
): ResolvedTopicRoute {
  const params = new URLSearchParams({ concept: conceptId });
  if (options?.intent && options.intent !== 'learn') {
    params.set('intent', options.intent);
  }
  if (options?.step !== undefined && options?.step !== null && String(options.step).trim()) {
    params.set('step', String(options.step).trim());
  }
  return {
    valid: true,
    kind: 'curated',
    conceptId,
    displayName,
    query: displayName,
    href: `/class?${params.toString()}`,
  };
}

/**
 * Convenience helper for UI components (Learn, Home, Autocomplete) to build a
 * safe canonical Classroom URL from a concept ID or user-entered display title.
 */
export function buildClassroomHref(
  conceptIdOrQuery: string,
  displayTitle?: string,
  options?: { intent?: ClassIntent; step?: string | number | null }
): string {
  const resolved = resolveTopicRoute(conceptIdOrQuery, displayTitle, options);
  if (resolved.valid) return resolved.href;
  return '/learn';
}
