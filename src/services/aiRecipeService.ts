import { RECIPE_CATEGORIES, type Recipe } from '../types/recipe';

export interface AiExtractedRecipe {
  title?: string;
  subtitle?: string;
  category?: Recipe['category'];
  prepTime?: string;
  cookTime?: string;
  servings?: string;
  storyNote?: string;
  ingredients?: string[];
  instructions?: string[];
}

const DEFAULT_AI_WORKER_URL = 'https://goodman-cookbook-ai.goodman-recipes.workers.dev';
const REQUEST_TIMEOUT_MS = 35_000;
const RETRY_DELAY_MS = 750;

/** Validate both the hosted AI response and manually pasted JSON before using it. */
export function normalizeAiRecipe(value: unknown): AiExtractedRecipe {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('The AI did not return a recipe object.');
  }

  const raw = value as Record<string, unknown>;
  const text = (field: string): string | undefined =>
    typeof raw[field] === 'string' ? raw[field].trim() || undefined : undefined;
  const lines = (field: string): string[] | undefined => {
    if (!Array.isArray(raw[field])) return undefined;
    const values = raw[field].filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim()).filter(Boolean);
    return values.length ? values : undefined;
  };
  const category = text('category');
  const recipe: AiExtractedRecipe = {
    title: text('title'),
    subtitle: text('subtitle'),
    category: category && category !== 'All Recipes' && RECIPE_CATEGORIES.includes(category as typeof RECIPE_CATEGORIES[number])
      ? category as Recipe['category']
      : undefined,
    prepTime: text('prepTime'),
    cookTime: text('cookTime'),
    servings: text('servings') || (typeof raw.servings === 'number' && Number.isFinite(raw.servings) ? String(raw.servings) : undefined),
    storyNote: text('storyNote'),
    ingredients: lines('ingredients'),
    instructions: lines('instructions'),
  };

  if (!recipe.title && !recipe.ingredients?.length && !recipe.instructions?.length) {
    throw new Error('The AI could not find a usable recipe. Try a clearer photo or paste the text.');
  }
  return recipe;
}

class AiRequestError extends Error {
  constructor(message: string, readonly retryable = false) {
    super(message);
  }
}

export class AiRecipeExtractorService {
  private readonly workerUrl: string;

  constructor(workerUrl: string = import.meta.env?.VITE_AI_WORKER_URL || DEFAULT_AI_WORKER_URL) {
    this.workerUrl = workerUrl.trim();
  }

  isConfigured(): boolean {
    return this.workerUrl.length > 0;
  }

  async extractFromInput(params: {
    text?: string;
    imageFile?: File | null;
    onRetry?: () => void;
  }): Promise<AiExtractedRecipe> {
    if (!this.isConfigured()) {
      throw new Error('AI Worker URL is not configured yet (set VITE_AI_WORKER_URL in .env.local).');
    }
    if (!params.text?.trim() && !params.imageFile) {
      throw new Error('Upload a recipe photo or paste recipe notes first.');
    }

    let imageBase64: string | undefined;
    let mimeType: string | undefined;
    if (params.imageFile) {
      if (params.imageFile.size > 6 * 1024 * 1024) {
        throw new Error('That photo is too large (over 6 MB). Please choose a smaller photo.');
      }
      const dataUrl = await this.readFileAsDataUrl(params.imageFile);
      const [header, base64] = dataUrl.split(',');
      imageBase64 = base64;
      mimeType = header.match(/data:([^;]+)/)?.[1] || params.imageFile.type || 'image/jpeg';
    }

    // Prepare the payload once, including the photo. Retrying should not discard
    // the user's input or submit more than two extraction requests.
    const body = JSON.stringify({ text: params.text?.trim() || undefined, imageBase64, mimeType });
    try {
      return await this.request(body);
    } catch (error) {
      if (!(error instanceof AiRequestError) || !error.retryable) throw error;
      params.onRetry?.();
      await new Promise<void>((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      return this.request(body);
    }
  }

  private async request(body: string): Promise<AiExtractedRecipe> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(this.workerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body,
      });
      let data: { error?: string; code?: string; recipe?: unknown } = {};
      try {
        data = await res.json() || {};
      } catch {
        // A successful response with unreadable JSON is a temporary failure.
        if (res.ok) throw new AiRequestError('The AI returned an unreadable response. Please try again.', true);
      }

      if (res.status === 429 || data.code === 'QUOTA_EXCEEDED') {
        throw new AiRequestError(data.error || 'Free AI limit reached. Please wait a minute or use the Manual AI option below.');
      }
      if (!res.ok) {
        const retryable = res.status === 408 || (res.status >= 500 && res.status < 600);
        throw new AiRequestError(data.error || 'Could not extract the recipe. Try a clearer photo or paste the text.', retryable);
      }
      try {
        return normalizeAiRecipe(data.recipe);
      } catch (error) {
        throw new AiRequestError(error instanceof Error ? error.message : 'The AI returned an invalid recipe.', true);
      }
    } catch (error) {
      if (error instanceof AiRequestError) throw error;
      if (error instanceof Error && error.name === 'AbortError') {
        throw new AiRequestError('The AI request timed out. Please try again.', true);
      }
      if (error instanceof TypeError) {
        throw new AiRequestError('Could not reach the AI service right now. Check your connection and try again.', true);
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  private readFileAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.readAsDataURL(file);
    });
  }
}

export const aiRecipeExtractor = new AiRecipeExtractorService();
