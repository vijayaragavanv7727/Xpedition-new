/**
 * XPEDITION Phase 4B.1 — XIRA Source-Grounded Educational Research Engine
 *
 * Uses strictly zero-cost, legally accessible public educational & academic APIs:
 *   1. Wikipedia REST & Search API (verified encyclopedic summaries + canonical URLs)
 *   2. OpenAlex Academic Works API (peer-reviewed papers, DOIs, publication years, open-access URLs)
 *   3. arXiv Public API (open scientific preprints in AI, CS, Physics, Math, Biology)
 *
 * Strict integrity guarantees:
 * - Never fabricates URLs, papers, DOIs, quotations, or publication dates.
 * - Explicitly reports `onlineResearchAvailable: false` when live lookups fail.
 * - Never reuses previously exposed Tavily/Sarvam keys.
 */

import type { XiraCitation } from './types';

export interface ResearchQueryResult {
  query: string;
  onlineResearchAvailable: boolean;
  providersQueried: string[];
  providersSucceeded: string[];
  citations: XiraCitation[];
  limitationsNotice?: string;
}

const USER_AGENT = 'XPEDITION-XIRA-Research/1.0 (https://xpedition-new.vercel.app; educational-research)';

async function fetchWithTimeout(url: string, timeoutMs = 6000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json, application/atom+xml, text/xml',
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function searchWikipedia(query: string, limit = 3): Promise<XiraCitation[]> {
  const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    query
  )}&srlimit=${limit}&format=json&utf8=1`;
  const res = await fetchWithTimeout(searchUrl, 5500);
  if (!res.ok) return [];
  const data = await res.json();
  const items = Array.isArray(data?.query?.search) ? data.query.search : [];

  return items.map((item: any, idx: number): XiraCitation => {
    const title = String(item?.title || 'Wikipedia Article');
    const slug = encodeURIComponent(title.replace(/ /g, '_'));
    const snippet = String(item?.snippet || '')
      .replace(/<[^>]+>/g, '')
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .trim();
    const publishedAt = item?.timestamp ? String(item.timestamp).slice(0, 10) : null;
    return {
      id: `wiki_${idx}_${Date.now().toString(36)}`,
      title,
      url: `https://en.wikipedia.org/wiki/${slug}`,
      provider: 'wikipedia',
      publishedAt,
      snippet,
      verificationStatus: 'verified_live',
    };
  });
}

async function searchOpenAlex(query: string, limit = 3): Promise<XiraCitation[]> {
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(
    query
  )}&per-page=${limit}&select=id,doi,display_name,publication_year,publication_date,primary_location,authorships`;
  const res = await fetchWithTimeout(url, 6000);
  if (!res.ok) return [];
  const data = await res.json();
  const works = Array.isArray(data?.results) ? data.results : [];

  return works
    .map((w: any, idx: number): XiraCitation | null => {
      const title = String(w?.display_name || '').trim();
      const landingUrl =
        w?.primary_location?.landing_page_url ||
        (w?.doi ? (String(w.doi).startsWith('http') ? String(w.doi) : `https://doi.org/${w.doi}`) : null) ||
        w?.id;
      if (!title || !landingUrl || !String(landingUrl).startsWith('http')) return null;

      const authors = Array.isArray(w?.authorships)
        ? w.authorships
            .slice(0, 3)
            .map((a: any) => a?.author?.display_name)
            .filter(Boolean)
        : [];

      const publishedAt = w?.publication_date || (w?.publication_year ? String(w.publication_year) : null);
      const sourceName = w?.primary_location?.source?.display_name;

      return {
        id: `oa_${idx}_${Date.now().toString(36)}`,
        title,
        url: String(landingUrl),
        provider: 'openalex',
        publishedAt,
        authors,
        snippet: sourceName ? `Published in ${sourceName}${publishedAt ? ` (${publishedAt})` : ''}` : undefined,
        verificationStatus: 'verified_live',
      };
    })
    .filter((c: XiraCitation | null): c is XiraCitation => c !== null);
}

