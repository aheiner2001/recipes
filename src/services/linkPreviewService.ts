export interface LinkPreviewData {
  title: string;
  description: string;
  imageUrl?: string;
  siteName: string;
  url: string;
}

/**
 * Parses URL into a clean title and domain fallback instantly.
 */
export function parseUrlFallback(rawUrl: string): LinkPreviewData {
  let cleanUrl = rawUrl.trim();
  if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
    cleanUrl = 'https://' + cleanUrl;
  }

  try {
    const u = new URL(cleanUrl);
    const host = u.hostname.replace(/^www\./, '');
    const siteName = host.charAt(0).toUpperCase() + host.slice(1);

    // Turn URL path slug into readable title (e.g. honey-chipotle-lime-chicken-bowls -> Honey Chipotle Lime Chicken Bowls)
    const segments = u.pathname.split('/').filter(Boolean);
    let slug = segments.pop() || '';
    if (/^\d+$/.test(slug) && segments.length > 0) {
      slug = segments.pop() || slug;
    }
    slug = slug.replace(/[-_]+/g, ' ').replace(/\.(html|php|aspx?)$/i, '');
    const title = slug
      ? slug.replace(/\b\w/g, (c) => c.toUpperCase())
      : `${siteName} Recipe`;

    return {
      title,
      description: `Recipe bookmark from ${siteName}`,
      siteName,
      url: u.href,
    };
  } catch {
    return {
      title: 'Online Recipe Bookmark',
      description: 'Saved website recipe',
      siteName: 'Web Link',
      url: cleanUrl,
    };
  }
}

/**
 * Attempts to fetch rich OpenGraph preview via Microlink or Jina,
 * falling back gracefully to domain parsing so it NEVER fails.
 */
export async function fetchLinkPreview(rawUrl: string): Promise<LinkPreviewData> {
  const fallback = parseUrlFallback(rawUrl);

  // Strategy 1: Microlink (allow up to 10s since food blogs can be slow to fetch)
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const res = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(fallback.url)}`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      if (data?.status === 'success' && data.data) {
        return {
          title: data.data.title || fallback.title,
          description: data.data.description || fallback.description,
          imageUrl: data.data.image?.url || data.data.logo?.url || undefined,
          siteName: data.data.publisher || fallback.siteName,
          url: fallback.url,
        };
      }
    }
  } catch {
    // Fall through to Strategy 2
  }

  // Strategy 2: AllOrigins OpenGraph fallback
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(fallback.url)}`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (res.ok) {
      const html = await res.text();
      const getMeta = (prop: string) => {
        const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i'))
          || html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i'));
        return m?.[1]?.trim();
      };
      const ogImage = getMeta('og:image') || getMeta('twitter:image');
      const ogTitle = getMeta('og:title');
      const ogDesc = getMeta('og:description') || getMeta('description');
      if (ogImage || ogTitle) {
        return {
          title: ogTitle || fallback.title,
          description: ogDesc || fallback.description,
          imageUrl: ogImage,
          siteName: getMeta('og:site_name') || fallback.siteName,
          url: fallback.url,
        };
      }
    }
  } catch {
    // Graceful fallback to instant URL parsing
  }

  return fallback;
}
