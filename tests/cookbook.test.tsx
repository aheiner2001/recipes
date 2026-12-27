// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from '../src/App';
import { RecipeModal } from '../src/components/RecipeModal';
import { RecipeDetailModal } from '../src/components/RecipeDetailModal';
import { aiRecipeExtractor } from '../src/services/aiRecipeService';
import { getMadeDeviceId } from '../src/services/madeStatus';
import type { Recipe } from '../src/types/recipe';

const mock = vi.hoisted(() => ({
  createRecipe: vi.fn(),
  updateRecipe: vi.fn(),
  saveAuthorName: vi.fn(),
  setRecipeMade: vi.fn(),
  uploadRecipePhoto: vi.fn(),
  listener: undefined as undefined | ((items: Recipe[]) => void),
  recipes: [] as Recipe[],
}));
vi.mock('../src/services/recipeService', () => ({
  createRecipe: mock.createRecipe,
  updateRecipe: mock.updateRecipe,
  saveAuthorName: mock.saveAuthorName,
  setRecipeMade: mock.setRecipeMade,
  getSavedAuthorNames: () => ['Saved Name'],
  FOOD_EMOJIS: ['🍳'],
  getRecipeEmoji: () => '🍳',
  subscribeToRecipes: (callback: (items: Recipe[]) => void) => { mock.listener = callback; callback(mock.recipes); return () => {}; },
  subscribeToDiscussion: (callback: (items: unknown[]) => void) => { callback([]); return () => {}; },
  subscribeToCookingTips: (callback: (items: unknown[]) => void) => { callback([]); return () => {}; },
  toggleFavorite: vi.fn(), deleteRecipe: vi.fn(), addDiscussionPost: vi.fn(), deleteDiscussionPost: vi.fn(),
  addCookingTip: vi.fn(), addRecipeTip: vi.fn(), saveRecipeReview: vi.fn(),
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
  mock.createRecipe.mockResolvedValue('new');
  mock.updateRecipe.mockResolvedValue(undefined);
  mock.setRecipeMade.mockResolvedValue(undefined);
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
    expect(within(dialog).getByRole('button', { name: 'Made this · 23' })).toBeTruthy();
    act(() => mock.listener?.([{ ...baseRecipe, madeCount: 24, storyNote: 'New shared note', contributorName: 'Cami' }]));
    expect(within(dialog).getByRole('button', { name: 'Made this · 24' })).toBeTruthy();
    expect(within(dialog).getByText('New shared note')).toBeTruthy();
    expect(within(dialog).getByText('Cami')).toBeTruthy();
  });
});

describe('recipe creation and editing', () => {
  it('makes the same contributor field available in every creation mode', () => {
    render(<RecipeModal {...modalProps} />);
    fireEvent.change(screen.getByLabelText('Added by (optional)'), { target: { value: 'Cami' } });
    for (const label of ['Link from Website', 'Write with AI', 'Quick Photo', 'Write from Scratch']) {
      fireEvent.click(screen.getByRole('button', { name: label }));
      expect((screen.getByLabelText('Added by (optional)') as HTMLInputElement).value).toBe('Cami');
    }
  });

  it('edits an anonymous photo recipe without overwriting its existing content', async () => {
    render(<RecipeModal recipe={{ ...photoRecipe, storyNote: 'Keep this note' }} {...modalProps} />);
    expect((screen.getByLabelText('Added by (optional)') as HTMLInputElement).value).toBe('');
    fireEvent.change(screen.getByLabelText('Added by (optional)'), { target: { value: 'Kailyn' } });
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
    fireEvent.click(screen.getByRole('button', { name: 'Quick Photo' }));
    fireEvent.change(screen.getByLabelText('Recipe Title *'), { target: { value: 'Pancakes' } });
    fireEvent.change(screen.getByLabelText('Added by (optional)'), { target: { value: 'Aaron' } });
    fireEvent.change(container.querySelector('input[type=file]')!, {
      target: { files: [new File(['test'], 'card.jpg', { type: 'image/jpeg' })] },
    });
    await waitFor(() => expect(screen.getByAltText('Recipe card')).toBeTruthy());
    const form = container.querySelector('#recipe-form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(mock.createRecipe).toHaveBeenCalledTimes(1);
    expect(mock.createRecipe).toHaveBeenCalledWith(expect.objectContaining({ sourceType: 'photo_note', contributorName: 'Aaron' }));
    await act(async () => resolveSave('new'));
  });

  it('preserves a bookmarked recipe while editing its attribution', async () => {
    const recipe: Recipe = { ...baseRecipe, sourceType: 'url', sourceUrl: 'https://example.com/pasta', imageUrl: 'https://example.com/pasta.jpg', subtitle: 'Custom title and image', contributorName: 'Old Name' };
    render(<RecipeModal recipe={recipe} {...modalProps} />);
    fireEvent.change(screen.getByLabelText('Added by (optional)'), { target: { value: 'New Name' } });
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
    expect(screen.getByRole('button', { name: 'Add to Cookbook' })).toBeTruthy();
  });
});

describe('recipe detail interactions', () => {
  it('marks once, updates the count, and permits an explicit undo', async () => {
    let resolve: () => void = () => {};
    mock.setRecipeMade.mockReturnValueOnce(new Promise<void>((done) => { resolve = done; }));
    const { rerender } = render(<RecipeDetailModal recipe={baseRecipe} {...detailProps} />);
    const made = screen.getByRole('button', { name: 'Made this · 23' });
    fireEvent.click(made);
    fireEvent.click(made);
    expect(mock.setRecipeMade).toHaveBeenCalledTimes(1);
    await act(async () => resolve());
    expect((screen.getByRole('button', { name: '✓ Made it · 24' }) as HTMLButtonElement).disabled).toBe(true);
    rerender(<RecipeDetailModal recipe={{ ...baseRecipe, madeCount: 24, madeByDeviceIds: [getMadeDeviceId()] }} {...detailProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'Undo made this' }));
    await waitFor(() => expect(mock.setRecipeMade).toHaveBeenLastCalledWith('r1', getMadeDeviceId(), false));
    expect(screen.getByRole('button', { name: 'Made this · 23' })).toBeTruthy();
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

  it('puts cooking instructions before community discussion', () => {
    render(<RecipeDetailModal recipe={baseRecipe} {...detailProps} />);
    const directions = screen.getByRole('heading', { name: '🥣 Directions' });
    const discussion = screen.getByText(/Tips & Variations/);
    expect(directions.compareDocumentPosition(discussion) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
