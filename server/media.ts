export interface VerifiedTopicMedia {
  url: string;
  title: string;
  description: string;
  attribution: string;
  sourceUrl: string;
}

const mediaCache = new Map<string, VerifiedTopicMedia | null>();

function isSafePhotoUrl(url: unknown): url is string {
  if (typeof url !== 'string' || !url.startsWith('https://')) return false;
  const lower = url.toLowerCase();
  if (
    lower.includes('flag_of_') ||
    lower.includes('commons-logo') ||
    lower.includes('disambig') ||
    lower.includes('icon') ||
    lower.includes('symbol') ||
    lower.endsWith('.svg') ||
    lower.endsWith('.ogv') ||
    lower.endsWith('.webm') ||
    lower.endsWith('.pdf')
  ) {
    return false;
  }
  return /\.(jpg|jpeg|png|webp)(\?.*)?$/i.test(lower);
}

function buildSearchQueries(topic: string, subject: string, englishMediaQuery?: string): string[] {
  const queries: string[] = [];
  if (englishMediaQuery && englishMediaQuery.trim().length >= 3) {
    queries.push(englishMediaQuery.trim());
  }
  const cleaned = topic
    .replace(/[؟?!.,:;"'()]/g, ' ')
    .replace(/\b(why|how|what|when|where|does|do|is|are|the|in|on|of|a|an|explain|teach|me|about|work|works)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length >= 3) queries.push(cleaned);
  if (topic.trim().length >= 3 && topic.trim() !== cleaned) queries.push(topic.trim());
  if (subject && subject !== 'General Knowledge' && cleaned.length >= 3) {
    queries.push(`${cleaned} ${subject}`.trim());
  }
  return Array.from(new Set(queries)).slice(0, 4);
}

async function searchWikimediaCommons(query: string): Promise<VerifiedTopicMedia | null> {
  try {
    const commonsUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      `${query} filetype:bitmap`
    )}&gsrlimit=5&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=1024&format=json&origin=*`;
    const res = await fetch(commonsUrl, {
      signal: AbortSignal.timeout(3200),
      headers: { 'User-Agent': 'MarkerEducationApp/1.0' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            imageinfo?: Array<{
              thumburl?: string;
              url?: string;
              width?: number;
              height?: number;
              descriptionurl?: string;
              extmetadata?: { ImageDescription?: { value?: string } };
            }>;
          }
        >;
      };
    };
    const pages = Object.values(data.query?.pages ?? {});
    for (const p of pages) {
      const info = p.imageinfo?.[0];
      if (!info) continue;
      const chosen =
        (info.thumburl && isSafePhotoUrl(info.thumburl) ? info.thumburl : undefined) ??
        (info.url && (info.width ?? 0) <= 2200 && isSafePhotoUrl(info.url) ? info.url : undefined);
      if (!chosen || (info.width ?? 0) < 420) continue;
      const cleanTitle = (p.title || query).replace(/^File:/i, '').replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' ');
      const rawDesc = (info.extmetadata?.ImageDescription?.value || cleanTitle).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      return {
        url: chosen,
        title: cleanTitle.slice(0, 90),
        description: rawDesc.slice(0, 140),
        attribution: 'Wikimedia Commons',
        sourceUrl: info.descriptionurl || 'https://commons.wikimedia.org',
      };
    }
  } catch {
    // Graceful fallback
  }
  return null;
}

/**
 * Fetches a high-resolution, reliable educational image from Wikipedia / Wikimedia Commons
 * for a topic (supports English search keywords for Urdu/non-English lessons too).
 */
export async function findTopicImage(
  topic: string,
  subject = '',
  englishMediaQuery?: string
): Promise<VerifiedTopicMedia | null> {
  const cacheKey = `${topic.toLowerCase().trim()}::${subject.toLowerCase().trim()}::${(englishMediaQuery ?? '').toLowerCase().trim()}`;
  if (mediaCache.has(cacheKey)) {
    return mediaCache.get(cacheKey) ?? null;
  }

  const queries = buildSearchQueries(topic, subject, englishMediaQuery);
  for (const query of queries) {
    try {
      const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        query
      )}&srlimit=4&format=json&origin=*`;

      const searchRes = await fetch(searchUrl, {
        signal: AbortSignal.timeout(3000),
        headers: { 'User-Agent': 'MarkerEducationApp/1.0' },
      });
      if (searchRes.ok) {
        const searchJson = (await searchRes.json()) as {
          query?: { search?: Array<{ title?: string }> };
        };
        const candidates = (searchJson.query?.search ?? [])
          .map((s) => s.title)
          .filter((t): t is string => Boolean(t));

        for (const pageTitle of candidates.slice(0, 3)) {
          const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
            pageTitle.replace(/ /g, '_')
          )}`;
          const sumRes = await fetch(summaryUrl, {
            signal: AbortSignal.timeout(2500),
            headers: { 'User-Agent': 'MarkerEducationApp/1.0' },
          });
          if (!sumRes.ok) continue;
          const sum = (await sumRes.json()) as {
            title?: string;
            description?: string;
            extract?: string;
            originalimage?: { source?: string; width?: number; height?: number };
            thumbnail?: { source?: string; width?: number; height?: number };
            content_urls?: { desktop?: { page?: string } };
          };

          const chosenUrl =
            (sum.thumbnail?.source && (sum.thumbnail.width ?? 0) >= 480 && isSafePhotoUrl(sum.thumbnail.source)
              ? sum.thumbnail.source
              : undefined) ??
            (sum.originalimage?.source &&
            (sum.originalimage.width ?? 0) <= 2400 &&
            isSafePhotoUrl(sum.originalimage.source)
              ? sum.originalimage.source
              : undefined) ??
            (sum.thumbnail?.source && isSafePhotoUrl(sum.thumbnail.source) ? sum.thumbnail.source : undefined);

          if (chosenUrl) {
            const media: VerifiedTopicMedia = {
              url: chosenUrl,
              title: sum.title || pageTitle,
              description: sum.description || sum.extract?.slice(0, 120) || pageTitle,
              attribution: 'Wikimedia Commons / Wikipedia',
              sourceUrl:
                sum.content_urls?.desktop?.page ||
                `https://en.wikipedia.org/wiki/${encodeURIComponent(pageTitle.replace(/ /g, '_'))}`,
            };
            mediaCache.set(cacheKey, media);
            return media;
          }
        }
      }
    } catch {
      // Try Wikimedia Commons fallback below
    }

    const commonsHit = await searchWikimediaCommons(query);
    if (commonsHit) {
      mediaCache.set(cacheKey, commonsHit);
      return commonsHit;
    }
  }

  mediaCache.set(cacheKey, null);
  return null;
}
