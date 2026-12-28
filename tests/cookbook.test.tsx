// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from '../src/App';
import { RecipeModal } from '../src/components/RecipeModal';
import { RecipeDetailModal } from '../src/components/RecipeDetailModal';
import { aiRecipeExtractor } from '../src/services/aiRecipeService';
import type { Recipe, DiscussionPost, CookingTip } from '../src/types/recipe';

const mock = vi.hoisted(() => ({
  createRecipe: vi.fn(),
  updateRecipe: vi.fn(),
  saveAuthorName: vi.fn(),
  saveRecipeReview: vi.fn(),
  uploadRecipePhoto: vi.fn(),
  listener: undefined as undefined | ((items: Recipe[]) => void),
  recipes: [] as Recipe[],
  posts: [] as DiscussionPost[],
  tips: [] as CookingTip[],
  addDiscussionPost: vi.fn(),
}));
vi.mock('../src/services/recipeService', () => ({
  createRecipe: mock.createRecipe,
  updateRecipe: mock.updateRecipe,
  saveAuthorName: mock.saveAuthorName,
  saveRecipeReview: mock.saveRecipeReview,
  getSavedAuthorNames: () => ['Saved Name'],
  FOOD_EMOJIS: ['🍳'],
  getRecipeEmoji: () => '🍳',
  subscribeToRecipes: (callback: (items: Recipe[]) => void) => { mock.listener = callback; callback(mock.recipes); return () => {}; },
  subscribeToDiscussion: (callback: (items: DiscussionPost[]) => void) => { callback(mock.posts); return () => {}; },
  subscribeToCookingTips: (callback: (items: CookingTip[]) => void) => { callback(mock.tips); return () => {}; },
  toggleFavorite: vi.fn(), deleteRecipe: vi.fn(), addDiscussionPost: mock.addDiscussionPost, deleteDiscussionPost: vi.fn(),
  addCookingTip: vi.fn(), addRecipeTip: vi.fn(),
}));
vi.mock('../src/services/imageService', () => ({ uploadRecipePhoto: mock.uploadRecipePhoto }));

