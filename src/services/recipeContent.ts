import type { Recipe } from '../types/recipe';

const PLACEHOLDERS = new Set([
  'see recipe card photo above.',
  'follow the steps on the uploaded recipe card photo.',
  'visit link to view full ingredients and measurements.',
  'click the link button to open the full recipe on the original website.',
  'as desired',
  'follow your favorite method or taste as you go!',
]);

/** Older entries stored display placeholders as if they were real recipe text. */
export function recipeLines(lines: unknown): string[] {
  return Array.isArray(lines)
    ? lines.filter((line): line is string => typeof line === 'string')
      .map((line) => line.trim())
      .filter((line) => line && !PLACEHOLDERS.has(line.toLowerCase()))
    : [];
}

export function recipeContent(recipe: Pick<Recipe, 'ingredients' | 'instructions'>) {
  const ingredients = recipeLines(recipe.ingredients);
  const instructions = recipeLines(recipe.instructions);
  return { ingredients, instructions, hasText: !!(ingredients.length || instructions.length), complete: !!(ingredients.length && instructions.length) };
}