async function searchArxiv(query: string, limit = 2): Promise<XiraCitation[]> {
  const url = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(
    query
  )}&start=0&max_results=${limit}`;
  const res = await fetchWithTimeout(url, 6000);
  if (!res.ok) return [];
  const xml = await res.text();
  const entries = xml.split('<entry>').slice(1);

  return entries
    .map((entry, idx): XiraCitation | null => {
      const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
      const idMatch = entry.match(/<id>([\s\S]*?)<\/id>/);
      const pubMatch = entry.match(/<published>([\s\S]*?)<\/published>/);
      const summaryMatch = entry.match(/<summary>([\s\S]*?)<\/summary>/);
      const title = (titleMatch?.[1] || '').replace(/\s+/g, ' ').trim();
      const link = (idMatch?.[1] || '').trim().replace(/^http:\/\//, 'https://');
      if (!title || !link.startsWith('https://')) return null;

      return {
        id: `arxiv_${idx}_${Date.now().toString(36)}`,
        title,
        url: link,
        provider: 'arxiv',
        publishedAt: pubMatch?.[1] ? pubMatch[1].slice(0, 10) : null,
        snippet: (summaryMatch?.[1] || '').replace(/\s+/g, ' ').trim().slice(0, 220),
        verificationStatus: 'verified_live',
      };
    })
    .filter((c: XiraCitation | null): c is XiraCitation => c !== null);
}

async function searchCrossref(query: string, limit = 2): Promise<XiraCitation[]> {
  const url = `https://api.crossref.org/works?query=${encodeURIComponent(query)}&rows=${limit}&select=DOI,title,author,published-print,published-online,URL,container-title`;
  const res = await fetchWithTimeout(url, 6000);
  if (!res.ok) return [];
  const data = await res.json();
  const items = Array.isArray(data?.message?.items) ? data.message.items : [];

  return items
    .map((item: any, idx: number): XiraCitation | null => {
      const title = Array.isArray(item?.title) ? String(item.title[0] || '').trim() : '';
      const doi = item?.DOI ? String(item.DOI).trim() : '';
      const link = doi ? `https://doi.org/${doi}` : String(item?.URL || '');
      if (!title || !link.startsWith('http')) return null;
      const authors = Array.isArray(item?.author)
        ? item.author.slice(0, 3).map((a: any) => [a?.given, a?.family].filter(Boolean).join(' ')).filter(Boolean)
        : [];
      const yearPart = item?.['published-print']?.['date-parts']?.[0]?.[0] || item?.['published-online']?.['date-parts']?.[0]?.[0];
      const journal = Array.isArray(item?.['container-title']) ? item['container-title'][0] : undefined;
      return {
        id: `cr_${idx}_${Date.now().toString(36)}`,
        title,
        url: link,
        provider: 'crossref' as any,
        publishedAt: yearPart ? String(yearPart) : null,
        authors,
        snippet: journal ? `${journal}${doi ? ` · DOI: ${doi}` : ''}` : doi ? `DOI: ${doi}` : undefined,
        verificationStatus: 'verified_live',
      };
    })
    .filter((c: XiraCitation | null): c is XiraCitation => c !== null);
}

/**
 * Formats a verified citation into APA or IEEE style without inventing missing fields.
 */
export function formatVerifiedCitation(c: XiraCitation, style: 'apa' | 'ieee' = 'apa'): string {
  const authorStr = c.authors && c.authors.length > 0 ? c.authors.join(', ') : c.provider.toUpperCase();
  const year = c.publishedAt ? c.publishedAt.slice(0, 4) : 'n.d.';
  if (style === 'ieee') {
    return `${authorStr}, "${c.title}," ${year}. [Online]. Available: ${c.url}`;
  }
  return `${authorStr} (${year}). ${c.title}. ${c.url}`;
}

export interface StructuredResearchReport {
  query: string;
  verifiedSourceCount: number;
  comparativeMatrix: Array<{
    title: string;
    provider: string;
    year: string;
    authors: string;
    url: string;
    focusSummary: string;
  }>;
  identifiedResearchGaps: string[];
  formattedCitationsApa: string[];
  formattedCitationsIeee: string[];
  fullTextAccessDisclosure: string;
}

