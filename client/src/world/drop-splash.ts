/**
 * GFX-58 (ITEMS/GFX): the three-side of drop-splash-model.ts. Once a frame drops.ts hands over the drops; a pile that just
 * came to rest near the player throws a splash (in deep water: spray + ring on the surface) or the ground's own puff
 * (kickFx.kick 'step': dust, snow, leaves, mud), a floating pile sends out a slow ripple now and then, a sunk one a few
 * bubble rings. All through the shared particle pool (COMBAT kick-fx.ts, read-only): 0 new draws. Off with
 * ?dropsplash=0. QA readout: window.__tfDropSplash.
 */
import type { GameState, GroundDrop } from '@shared/types.ts';
import { kickFx } from '../combat/kick-fx';
import { BURSTS_PER_FRAME, SPLASH_NEAR, pileKg, puff, splashParts, splashStep, type SplashMemo } from './drop-splash-model.ts';

export function dropSplashOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('dropsplash') !== '0';
}
const ON = dropSplashOn();

type WetDrop = GroundDrop & { rest?: boolean; float?: boolean; sunk?: boolean; wy?: number };
const memo = new Map<string, SplashMemo>();
/** QA: what was thrown so far. */
export const splashStats = { water: 0, land: 0, ripples: 0, bubbles: 0, last: '' };

/** Once a frame from DropRender.update. */
export function stepDropSplash(list: readonly GroundDrop[], state: GameState, time: number): void {
  if (!ON) return;
  const me = state.player.position;
  let bursts = 0;
  const seen = new Set<string>();
  for (const raw of list) {
    const d = raw as WetDrop;
    seen.add(d.id);
    const { memo: m, plan } = splashStep(memo.get(d.id) ?? null, d, time);
    memo.set(d.id, m);
    if (!kickFx.on || Math.hypot(d.x - me.x, d.z - me.z) > SPLASH_NEAR) continue;
    const wy = d.wy ?? d.y;
    if (plan.burst === 'water' && bursts < BURSTS_PER_FRAME) {
      bursts++;
      for (const p of splashParts(pileKg(d.item, d.qty), !!d.sunk)) kickFx.emit(p.kind, d.x, wy + (p.kind === 'ring' ? 0.04 : 0.05), d.z, p.n, p.scale);
      splashStats.water++;
      splashStats.last = `water:${d.id}`;
    } else if (plan.burst === 'land' && bursts < BURSTS_PER_FRAME) {
      bursts++;
      const f = puff(pileKg(d.item, d.qty));
      kickFx.kick(state, 'step', d.x, d.z, f.n, f.scale);
      splashStats.land++;
      splashStats.last = `land:${d.id}`;
    }
    if (plan.ripple) {
      kickFx.emit('ring', d.x, wy + 0.04, d.z, 1, 0.45);
      splashStats.ripples++;
    }
    if (plan.bubble) {
      kickFx.emit('ring', d.x + Math.sin(time * 7) * 0.08, wy + 0.04, d.z + Math.cos(time * 5) * 0.08, 1, 0.2);
      splashStats.bubbles++;
    }
  }
  if (memo.size > seen.size) for (const id of [...memo.keys()]) if (!seen.has(id)) memo.delete(id);
}

if (ON && typeof window !== 'undefined') (window as unknown as { __tfDropSplash?: unknown }).__tfDropSplash = splashStats;
