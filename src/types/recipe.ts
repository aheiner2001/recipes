export interface MealReview {
  ease: 1 | 2 | 3 | 4 | 5;   // 1 = Effortful, 5 = Super Easy
  price: 1 | 2 | 3 | 4 | 5;  // 1 = Splurge, 5 = Budget-Friendly
  time: 1 | 2 | 3 | 4 | 5;   // 1 = Time-Consuming, 5 = Quick
  note?: string;
  updatedAt: number;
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
  storyNote?: string; // Family memory or note e.g. "Grandma's recipe from 1978"
  contributorName?: string; // e.g. "Mom & Dad"
  ingredients: string[];
  instructions: string[];
  createdAt: number;
  updatedAt: number;
  isFavorite?: boolean;
  review?: MealReview;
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
