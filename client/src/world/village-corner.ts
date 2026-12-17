/**
 * ITEMS/GFX: the corner a village decor layer stands off (GFX-26 table, GFX-32 freight row, GFX-33 notice board and
 * GFX-34 slate use the same rule): the flattest dry corner of the building, free of other buildings and of the angles
 * other layers already took. Pure (no three); callers cache the answer (the ground does not move).
 */
import type { GameState } from '@shared/types.ts';
import { CORNERS } from './hub-stall-model.ts';

export type CornerSite = { id: string; x: number; z: number; rot: number };

export function pickCorner(
  state: GameState,
  s: CornerSite,
  out: number,
  taken: readonly number[],
  heightAt: (x: number, z: number) => number,
  waterLevel = -Infinity,
  clear = 1.2,
): number {
  let best = Infinity;
  let t = CORNERS[0];
  for (const c of CORNERS) {
    const a = s.rot + c;
    if (taken.some((x) => Math.abs(Math.atan2(Math.sin(a - x), Math.cos(a - x))) < 0.3)) continue;
    const x = s.x + out * Math.cos(a);
    const z = s.z - out * Math.sin(a);
    const hs = [heightAt(x - clear, z), heightAt(x + clear, z), heightAt(x, z - clear), heightAt(x, z + clear), heightAt(x, z)];
    let cost = Math.max(...hs) - Math.min(...hs);
    if (state.builds.some((o) => o.uid !== s.id && Math.hypot(o.x - x, o.z - z) < (o.native ? 2.6 : 0.8) + clear)) cost += 1000;
    if (Math.min(...hs) < waterLevel + 0.35) cost += 2000; // never in the water: it is flat, so it would win
    if (cost < best - 0.02) {
      best = cost;
      t = c;
    }
  }
  return t;
}
