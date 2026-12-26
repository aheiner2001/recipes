import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  onSnapshot,
  query,
  orderBy
} from 'firebase/firestore';
import { db } from '../firebase';
import { Recipe, MealReview } from '../types/recipe';

const RECIPES_COLLECTION = 'recipes';

/**
 * Listen to recipes in realtime.
 * Always returns an unsubscribe function to satisfy teardown requirements.
 */
export function subscribeToRecipes(callback: (recipes: Recipe[]) => void) {
  const q = query(
    collection(db, RECIPES_COLLECTION),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Recipe[] = [];
      snapshot.forEach((docSnap) => {
        items.push({
          id: docSnap.id,
          ...(docSnap.data() as Omit<Recipe, 'id'>),
        });
      });
      callback(items);
    },
    (error) => {
      console.error('Error fetching recipes realtime:', error);
      callback([]);
    }
  );
}

/**
 * Add a new recipe to Firestore.
 */
export async function createRecipe(recipe: Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const now = Date.now();
  const cleanRecipe = {
    ...recipe,
    createdAt: now,
    updatedAt: now,
    isFavorite: recipe.isFavorite || false,
  };
  const docRef = await addDoc(collection(db, RECIPES_COLLECTION), cleanRecipe);
  return docRef.id;
}

/**
 * Update an existing recipe.
 */
export async function updateRecipe(id: string, updates: Partial<Recipe>): Promise<void> {
  const docRef = doc(db, RECIPES_COLLECTION, id);
  await updateDoc(docRef, {
    ...updates,
    updatedAt: Date.now(),
  });
}

/**
 * Delete a recipe.
 */
export async function deleteRecipe(id: string): Promise<void> {
  const docRef = doc(db, RECIPES_COLLECTION, id);
  await deleteDoc(docRef);
}

/**
 * Toggle favorite recipe.
 */
export async function toggleFavorite(recipe: Recipe): Promise<void> {
  if (!recipe.id) return;
  const docRef = doc(db, RECIPES_COLLECTION, recipe.id);
  await updateDoc(docRef, {
    isFavorite: !recipe.isFavorite,
    updatedAt: Date.now(),
  });
}

/**
 * Save or clear an optional meal review (ease, price, time).
 */
export async function saveRecipeReview(id: string, review: MealReview | null): Promise<void> {
  const docRef = doc(db, RECIPES_COLLECTION, id);
  await updateDoc(docRef, {
    review: review ?? deleteField(),
    updatedAt: Date.now(),
  });
}
