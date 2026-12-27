import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  onSnapshot,
  query,
  orderBy,
  arrayUnion,
  runTransaction,
  Unsubscribe
} from 'firebase/firestore';
import { db } from '../firebase';
import { calculateMadeUpdate } from './madeStatus';
import { Recipe, RecipeTip, DiscussionPost, CookingTip, MealReview } from '../types/recipe';

/**
 * Generic Firestore collection base class encapsulating realtime subscriptions
 * and document creation without leaking SDK details to UI components.
 */
abstract class FirestoreCollectionService<T extends { id?: string }> {
  protected readonly collectionName: string;

  constructor(collectionName: string) {
    this.collectionName = collectionName;
  }

  subscribe(callback: (items: T[]) => void): Unsubscribe {
    const q = query(collection(db, this.collectionName), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const items: T[] = [];
        snapshot.forEach((docSnap) => {
          items.push({ id: docSnap.id, ...(docSnap.data() as Omit<T, 'id'>) } as T);
        });
        callback(items);
      },
      (error) => {
        console.error(`Firestore listener error (${this.collectionName}):`, error);
        callback([]);
      }
    );
  }

  protected async createDocument(data: Record<string, unknown>): Promise<string> {
    const docRef = await addDoc(collection(db, this.collectionName), data);
    return docRef.id;
  }
}

export class RecipeRepository extends FirestoreCollectionService<Recipe> {
  constructor() {
    super('recipes');
  }

  async create(recipe: Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const now = Date.now();
    return this.createDocument({
      ...recipe,
      createdAt: now,
      updatedAt: now,
      isFavorite: recipe.isFavorite || false,
    });
  }

  async update(id: string, updates: Partial<Recipe>): Promise<void> {
    await updateDoc(doc(db, this.collectionName, id), {
      ...updates,
      updatedAt: Date.now(),
    });
  }

  async delete(id: string): Promise<void> {
    await deleteDoc(doc(db, this.collectionName, id));
  }

  async toggleFavorite(recipe: Recipe): Promise<void> {
    if (!recipe.id) return;
    await this.update(recipe.id, { isFavorite: !recipe.isFavorite });
  }

  async addTip(recipeId: string, tip: RecipeTip): Promise<void> {
    await updateDoc(doc(db, this.collectionName, recipeId), {
      tips: arrayUnion(tip),
      updatedAt: Date.now(),
    });
  }

  async setMadeStatus(recipeId: string, deviceId: string, made: boolean): Promise<void> {
    const recipeRef = doc(db, this.collectionName, recipeId);
    await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(recipeRef);
      if (!snapshot.exists()) throw new Error('This recipe no longer exists.');
      const update = calculateMadeUpdate(snapshot.data() as Recipe, deviceId, made);
      if (update) transaction.update(recipeRef, { ...update, updatedAt: Date.now() });
    });
  }

  async saveReview(id: string, review: MealReview | null): Promise<void> {
    await updateDoc(doc(db, this.collectionName, id), {
      review: review ?? deleteField(),
      updatedAt: Date.now(),
    });
  }
}

export class DiscussionService extends FirestoreCollectionService<DiscussionPost> {
  constructor() {
    super('discussion');
  }

  async postMessage(post: Omit<DiscussionPost, 'id'>): Promise<string> {
    return this.createDocument({ ...post, createdAt: Date.now() });
  }

  async deleteMessage(id: string): Promise<void> {
    await deleteDoc(doc(db, this.collectionName, id));
  }
}

export class CookingTipService extends FirestoreCollectionService<CookingTip> {
  constructor() {
    super('cooking_tips');
  }

  async addTip(tip: Omit<CookingTip, 'id'>): Promise<string> {
    return this.createDocument({ ...tip, createdAt: Date.now() });
  }
}

export class AuthorPreferences {
  private readonly storageKey = 'cookbook_saved_authors';
  private readonly maxNames = 8;