const baseRecipe: Recipe = {
  id: 'r1', title: 'Family Soup', sourceType: 'manual', category: 'Family Favorites',
  contributorName: 'Anonymous', ingredients: ['Water'], instructions: ['Heat'],
  createdAt: 1, updatedAt: 1, madeCount: 23,
};
const photoRecipe: Recipe = {
  ...baseRecipe, title: 'Photo recipe', sourceType: 'photo_note', imageUrl: 'https://example.invalid/card.jpg',
  ingredients: ['See recipe card photo above.'], instructions: ['Follow the steps on the uploaded recipe card photo.'],
};
const modalProps = { onClose: vi.fn(), onSaved: vi.fn() };
const detailProps = { onClose: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  mock.posts = [];
  mock.tips = [];
  mock.addDiscussionPost.mockResolvedValue('new-post');
  mock.createRecipe.mockResolvedValue('new');
  mock.updateRecipe.mockResolvedValue(undefined);
  mock.saveRecipeReview.mockResolvedValue(undefined);
  mock.uploadRecipePhoto.mockResolvedValue('https://example.invalid/upload.jpg');
  mock.recipes = [baseRecipe, { ...baseRecipe, id: 'r2', title: 'Dinner', category: 'Dinners', isFavorite: true }];
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Cookbook navigation and realtime detail', () => {
  it('keeps the mobile header compact until the menu is explicitly opened', () => {
    render(<App />);
    const menu = screen.getByRole('button', { name: 'Open cookbook menu' });
    const header = menu.closest('header')!;
    const panel = document.getElementById('cookbook-menu')!;
    expect(header.className).toContain('fixed');
    expect(panel.classList.contains('hidden')).toBe(true);
    expect(screen.getByRole('button', { name: 'Add Recipe' })).toBeTruthy();
    fireEvent.scroll(window, { target: { scrollY: 200 } });
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(menu);
    expect(panel.classList.contains('hidden')).toBe(false);
    fireEvent.scroll(window, { target: { scrollY: 0 } });
    expect(menu.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(menu.getAttribute('aria-expanded')).toBe('false');
  });

  it('treats Family Favorites as a category, independent of the heart filter', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Family Favorites', exact: true }));
    expect(screen.getByRole('button', { name: 'Family Soup' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Dinner', exact: true })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'All Recipes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Favorites (1)' }));
    expect(screen.queryByRole('button', { name: 'Family Soup' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Dinner', exact: true })).toBeTruthy();
  });

  it('updates the currently open recipe from the live snapshot', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Family Soup' }));
    const dialog = screen.getByRole('dialog');
    act(() => mock.listener?.([{ ...baseRecipe, madeCount: 24, storyNote: 'New shared note', contributorName: 'Cami' }]));
    expect(within(dialog).getByText('New shared note')).toBeTruthy();
    expect(within(dialog).getByText('Cami')).toBeTruthy();
  });
});

describe('responsive Kitchen Chat and Cooking Tips', () => {
  const longTitle = 'Creamy White Chicken Chili (Stovetop or Slow Cooker) with Homemade Roasted Garlic';
  const longMessage = 'https://example.com/' + 'longunbrokenword'.repeat(30);

  it('constrains recipe tags and long chat text while keeping send and tag removal available', async () => {
    mock.recipes = [{ ...baseRecipe, title: longTitle }];
    mock.posts = [{
      id: 'p1', author: 'LongFamilyName'.repeat(8), text: longMessage,
      recipeId: 'r1', recipeTitle: longTitle, createdAt: 1,
    }];
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Kitchen Board (1)' }));
    const chat = screen.getByRole('region', { name: 'Kitchen chat' });
    const select = within(chat).getByRole('combobox', { name: 'Tag a recipe (optional)' }) as HTMLSelectElement;
    expect(select.className).toContain('min-w-0');
    expect(select.className).toContain('max-w-full');
    expect(select.className).toContain('w-full');
    expect(within(chat).getByText(longMessage).className).toContain('[overflow-wrap:anywhere]');
    const recipeLink = within(chat).getByRole('button', { name: 'Recipe: ' + longTitle });
    expect(recipeLink.className).toContain('max-w-full');
    expect(within(recipeLink).getByText('Recipe: ' + longTitle).className).toContain('[overflow-wrap:anywhere]');
    fireEvent.change(select, { target: { value: 'r1' } });
    expect(within(chat).getByText('Tagged: ' + longTitle)).toBeTruthy();
    fireEvent.click(within(chat).getByRole('button', { name: 'Remove recipe tag' }));
    expect(select.value).toBe('');
    fireEvent.change(select, { target: { value: 'r1' } });
    fireEvent.change(within(chat).getByPlaceholderText('Type a message...'), { target: { value: 'Great recipe!' } });
    fireEvent.click(within(chat).getByRole('button', { name: 'Send' }));
    await waitFor(() => {
      expect(mock.addDiscussionPost).toHaveBeenCalledWith(expect.objectContaining({
        text: 'Great recipe!', recipeId: 'r1', recipeTitle: longTitle,
      }));
      expect(select.value).toBe('');
    });
  });

  it('also bounds the linked-recipe dropdown and long text in Cooking Tips', () => {
    mock.recipes = [{ ...baseRecipe, title: longTitle }];
    mock.tips = [{ id: 'tip1', author: 'Family', text: longMessage, linkedRecipeId: 'r1', linkedRecipeTitle: longTitle, createdAt: 1 }];
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Cooking Tips (1)' }));
    const tips = screen.getByRole('region', { name: 'Cooking tips' });
    const select = within(tips).getByRole('combobox', { name: 'Optional: link an alternative recipe' });
    expect(select.className).toContain('max-w-full');
    expect(select.className).toContain('min-w-0');
    expect(within(tips).getByText(longMessage).parentElement?.className).toContain('[overflow-wrap:anywhere]');
    const recipeLink = within(tips).getByRole('button', { name: 'Alternative Recipe: ' + longTitle });
    expect(recipeLink.className).toContain('max-w-full');
    fireEvent.click(recipeLink);
    expect(screen.getByRole('dialog', { name: longTitle })).toBeTruthy();
  });
});

describe('recipe creation and editing', () => {
  it('makes the same contributor field available in every creation mode', () => {
    render(<RecipeModal {...modalProps} />);
    fireEvent.change(screen.getByLabelText('Added by (optional)'), { target: { value: 'Cami' } });
    for (const label of ['Link from Website', 'Write with AI', 'Upload Recipe Card', 'Write from Scratch']) {
      fireEvent.click(screen.getByRole('button', { name: label }));
      expect((screen.getByLabelText('Added by (optional)') as HTMLInputElement).value).toBe('Cami');
    }
  });

  it('edits an anonymous photo recipe without overwriting its existing content', async () => {
    render(<RecipeModal recipe={{ ...photoRecipe, storyNote: 'Keep this note' }} {...modalProps} />);
    expect((screen.getByLabelText('Added by (optional)') as HTMLInputElement).value).toBe('');
    fireEvent.change(screen.getByLabelText('Added by (optional)'), { target: { value: 'Kailyn' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review Recipe' }));
    expect(mock.updateRecipe).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => expect(mock.updateRecipe).toHaveBeenCalledWith('r1', expect.objectContaining({
      title: 'Photo recipe', contributorName: 'Kailyn', imageUrl: photoRecipe.imageUrl,
      storyNote: 'Keep this note', ingredients: photoRecipe.ingredients, category: 'Family Favorites',
    })));
    expect(mock.saveAuthorName).toHaveBeenCalledWith('Kailyn');
  });

  it('creates a Quick Photo recipe with its contributor and prevents duplicate submissions', async () => {
    let resolveSave: (value: string) => void = () => {};
    mock.createRecipe.mockReturnValueOnce(new Promise<string>((resolve) => { resolveSave = resolve; }));
    const { container } = render(<RecipeModal {...modalProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'Upload Recipe Card' }));
    fireEvent.change(screen.getByLabelText('Recipe Title *'), { target: { value: 'Pancakes' } });
    fireEvent.change(screen.getByLabelText('Added by (optional)'), { target: { value: 'Aaron' } });
    fireEvent.change(screen.getByLabelText('Upload recipe card photo'), {
      target: { files: [new File(['test'], 'card.jpg', { type: 'image/jpeg' })] },
    });
    await waitFor(() => expect(screen.getByAltText('Recipe card')).toBeTruthy());
    fireEvent.click(screen.getByRole('checkbox', { name: 'This photo contains the written ingredients and directions.' }));
    fireEvent.click(screen.getByRole('button', { name: 'Review Recipe' }));
    expect(mock.createRecipe).not.toHaveBeenCalled();
    const confirm = screen.getByRole('button', { name: 'Add to Cookbook' });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(mock.createRecipe).toHaveBeenCalledTimes(1);
    expect(mock.createRecipe).toHaveBeenCalledWith(expect.objectContaining({ sourceType: 'photo_note', contributorName: 'Aaron', recipeCardImageUrl: 'https://example.invalid/upload.jpg' }));
    await act(async () => resolveSave('new'));
    expect(screen.getByRole('status').textContent).toContain('Recipe added to the cookbook!');
  });

  it('preserves a bookmarked recipe while editing its attribution', async () => {
    const recipe: Recipe = { ...baseRecipe, sourceType: 'url', sourceUrl: 'https://example.com/pasta', ingredients: ['Visit link to view full ingredients and measurements.'], instructions: ['Click the link button to open the full recipe on the original website.'], imageUrl: 'https://example.com/pasta.jpg', subtitle: 'Custom title and image', contributorName: 'Old Name' };
    render(<RecipeModal recipe={recipe} {...modalProps} />);
    fireEvent.change(screen.getByLabelText('Added by (optional)'), { target: { value: 'New Name' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review Recipe' }));
    expect(mock.updateRecipe).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => expect(mock.updateRecipe).toHaveBeenCalledWith('r1', expect.objectContaining({
      contributorName: 'New Name', title: recipe.title, imageUrl: recipe.imageUrl, subtitle: recipe.subtitle, sourceUrl: recipe.sourceUrl,
    })));
  });

  it('keeps the contributor through AI generation and only shows save after review', async () => {
    vi.spyOn(aiRecipeExtractor, 'extractFromInput').mockResolvedValueOnce({
      title: 'AI Pancakes', ingredients: ['Flour'], instructions: ['Cook'],
    });
    render(<RecipeModal {...modalProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'Write with AI' }));
    expect(screen.queryByRole('button', { name: 'Add to Cookbook' })).toBeNull();
    fireEvent.change(screen.getByLabelText('Added by (optional)'), { target: { value: 'Cami' } });
    fireEvent.change(screen.getByLabelText('Recipe notes for AI'), { target: { value: 'Pancake notes' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate Recipe with AI' }));
    await waitFor(() => expect((screen.getByLabelText('Recipe Title *') as HTMLInputElement).value).toBe('AI Pancakes'));
    expect((screen.getByLabelText('Added by (optional)') as HTMLInputElement).value).toBe('Cami');
    expect(screen.getByRole('button', { name: 'Review Recipe' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Review Recipe' }));
    expect(screen.getByText('Ingredients and directions are included')).toBeTruthy();
    expect(mock.createRecipe).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Add to Cookbook' }));
    await waitFor(() => expect(mock.createRecipe).toHaveBeenCalledWith(expect.objectContaining({ ingredients: ['Flour'], instructions: ['Cook'], contributorName: 'Cami' })));
  });
});

describe('data-loss prevention and recipe confirmation', () => {
  const fillWritten = () => {
    fireEvent.change(screen.getByLabelText('Recipe Title *'), { target: { value: 'My family recipe' } });
    fireEvent.change(screen.getByPlaceholderText('e.g. 2 cups all-purpose flour'), { target: { value: '2 cups flour' } });
    fireEvent.change(screen.getByPlaceholderText('Describe step 1...'), { target: { value: 'Mix and bake' } });
  };

  it('keeps ingredients AND directions when a user switches to Upload Recipe Card to attach a meal photo', async () => {
    const { container } = render(<RecipeModal {...modalProps} />);
    fillWritten();
    fireEvent.click(screen.getByRole('button', { name: 'Upload Recipe Card' }));
    fireEvent.change(screen.getByLabelText('Upload meal photo'), { target: { files: [new File(['photo'], 'meal.jpg', { type: 'image/jpeg' })] } });
    await waitFor(() => expect(screen.getByAltText('Meal photo')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Review Recipe' }));
    expect(screen.getByText('2 cups flour')).toBeTruthy();
    expect(screen.getByText('Mix and bake')).toBeTruthy();
    expect(mock.createRecipe).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Back to Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Write from Scratch' }));
    expect((screen.getByPlaceholderText('e.g. 2 cups all-purpose flour') as HTMLInputElement).value).toBe('2 cups flour');
    fireEvent.click(screen.getByRole('button', { name: 'Review Recipe' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add to Cookbook' }));
    await waitFor(() => expect(mock.createRecipe).toHaveBeenCalledWith(expect.objectContaining({
      sourceType: 'manual', ingredients: ['2 cups flour'], instructions: ['Mix and bake'], imageUrl: 'https://example.invalid/upload.jpg',
    })));
  });

  it('retains AI-generated recipe content after attaching a picture via the card tab', async () => {
    vi.spyOn(aiRecipeExtractor, 'extractFromInput').mockResolvedValueOnce({ title: 'AI recipe', ingredients: ['1 egg'], instructions: ['Cook the egg'] });
    const { container } = render(<RecipeModal {...modalProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'Write with AI' }));
    fireEvent.change(screen.getByLabelText('Recipe notes for AI'), { target: { value: 'Egg recipe' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate Recipe with AI' }));
    await waitFor(() => expect(screen.getByLabelText('Recipe Title *')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Upload Recipe Card' }));
    fireEvent.change(screen.getByLabelText('Upload meal photo'), { target: { files: [new File(['photo'], 'egg.jpg', { type: 'image/jpeg' })] } });
    await waitFor(() => expect(screen.getByAltText('Meal photo')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Review Recipe' }));
    expect(screen.getByText('1 egg')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add to Cookbook' }));
    await waitFor(() => expect(mock.createRecipe).toHaveBeenCalledWith(expect.objectContaining({ sourceType: 'manual', ingredients: ['1 egg'], instructions: ['Cook the egg'] })));
  });

  it('opens a legacy photo-only entry directly in the complete editor and preserves its original info', async () => {
    const legacy = { ...photoRecipe, title: 'Family Pasta', contributorName: 'Anslie', cookTime: '35 min', subtitle: 'Family favorite', storyNote: 'Keep this note' };
    mock.recipes = [legacy];
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Family Pasta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit & complete recipe' }));
    expect((screen.getByLabelText('Recipe Title *') as HTMLInputElement).value).toBe('Family Pasta');
    expect((screen.getByPlaceholderText('e.g. 2 cups all-purpose flour') as HTMLInputElement).value).toBe('');
    expect((screen.getByPlaceholderText('Describe step 1...') as HTMLTextAreaElement).value).toBe('');
    fireEvent.change(screen.getByPlaceholderText('e.g. 2 cups all-purpose flour'), { target: { value: 'Pasta' } });
    fireEvent.change(screen.getByPlaceholderText('Describe step 1...'), { target: { value: 'Boil' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review Recipe' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => expect(mock.updateRecipe).toHaveBeenCalledWith('r1', expect.objectContaining({
      sourceType: 'manual', imageUrl: legacy.imageUrl, title: legacy.title, contributorName: 'Anslie',
      cookTime: '35 min', subtitle: 'Family favorite', storyNote: 'Keep this note', ingredients: ['Pasta'], instructions: ['Boil'],
    })));
    expect(mock.createRecipe).not.toHaveBeenCalled();
    expect(screen.getByText('Changes saved!')).toBeTruthy();
  });

  it('blocks incomplete written recipes rather than publishing made-up placeholder directions', () => {
    render(<RecipeModal {...modalProps} />);
    fireEvent.change(screen.getByLabelText('Recipe Title *'), { target: { value: 'Incomplete recipe' } });
    fireEvent.change(screen.getByPlaceholderText('e.g. 2 cups all-purpose flour'), { target: { value: 'Flour' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review Recipe' }));
    expect(screen.getByRole('alert').textContent).toContain('at least one ingredient and one direction');
    expect(mock.createRecipe).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Add to Cookbook' })).toBeNull();
  });

  it('requires confirmation that a new photo-only upload contains a written recipe', async () => {
    const { container } = render(<RecipeModal {...modalProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'Upload Recipe Card' }));
    fireEvent.change(screen.getByLabelText('Recipe Title *'), { target: { value: 'Dish only' } });
    fireEvent.change(screen.getByLabelText('Upload meal photo'), { target: { files: [new File(['photo'], 'meal.jpg', { type: 'image/jpeg' })] } });
    await waitFor(() => expect(screen.getByAltText('Meal photo')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Review Recipe' }));
    expect(screen.getByRole('alert').textContent).toContain('A meal photo alone is not a recipe');
    fireEvent.change(screen.getByLabelText('Upload recipe card photo'), { target: { files: [new File(['card'], 'card.jpg', { type: 'image/jpeg' })] } });
    await waitFor(() => expect(screen.getByAltText('Recipe card')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Review Recipe' }));
    expect(screen.getByRole('alert').textContent).toContain('Confirm the photo shows the written recipe');
    expect(mock.createRecipe).not.toHaveBeenCalled();
  });

  it('stores a meal photo and a separate recipe card photo, retaining both across modes and in the draft', async () => {
    mock.uploadRecipePhoto.mockResolvedValueOnce('https://example.invalid/dish.jpg').mockResolvedValueOnce('https://example.invalid/card.jpg');
    const view = render(<RecipeModal {...modalProps} />);
    fillWritten();
    fireEvent.change(screen.getByLabelText('Upload meal photo'), { target: { files: [new File(['dish'], 'meal.jpg', { type: 'image/jpeg' })] } });
    await waitFor(() => expect(screen.getByAltText('Meal photo').getAttribute('src')).toBe('https://example.invalid/dish.jpg'));
    fireEvent.change(screen.getByLabelText('Upload recipe card photo'), { target: { files: [new File(['card'], 'card.jpg', { type: 'image/jpeg' })] } });
    await waitFor(() => expect(screen.getByAltText('Recipe card').getAttribute('src')).toBe('https://example.invalid/card.jpg'));
    view.unmount();
    render(<RecipeModal {...modalProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'Upload Recipe Card' }));
    expect(screen.getByAltText('Meal photo').getAttribute('src')).toBe('https://example.invalid/dish.jpg');
    expect(screen.getByAltText('Recipe card').getAttribute('src')).toBe('https://example.invalid/card.jpg');
    fireEvent.click(screen.getByRole('button', { name: 'Review Recipe' }));
    expect(screen.getByAltText('Meal photo preview').getAttribute('src')).toBe('https://example.invalid/dish.jpg');
    expect(screen.getByAltText('Written recipe card preview').getAttribute('src')).toBe('https://example.invalid/card.jpg');
    fireEvent.click(screen.getByRole('button', { name: 'Add to Cookbook' }));
    await waitFor(() => expect(mock.createRecipe).toHaveBeenCalledWith(expect.objectContaining({
      sourceType: 'manual', imageUrl: 'https://example.invalid/dish.jpg',
      recipeCardImageUrl: 'https://example.invalid/card.jpg', ingredients: ['2 cups flour'], instructions: ['Mix and bake'],
    })));
  });

  it('allows a readable recipe card and a separate meal photo even without typed text', async () => {
    mock.uploadRecipePhoto.mockResolvedValueOnce('https://example.invalid/card.jpg').mockResolvedValueOnce('https://example.invalid/dish.jpg');
    render(<RecipeModal {...modalProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'Upload Recipe Card' }));
    fireEvent.change(screen.getByLabelText('Recipe Title *'), { target: { value: 'Card recipe' } });
    fireEvent.change(screen.getByLabelText('Upload recipe card photo'), { target: { files: [new File(['card'], 'card.jpg', { type: 'image/jpeg' })] } });
    await waitFor(() => expect(screen.getByAltText('Recipe card')).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Upload meal photo'), { target: { files: [new File(['dish'], 'dish.jpg', { type: 'image/jpeg' })] } });
    await waitFor(() => expect(screen.getByAltText('Meal photo')).toBeTruthy());
    fireEvent.click(screen.getByRole('checkbox', { name: 'This photo contains the written ingredients and directions.' }));
    fireEvent.click(screen.getByRole('button', { name: 'Review Recipe' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add to Cookbook' }));
    await waitFor(() => expect(mock.createRecipe).toHaveBeenCalledWith(expect.objectContaining({
      sourceType: 'photo_note', imageUrl: 'https://example.invalid/dish.jpg', recipeCardImageUrl: 'https://example.invalid/card.jpg',
    })));
  });

  it('restores an unfinished draft with bulk ingredients and clears it only after confirmed saving', async () => {
    const view = render(<RecipeModal {...modalProps} />);
    fillWritten();
    fireEvent.click(screen.getByRole('button', { name: /Paste entire list at once/ }));
    fireEvent.change(screen.getByPlaceholderText(/2 cups flour/), { target: { value: 'Flour\nSugar' } });
    view.unmount();
    render(<RecipeModal {...modalProps} />);
    expect(screen.getByText(/Draft restored/)).toBeTruthy();
    expect(screen.getByDisplayValue('Flour')).toBeTruthy();
    expect(screen.getByDisplayValue('Sugar')).toBeTruthy();
    expect(screen.getByDisplayValue('Mix and bake')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Review Recipe' }));
    expect(localStorage.getItem('cookbook_recipe_draft_v1:new')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add to Cookbook' }));
    await waitFor(() => expect(screen.getByText('Recipe added to the cookbook!')).toBeTruthy());
    expect(localStorage.getItem('cookbook_recipe_draft_v1:new')).toBeNull();
  });

  it('keeps the review and draft on a failed save and shows success only after a retry succeeds', async () => {
    mock.createRecipe.mockRejectedValueOnce(new Error('Network failure'));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<RecipeModal {...modalProps} />);
    fillWritten();
    fireEvent.click(screen.getByRole('button', { name: 'Review Recipe' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add to Cookbook' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Could not save recipe'));
    expect(screen.queryByText('Recipe added to the cookbook!')).toBeNull();
    expect(localStorage.getItem('cookbook_recipe_draft_v1:new')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add to Cookbook' }));
    await waitFor(() => expect(screen.getByText('Recipe added to the cookbook!')).toBeTruthy());
    expect(mock.createRecipe).toHaveBeenCalledTimes(2);
    errorSpy.mockRestore();
  });
});

describe('recipe detail interactions', () => {
  it('hides retired Made This counts and controls even on recipes with legacy marks', () => {
    mock.recipes = [{ ...baseRecipe, madeByDeviceIds: ['legacy-browser'] }];
    render(<App />);
    expect(screen.queryByText(/Made 23/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Family Soup' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByRole('button', { name: /made this|made it|undo/i })).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Add Review' })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Add to favorites' })).toBeTruthy();
  });

  it('allows reviews to be saved without the retired Made This feature', async () => {
    render(<RecipeDetailModal recipe={baseRecipe} {...detailProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Review' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Review' }));
    await waitFor(() => expect(mock.saveRecipeReview).toHaveBeenCalledWith('r1', expect.objectContaining({
      ease: 4, price: 4, time: 4,
    })));
  });

  it('shows an uncropped recipe-card image, opens a zoomable viewer and closes it without closing the recipe', () => {
    render(<RecipeDetailModal recipe={photoRecipe} {...detailProps} />);
    expect(screen.getByAltText('Full recipe card for Photo recipe').className).toContain('object-contain');
    fireEvent.click(screen.getByRole('button', { name: 'Enlarge recipe card' }));
    const photoDialog = screen.getByRole('dialog', { name: 'Enlarged recipe photo' });
    fireEvent.click(within(photoDialog).getByRole('button', { name: 'Zoom in' }));
    expect(within(photoDialog).getByAltText('Enlarged photo of Photo recipe').className).toContain('w-[200%]');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Enlarged recipe photo' })).toBeNull();
    expect(detailProps.onClose).not.toHaveBeenCalled();
  });

  it('displays and zooms both distinct photo types independently', () => {
    const twoPhotos = { ...baseRecipe, imageUrl: 'https://example.invalid/dish.jpg', recipeCardImageUrl: 'https://example.invalid/card.jpg' };
    render(<RecipeDetailModal recipe={twoPhotos} {...detailProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'Enlarge recipe photo' }));
    expect(screen.getByAltText('Enlarged photo of Family Soup').getAttribute('src')).toBe(twoPhotos.imageUrl);
    fireEvent.click(screen.getByRole('button', { name: 'Close enlarged recipe photo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enlarge recipe card' }));
    expect(screen.getByAltText('Enlarged photo of Family Soup').getAttribute('src')).toBe(twoPhotos.recipeCardImageUrl);
  });

  it('puts cooking instructions before community discussion', () => {
    render(<RecipeDetailModal recipe={baseRecipe} {...detailProps} />);
    const directions = screen.getByRole('heading', { name: '🥣 Directions' });
    const discussion = screen.getByText(/Tips & Variations/);
    expect(directions.compareDocumentPosition(discussion) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
