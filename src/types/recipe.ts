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
  storyNote?: string; // Family memory or note e.g. "Grandma's recipe from 1978"
  contributorName?: string; // e.g. "Mom & Dad"
  ingredients: string[];
  instructions: string[];
  createdAt: number;
  updatedAt: number;
  isFavorite?: boolean;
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
