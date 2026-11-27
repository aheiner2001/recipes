export interface ExtractedRecipe {
  title: string;
  subtitle?: string;
  imageUrl?: string;
  ingredients: string[];
  instructions: string[];
  prepTime?: string;
  cookTime?: string;
  servings?: string;
  sourceUrl: string;
}

/**
 * Extracts a recipe from any public food blog or recipe URL.
 * Multi-stage pipeline:
 * 1. Jina Reader Engine (fetches rendered content, bypassing cloudflare & CORS)
 * 2. Fallback to AllOrigins JSON-LD & OG tags
 * 3. Fallback to Microlink Rich Link Extraction
 */
export async function scrapeRecipeFromUrl(rawUrl: string): Promise<ExtractedRecipe> {
  const url = rawUrl.trim();
  if (!url) throw new Error('Please enter a valid website address');

  // Strategy 1: Jina AI Reader
  try {
    const jinaEndpoint = `https://r.jina.ai/${url}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    const res = await fetch(jinaEndpoint, { signal: controller.signal });
    clearTimeout(timeout);

    if (res.ok) {
      const md = await res.text();
      const extracted = parseRecipeMarkdown(md, url);
      if (extracted.title && (extracted.ingredients.length > 0 || extracted.instructions.length > 0)) {
        return extracted;
      }
    }
  } catch (err) {
    console.warn('Jina extractor fallback triggered:', err);
  }

  // Strategy 2: Microlink fallback for metadata
  try {
    const microEndpoint = `https://api.microlink.io/?url=${encodeURIComponent(url)}`;
    const res = await fetch(microEndpoint);
    if (res.ok) {
      const data = await res.json();
      if (data?.data?.title) {
        return {
          title: data.data.title,
          subtitle: data.data.description || '',
          imageUrl: data.data.image?.url || '',
          ingredients: [],
          instructions: [],
          sourceUrl: url,
        };
      }
    }
  } catch (err) {
    console.warn('Microlink fallback error:', err);
  }

  // Strategy 3: Default link placeholder
  return {
    title: extractDomainName(url) + ' Recipe',
    subtitle: 'Imported link from ' + url,
    ingredients: [],
    instructions: [],
    sourceUrl: url,
  };
}

function extractDomainName(urlStr: string): string {
  try {
    const host = new URL(urlStr).hostname.replace(/^www\./, '');
    return host.charAt(0).toUpperCase() + host.slice(1);
  } catch {
    return 'Website';
  }
}

function parseRecipeMarkdown(md: string, sourceUrl: string): ExtractedRecipe {
  // 1. Title
  const titleMatch = md.match(/^Title:\s*(.+)$/m) || md.match(/^#\s+(.+)$/m);
  let title = titleMatch ? titleMatch[1].trim() : '';
  title = title.replace(/\s*-\s*Mel's Kitchen Cafe.*$/i, '').trim();

  // 2. Image
  let imageUrl = '';
  const imgRe = /!\[.*?\]\((https?:\/\/[^\s\)]+wp-content\/uploads[^\s\)]+)\)/gi;
  let match;
  while ((match = imgRe.exec(md)) !== null) {
    const src = match[1];
    if (!src.includes('profile') && !src.includes('logo') && !src.includes('book')) {
      imageUrl = src;
      break;
    }
  }
  if (!imageUrl) {
    const anyImg = md.match(/!\[.*?\]\((https?:\/\/[^\s\)]+)\)/);
    if (anyImg && !anyImg[1].includes('logo') && !anyImg[1].includes('badge')) {
      imageUrl = anyImg[1];
    }
  }

  // 3. Prep / Cook / Servings
  const prepMatch = md.match(/Prep Time:\s*([^\n\r]+)/i);
  const cookMatch = md.match(/Cook Time:\s*([^\n\r]+)/i);
  const yieldMatch = md.match(/(?:Yield|Servings):\s*([^\n\r]+)/i);

  const prepTime = prepMatch ? prepMatch[1].replace(/mins?|minutes?/gi, 'min').trim() : '';
  const cookTime = cookMatch ? cookMatch[1].replace(/mins?|minutes?/gi, 'min').trim() : '';
  const servings = yieldMatch ? yieldMatch[1].trim() : '';

  // 4. Ingredients
  const ingredients: string[] = [];
  const ingMatch = md.match(/Ingredients\s*[\r\n]+([\s\S]*?)(Instructions|Directions|Nutrition|$)/i);
  if (ingMatch) {
    const rawLines = ingMatch[1].split('\n');
    for (const raw of rawLines) {
      const trimmed = raw.trim();
      if (!trimmed || trimmed.startsWith('!') || trimmed.toLowerCase().includes('cook mode')) continue;
      
      if (trimmed.startsWith('#')) {
        // Section header like #### Honey Chipotle Lime Chicken:
        const cleanHeader = trimmed.replace(/^#+\s*/, '').trim();
        if (cleanHeader) ingredients.push(`[ ${cleanHeader} ]`);
        continue;
      }

      // Remove markdown list markers and links
      let clean = trimmed.replace(/^[\s*•\-]+/, '').replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1').trim();
      if (clean && clean.length > 2) {
        ingredients.push(clean);
      }
    }
  }

  // 5. Instructions
  const instructions: string[] = [];
  const instMatch = md.match(/Instructions\s*[\r\n]+([\s\S]*?)(Notes|Nutrition|Reviews|$)/i);
  if (instMatch) {
    const rawLines = instMatch[1].split('\n');
    for (const raw of rawLines) {
      const trimmed = raw.trim();
      // Filter out video player text / artifacts
      if (
        trimmed.startsWith('[Video') ||
        trimmed === 'CC' ||
        trimmed.toLowerCase().includes('next stay') ||
        trimmed.includes('Font Color') ||
        trimmed.includes('Settings Off') ||
        trimmed.includes('Opacit') ||
        trimmed.includes('Shadow')
      ) {
        break;
      }
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('!')) continue;

      let clean = trimmed
        .replace(/^[\s*•\-]+/, '')
        .replace(/^\d+\.\s*/, '')
        .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1')
        .trim();

      if (clean.length > 5) {
        instructions.push(clean);
      }
    }
  }

  return {
    title: title || 'Imported Recipe',
    subtitle: 'From ' + extractDomainName(sourceUrl),
    imageUrl,
    ingredients,
    instructions,
    prepTime,
    cookTime,
    servings,
    sourceUrl,
  };
}
