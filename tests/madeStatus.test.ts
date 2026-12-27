import { describe, expect, it } from 'vitest';
import { calculateMadeUpdate, recipeWasMadeBy } from '../src/services/madeStatus';

describe('Made this', () => {
  it('retains a historical count and marks one browser only once', () => {
    const existing = { madeCount: 23 };
    const marked = calculateMadeUpdate(existing, 'a', true)!;
    expect(marked).toEqual({ madeCount: 24, madeByDeviceIds: ['a'] });
    expect(calculateMadeUpdate(marked, 'a', true)).toBeNull();
    expect(recipeWasMadeBy(marked, 'a')).toBe(true);
  });

  it('allows another browser to mark and only undoes that browser’s own mark', () => {
    const a = calculateMadeUpdate({ madeCount: 23 }, 'a', true)!;
    const b = calculateMadeUpdate(a, 'b', true)!;
    expect(b.madeCount).toBe(25);
    expect(calculateMadeUpdate(b, 'c', false)).toBeNull();
    const undo = calculateMadeUpdate(b, 'a', false)!;
    expect(undo).toEqual({ madeCount: 24, madeByDeviceIds: ['b'] });
    expect(calculateMadeUpdate(undo, 'a', false)).toBeNull();
  });

  it('handles recipes without a previous count and never goes below zero', () => {
    expect(calculateMadeUpdate({}, 'a', true)?.madeCount).toBe(1);
    expect(calculateMadeUpdate({ madeCount: 0, madeByDeviceIds: ['a'] }, 'a', false)?.madeCount).toBe(0);
  });
});