  getSavedNames(): string[] {
    try {
      const raw = localStorage.getItem(this.storageKey);
      const names: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(names)
        ? names.filter((name): name is string => typeof name === 'string' && !!name.trim() && name.toLowerCase() !== 'anonymous')
        : [];
    } catch {
      return [];
    }
  }

  saveName(name: string): string[] {
    const trimmed = name.trim();
    if (!trimmed) return this.getSavedNames();
    const existing = this.getSavedNames().filter((n) => n.toLowerCase() !== trimmed.toLowerCase());
    const updated = [trimmed, ...existing].slice(0, this.maxNames);
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(updated));
    } catch {}
    return updated;
  }
}

export const recipeRepository = new RecipeRepository();
export const discussionService = new DiscussionService();
export const cookingTipService = new CookingTipService();
export const authorPreferences = new AuthorPreferences();

// Clean function exports delegating to the singleton services
export const subscribeToRecipes = (cb: (recipes: Recipe[]) => void) => recipeRepository.subscribe(cb);
export const createRecipe = (r: Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'>) => recipeRepository.create(r);
export const updateRecipe = (id: string, updates: Partial<Recipe>) => recipeRepository.update(id, updates);
export const deleteRecipe = (id: string) => recipeRepository.delete(id);
export const toggleFavorite = (r: Recipe) => recipeRepository.toggleFavorite(r);
export const addRecipeTip = (id: string, tip: RecipeTip) => recipeRepository.addTip(id, tip);
export const setRecipeMade = (id: string, deviceId: string, made: boolean) => recipeRepository.setMadeStatus(id, deviceId, made);
export const saveRecipeReview = (id: string, review: MealReview | null) => recipeRepository.saveReview(id, review);

export const subscribeToDiscussion = (cb: (posts: DiscussionPost[]) => void) => discussionService.subscribe(cb);
export const addDiscussionPost = (post: Omit<DiscussionPost, 'id'>) => discussionService.postMessage(post);
export const deleteDiscussionPost = (id: string) => discussionService.deleteMessage(id);

export const subscribeToCookingTips = (cb: (tips: CookingTip[]) => void) => cookingTipService.subscribe(cb);
export const addCookingTip = (tip: Omit<CookingTip, 'id'>) => cookingTipService.addTip(tip);

export const getSavedAuthorNames = () => authorPreferences.getSavedNames();
export const saveAuthorName = (name: string) => authorPreferences.saveName(name);

export const FOOD_EMOJIS = ['🍳', '🍲', '🍗', '🥩', '🍝', '🌮', '🍕', '🥗', '🥪', '🥞', '🍪', '🍰', '🥧', '🍞', '🥤'];

export function getRecipeEmoji(recipe: Pick<Recipe, 'emoji' | 'title' | 'category'>): string {
  if (recipe.emoji) return recipe.emoji;
  const t = (recipe.title || '').toLowerCase();
  if (/pancake|waffle|syrup|bacon|egg|oat/.test(t)) return '🥞';
  if (/soup|chili|stew|chowder|broth/.test(t)) return '🍲';
  if (/salad|slaw/.test(t)) return '🥗';
  if (/cookie|brownie|bar/.test(t)) return '🍪';
  if (/cake|cupcake|frosting/.test(t)) return '🍰';
  if (/pie|tart|cobbler/.test(t)) return '🥧';
  if (/bread|roll|bun|muffin|biscuit/.test(t)) return '🍞';
  if (/pasta|spaghetti|alfredo|lasagna|noodle|mac/.test(t)) return '🍝';
  if (/taco|wrap|burrito|enchilada|quesadilla/.test(t)) return '🌮';
  if (/pizza/.test(t)) return '🍕';
  if (/sandwich|burger|sub|panini/.test(t)) return '🥪';
  if (/chicken|turkey/.test(t)) return '🍗';
  if (/beef|steak|roast|pork|rib/.test(t)) return '🥩';
  switch (recipe.category) {
    case 'Baking & Desserts': return '🍰';
    case 'Soups & Salads': return '🍲';
    case 'Breakfast': return '🥞';
    default: return '🍳';
  }
}
