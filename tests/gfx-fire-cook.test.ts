import { describe, expect, it } from 'vitest';
import type { GameState } from '../shared/types.ts';
import { cookingNow, doneColor, unitDone, FIRE_NEAR } from '../client/src/fx/fire-cook-model.ts';

const st = (job: unknown, builds: unknown[], at = { x: 0, z: 0 }) =>
  ({ craftQueue: job ? [job] : [], builds, player: { position: { x: at.x, y: 0, z: at.z } } }) as unknown as GameState;
const fire = (uid: string, x: number, stage?: string) => ({ uid, id: 'campfire', x, y: 1, z: 0, rot: 0, ...(stage ? { stage } : {}) });

describe('GFX-29 what cooks on the fire', () => {
  it('a campfire recipe at a built fire near the hero shows its look; anything else shows nothing', () => {
    const jerky = { recipeId: 'craft_jerky', qty: 1, progress: 1, duration: 3 };
    expect(cookingNow(st(jerky, [fire('f1', 2)]))).toMatchObject({ look: 'spit', fire: { uid: 'f1', x: 2 } });
    expect(cookingNow(st({ ...jerky, recipeId: 'craft_bread' }, [fire('f1', 2)]))?.look).toBe('loaf');
    expect(cookingNow(st({ ...jerky, recipeId: 'craft_resin' }, [fire('f1', 2)]))?.look).toBe('pot');
    expect(cookingNow(st(jerky, [fire('far', FIRE_NEAR + 1)]))).toBeNull(); // too far
    expect(cookingNow(st(jerky, [fire('f1', 2, 'frame')]))).toBeNull(); // not built yet
    expect(cookingNow(st(null, [fire('f1', 2)]))).toBeNull(); // nothing queued
    expect(cookingNow(st({ ...jerky, recipeId: 'craft_axe' }, [fire('f1', 2)]))).toBeNull(); // a bench recipe
    // The nearest fire wins.
    expect(cookingNow(st(jerky, [fire('a', 3), fire('b', -1)]))?.fire.uid).toBe('b');
  });

  it('doneness is per unit of a batch: raw at each unit start, done at the end', () => {
    expect(unitDone({ qty: 1, progress: 0, duration: 4 })).toBe(0);
    expect(unitDone({ qty: 1, progress: 2, duration: 4 })).toBeCloseTo(0.5);
    expect(unitDone({ qty: 3, progress: 4.5, duration: 9 })).toBeCloseTo(0.5); // second unit half way
    expect(unitDone({ qty: 3, progress: 9, duration: 9 })).toBe(1);
    expect(unitDone({ qty: 2, progress: 1, duration: 0 })).toBe(0);
  });

  it('food browns: darker when done, smoothly in between', () => {
    const lum = (c: number) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;
    for (const look of ['spit', 'loaf', 'pot'] as const) {
      expect(lum(doneColor(look, 1))).toBeLessThan(lum(doneColor(look, 0)));
      expect(lum(doneColor(look, 0.5))).toBeLessThan(lum(doneColor(look, 0)));
      expect(lum(doneColor(look, 0.5))).toBeGreaterThan(lum(doneColor(look, 1)));
      expect(doneColor(look, 2)).toBe(doneColor(look, 1));
    }
  });
});
