import type { Recipe } from '../types/recipe';

const DEVICE_KEY = 'cookbook_made_device_id';
let sessionDeviceId: string | undefined;

/**
 * The cookbook deliberately has no sign-in. An anonymous ID shared by tabs on
 * this browser lets a recipe be marked once without exposing a person's name.
 */
export function getMadeDeviceId(): string {
  if (sessionDeviceId) return sessionDeviceId;
  try {
    const stored = localStorage.getItem(DEVICE_KEY);
    if (stored) return (sessionDeviceId = stored);
  } catch { /* Storage can be unavailable in private browsing. */ }

  sessionDeviceId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `device-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try {
    localStorage.setItem(DEVICE_KEY, sessionDeviceId);
    // If another tab initialized the ID at the same time, prefer the stored ID.
    sessionDeviceId = localStorage.getItem(DEVICE_KEY) || sessionDeviceId;
  } catch { /* The ID remains usable for this session. */ }
  return sessionDeviceId;
}

export type MadeStatus = Pick<Recipe, 'madeCount' | 'madeByDeviceIds'>;

export function recipeWasMadeBy(recipe: MadeStatus, deviceId: string): boolean {
  return Array.isArray(recipe.madeByDeviceIds) && recipe.madeByDeviceIds.includes(deviceId);
}

/**
 * Calculate an idempotent update. Call inside a Firestore transaction so that
 * another tap or device cannot overwrite an already-committed increment.
 * Historical counts are kept; only a mark belonging to this device can be undone.
 */
export function calculateMadeUpdate(recipe: MadeStatus, deviceId: string, made: boolean): Required<MadeStatus> | null {
  const markedBy = Array.isArray(recipe.madeByDeviceIds) ? recipe.madeByDeviceIds : [];
  const alreadyMade = markedBy.includes(deviceId);
  if (alreadyMade === made) return null;

  const count = typeof recipe.madeCount === 'number' && Number.isFinite(recipe.madeCount)
    ? Math.max(0, Math.floor(recipe.madeCount))
    : 0;
  return {
    madeCount: made ? count + 1 : Math.max(0, count - 1),
    madeByDeviceIds: made ? [...markedBy, deviceId] : markedBy.filter((id) => id !== deviceId),
  };
}
