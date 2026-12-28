import type { Recipe } from '../types/recipe';
import type { LinkPreviewData } from './linkPreviewService';

export type RecipeMode = 'manual' | 'url' | 'ai' | 'photo';

export interface RecipeDraft {
  baseUpdatedAt?: number;
  activeTab: RecipeMode;
  title: string;
  subtitle: string;
  category: Recipe['category'];
  prepTime: string;
  cookTime: string;
  servings: string;
  storyNote: string;
  contributorName: string;
  imageUrl: string;
  recipeCardImageUrl?: string;
  emoji: string;
  websiteLink: string;
  ingredients: string[];
  instructions: string[];
  aiRawText: string;
  aiJsonInput: string;
  aiFilledNotice: boolean;
  photoOmitted?: boolean;
  linkPreview?: LinkPreviewData | null;
}

export function draftKey(recipe?: Recipe | null) {
  return 'cookbook_recipe_draft_v1:' + (recipe?.id || 'new');
}

export function readRecipeDraft(key: string): RecipeDraft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(key) || 'null');
    if (!draft || !['manual', 'url', 'ai', 'photo'].includes(draft.activeTab) ||
        !Array.isArray(draft.ingredients) || !Array.isArray(draft.instructions)) return null;
    return draft as RecipeDraft;
  } catch { return null; }
}

export function saveRecipeDraft(key: string, draft: RecipeDraft): 'full' | 'text' | 'none' {
  try {
    localStorage.setItem(key, JSON.stringify(draft));
    return 'full';
  } catch {
    try {
      // The browser may have run out of storage, especially for embedded photos.
      localStorage.setItem(key, JSON.stringify({ ...draft, imageUrl: '', recipeCardImageUrl: '', photoOmitted: true }));
      return 'text';
    } catch { return 'none'; }
  }
}

export function clearRecipeDraft(key: string) {
  try { localStorage.removeItem(key); } catch {}
}
