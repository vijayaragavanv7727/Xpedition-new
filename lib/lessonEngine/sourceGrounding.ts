/**
 * XPEDITION Phase 1 — Free Educational Source Grounding
 *
 * Retrieves verified open educational summaries before LLM generation so
 * lessons stay factually grounded and zero fabricated URLs are ever shown.
 * Sources (strictly free-first):
 *  1. Built-in curated OER SourceRegistry (OpenStax, MIT OCW, NASA, PhET, NPTEL, LibreTexts)
 *  2. Wikipedia REST Summary API (free, polite descriptive User-Agent, 3.5s timeout)
 */

import { SourceDiscovery } from '../intelligence/sources/sourceDiscovery';
import { scrubPii } from '../security/piiScrubber';
import type { UniversalVerifiedSource } from './lessonSchema';

export interface GroundingBundle {
  summaryText: string;
  sources: UniversalVerifiedSource[];
  allowedUrls: Set<string>;
}

export async function gatherFreeGrounding(
  conceptName: string,
  subject: string,
  options?: { allowNetwork?: boolean }
): Promise<GroundingBundle> {
  const sources: UniversalVerifiedSource[] = [];
  const allowedUrls = new Set<string>();
  const summaryParts: string[] = [];

  // 1. Existing zero-cost curated OER registry matches
  try {
    const oerMatches = SourceDiscovery.discoverSources(conceptName, subject).slice(0, 3);
    oerMatches.forEach((m, idx) => {
      if (m.url && /^https:\/\//i.test(m.url)) {
        allowedUrls.add(m.url);
        sources.push({
          id: `oer_${idx + 1}`,
          title: m.title,
          authorOrPublisher: m.publisher || 'Open Educational Resource',
          url: m.url,
          type: 'oer',
          note: `Verified OER reference (${m.license}).`,
          verified: true,
        });
      }
    });
  } catch {
    // Non-fatal
  }

  // 2. Free Wikipedia REST Summary API (strictly bounded 3.5s timeout, polite User-Agent)
  if (options?.allowNetwork !== false) {
    const slugTitle = encodeURIComponent(conceptName.trim().replace(/\s+/g, '_'));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${slugTitle}`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'XPEDITION-EduPlatform/1.0 (https://xpedition-new.vercel.app; educational-grounding)',
        },
        signal: controller.signal,
      });
      if (res.ok) {
        const data = await res.json();
        const extract = typeof data?.extract === 'string' ? scrubPii(data.extract, 1200) : '';
        const pageUrl = data?.content_urls?.desktop?.page;
        if (extract && data?.type !== 'disambiguation') {
          summaryParts.push(`Wikipedia (${data.title || conceptName}): ${extract}`);
          if (typeof pageUrl === 'string' && /^https:\/\/en\.wikipedia\.org\//i.test(pageUrl)) {
            allowedUrls.add(pageUrl);
            sources.unshift({
              id: 'wiki_primary',
              title: String(data.title || conceptName).slice(0, 120),
              authorOrPublisher: 'Wikipedia (CC BY-SA 4.0)',
              url: pageUrl,
              type: 'oer',
              note: 'Verified open encyclopedia overview used for factual grounding.',
              verified: true,
            });
          }
        }
      }
    } catch {
      // Offline or timeout — proceed cleanly without blocking generation
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    summaryText: summaryParts.join('\n\n').slice(0, 1800),
    sources: sources.slice(0, 5),
    allowedUrls,
  };
}
