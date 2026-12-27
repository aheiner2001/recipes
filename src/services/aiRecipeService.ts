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
      const dataUrl = await this.readFileAsDataUrl(params.imageFile);
      const [header, base64] = dataUrl.split(',');
      imageBase64 = base64;
      mimeType = header.match(/data:([^;]+)/)?.[1] || params.imageFile.type || 'image/jpeg';
    }

    const res = await fetch(this.workerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: params.text?.trim() || undefined,
        imageBase64,
        mimeType,
      }),
    });

    const data = await res.json();
    if (!res.ok || !data?.recipe) {
      throw new Error(data?.error || 'Could not extract recipe.');
    }

    return data.recipe as AiExtractedRecipe;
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
