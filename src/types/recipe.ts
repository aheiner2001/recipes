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
  imageUrl?: string; // Finished dish or legacy photo-only image.
  recipeCardImageUrl?: string; // Separate, readable photo of the written recipe.
  emoji?: string;
  storyNote?: string; // Author's note
  contributorName?: string; // e.g. "Aaron"
  tips?: RecipeTip[]; // Community tips & variations
  ingredients: string[];
  instructions: string[];
  createdAt: number;
  updatedAt: number;
  isFavorite?: boolean;
  /** Legacy fields from the retired Made This feature. Kept for existing documents. */
  madeCount?: number;
  madeByDeviceIds?: string[];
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