/**
 * Builds a structured comparative research report strictly from verified metadata & abstracts.
 * NEVER claims full-text inspection of unread paywalled papers.
 */
export function buildStructuredResearchReport(result: ResearchQueryResult): StructuredResearchReport {
  const matrix = result.citations.map((c) => ({
    title: c.title,
    provider: c.provider,
    year: c.publishedAt ? c.publishedAt.slice(0, 4) : 'n.d.',
    authors: c.authors && c.authors.length > 0 ? c.authors.join(', ') : 'Listed at source',
    url: c.url,
    focusSummary: (c.snippet || 'Metadata & abstract indexed at source.').slice(0, 200),
  }));

  const providers = new Set(result.citations.map((c) => c.provider));
  const gaps: string[] = [];
  if (result.citations.length === 0) {
    gaps.push('No verified live literature records were returned; refine search keywords or check network connectivity.');
  } else {
    if (!providers.has('arxiv') && !providers.has('openalex')) {
      gaps.push('Peer-reviewed or preprint empirical studies were limited in this query; try adding domain methodology terms.');
    }
    gaps.push('Direct full-text empirical datasets and ablation tables require opening the linked source URLs directly.');
  }

  return {
    query: result.query,
    verifiedSourceCount: result.citations.length,
    comparativeMatrix: matrix,
    identifiedResearchGaps: gaps,
    formattedCitationsApa: result.citations.map((c) => formatVerifiedCitation(c, 'apa')),
    formattedCitationsIeee: result.citations.map((c) => formatVerifiedCitation(c, 'ieee')),
    fullTextAccessDisclosure:
      'Integrity Notice: Summaries and comparisons are strictly based on retrieved public metadata and abstracts. Unread full-text articles are never represented as fully read.',
  };
}

/**
 * Runs parallel source-grounded educational research across Wikipedia, OpenAlex, arXiv, and Crossref.
 */
export async function runEducationalResearch(rawQuery: string): Promise<ResearchQueryResult> {
  const query = (rawQuery || '').trim().slice(0, 240);
  if (!query) {
    return {
      query: '',
      onlineResearchAvailable: false,
      providersQueried: [],
      providersSucceeded: [],
      citations: [],
      limitationsNotice: 'Please provide a topic or question to research.',
    };
  }

  const providersQueried = ['wikipedia', 'openalex', 'arxiv', 'crossref'];
  const providersSucceeded: string[] = [];

  const [wikiRes, oaRes, arxivRes, crRes] = await Promise.allSettled([
    searchWikipedia(query, 3),
    searchOpenAlex(query, 3),
    searchArxiv(query, 2),
    searchCrossref(query, 2),
  ]);

  const citations: XiraCitation[] = [];
  if (wikiRes.status === 'fulfilled' && wikiRes.value.length > 0) {
    providersSucceeded.push('wikipedia');
    citations.push(...wikiRes.value);
  }
  if (oaRes.status === 'fulfilled' && oaRes.value.length > 0) {
    providersSucceeded.push('openalex');
    citations.push(...oaRes.value);
  }
  if (arxivRes.status === 'fulfilled' && arxivRes.value.length > 0) {
    providersSucceeded.push('arxiv');
    citations.push(...arxivRes.value);
  }
  if (crRes.status === 'fulfilled' && crRes.value.length > 0) {
    providersSucceeded.push('crossref');
    citations.push(...crRes.value);
  }

  // Deduplicate by URL
  const seen = new Set<string>();
  const uniqueCitations = citations.filter((c) => {
    const key = c.url.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  if (uniqueCitations.length === 0) {
    return {
      query,
      onlineResearchAvailable: false,
      providersQueried,
      providersSucceeded,
      citations: [],
      limitationsNotice:
        'Live online research sources (Wikipedia, OpenAlex, arXiv) could not be reached or returned no verified matches for this query. No citations were fabricated.',
    };
  }

  return {
    query,
    onlineResearchAvailable: true,
    providersQueried,
    providersSucceeded,
    citations: uniqueCitations.slice(0, 8),
  };
}
