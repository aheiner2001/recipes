export interface AiExtractedRecipe {
  title?: string;
  subtitle?: string;
  category?: string;
  prepTime?: string;
  cookTime?: string;
  servings?: string;
  storyNote?: string;
  ingredients?: string[];
  instructions?: string[];
}

const DEFAULT_AI_WORKER_URL = 'https://goodman-cookbook-ai.goodman-recipes.workers.dev';

export class AiRecipeExtractorService {
  private readonly workerUrl: string;

  constructor(workerUrl: string = (import.meta as any).env?.VITE_AI_WORKER_URL || DEFAULT_AI_WORKER_URL) {
    this.workerUrl = workerUrl.trim();
  }

  isConfigured(): boolean {
    return this.workerUrl.length > 0;
  }

  async extractFromInput(params: { text?: string; imageFile?: File | null }): Promise<AiExtractedRecipe> {
    if (!this.isConfigured()) {
      throw new Error('AI Worker URL is not configured yet (set VITE_AI_WORKER_URL in .env.local).');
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

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

    try {
      const res = await fetch(this.workerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          text: params.text?.trim() || undefined,
          imageBase64,
          mimeType,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 429 || data?.code === 'QUOTA_EXCEEDED') {
        throw new Error(data?.error || 'Free AI limit reached for right now. Please wait a minute or use the Copy Prompt option below.');
      }
      if (!res.ok || !data?.recipe) {
        throw new Error(data?.error || 'Could not extract recipe. Try a clearer photo or paste the text.');
      }

      return data.recipe as AiExtractedRecipe;
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        throw new Error('The AI request timed out. Please try again.');
      }
      if (err instanceof TypeError) {
        throw new Error('Could not reach the AI service right now. Check your connection and try again.');
      }
      throw err;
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
