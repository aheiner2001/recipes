export interface RecipeTip {
  id: string;
  author: string;
  text: string;
  createdAt: number;
}

export interface DiscussionPost {
  id?: string;
  author: string;
  text: string;
  recipeId?: string;
  recipeTitle?: string;
  createdAt: number;
}

export interface CookingTip {
  id?: string;
  author: string;
  text: string;
  method?: string;
  food?: string;
  tempTime?: string;
  linkedRecipeId?: string;
  linkedRecipeTitle?: string;
  createdAt: number;
}

export interface Recipe {
  id?: string;
  title: string;
  subtitle?: string;
  category: 'Dinners' | 'Baking & Desserts' | 'Soups & Salads' | 'Breakfast' | 'Family Favorites' | 'Other';
  prepTime?: string;
  cookTime?: string;
  servings?: string;
  sourceType: 'manual' | 'url' | 'photo_note';
  sourceUrl?: string;
  imageUrl?: string;
  storyNote?: string; // Author's note
  contributorName?: string; // e.g. "Aaron"
  tips?: RecipeTip[]; // Community tips & variations
  ingredients: string[];
  instructions: string[];
  createdAt: number;
  updatedAt: number;
  isFavorite?: boolean;
  madeCount?: number;
}

export const RECIPE_CATEGORIES = [
  'All Recipes',
  'Family Favorites',
  'Dinners',
  'Baking & Desserts',
  'Soups & Salads',
  'Breakfast',
  'Other',
] as const;
