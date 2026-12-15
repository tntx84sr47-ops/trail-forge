/**
 * SURFACE-KICK client side: reads the ground under a foot or a blow (water level, building floors, slope, weather,
 * the live snow cover) and feeds `kickPlan`'s bursts into the shared particle pool. Used by boss-render (footfalls,
 * ground blows, phase-shake rings) and mob-render (running mobs, budgeted, near the camera only).
 */
import type { GameState } from '@shared/types.ts';
import { kickGround, kickPlan, type KickAct, type KickGround, type KickKind } from '@shared/combat/surface-kick.ts';
import { clientSurface } from '../audio/env';
import { coverAt } from '../render/snowline-model.ts';
import { snowUniform } from '../render/snowline.ts';

export type KickEmit = (kind: KickKind, x: number, y: number, z: number, n: number, scale: number) => void;

export const kickStats = {
  kicks: 0,
  runs: 0,
  dropped: 0,
  grounds: {} as Record<string, number>,
  parts: {} as Record<string, number>,
  last: '' as string,
  /** QA (e2e): kick at x, z as a boss would (`act`), through the real ground read; returns the ground. */
  qa: null as null | ((x: number, z: number, act?: KickAct, n?: number) => KickGround | null),
};

export class KickFx {
  private heightAt: (x: number, z: number) => number = () => 0;
  private waterLevel: () => number = () => -1e9;
  private emitFn: KickEmit | null = null;

  /** boss-render's dust hook binds the shared particle pool, the terrain and the water level. */
  bind(emit: KickEmit, heightAt: (x: number, z: number) => number, waterLevel: () => number): void {
    this.emitFn = emit;
    this.heightAt = heightAt;
    this.waterLevel = waterLevel;
  }

  /** BEAST-BREATH: a plain burst through the same pool, and the water line. */
  emit(kind: KickKind, x: number, y: number, z: number, n: number, scale: number): void {
    this.emitFn?.(kind, x, y, z, n, scale);
  }
  water(): number {
    return this.waterLevel();
  }
  height(x: number, z: number): number {
    return this.heightAt(x, z);
  }

  get on(): boolean {
    return this.emitFn !== null;
  }

  /** The ground at x, z (gy = terrain height there). */
  ground(state: GameState, x: number, z: number, gy: number, who = ''): KickGround {
    const wl = this.waterLevel();
    const e = 0.6;
    const gx = (this.heightAt(x + e, z) - this.heightAt(x - e, z)) / (2 * e);
    const gz = (this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e);
    const slope = Math.max(Math.abs(gx), Math.abs(gz));
    const surf = clientSurface({ x, z, inWater: gy < wl, height: gy, waterLevel: wl, slope, weather: state.weather ?? 'clear', builds: state.builds ?? [] });
    const u = snowUniform.value;
    const snow = coverAt(x, gy, z, 1 / Math.sqrt(1 + gx * gx + gz * gz), u.x, u.y);
    return kickGround(surf, snow, state.weather, who);
  }

  /** One kick at x, z: the ground decides what flies. Returns the ground (null when no pool is bound). */
  kick(state: GameState, act: KickAct, x: number, z: number, n: number, scale: number, who = ''): KickGround | null {
    if (!this.emitFn) return null;
    const gy = this.heightAt(x, z);
    const g = this.ground(state, x, z, gy, who);
    const wl = this.waterLevel();
    for (const p of kickPlan(g, act, n, scale, state.weather)) {
      const y = p.atWater ? Math.max(gy, wl) + (p.kind === 'ring' ? 0.04 : 0.05) : gy + 0.08;
      this.emitFn(p.kind, x, y, z, p.n, p.scale);
      kickStats.parts[p.kind] = (kickStats.parts[p.kind] ?? 0) + p.n;
    }
    kickStats.kicks++;
    if (act === 'run') kickStats.runs++;
    kickStats.grounds[g] = (kickStats.grounds[g] ?? 0) + 1;
    kickStats.last = `${act}:${g}`;
    return g;
  }
}

/** One shared instance: bosses and mobs kick through the same pool. */
export const kickFx = new KickFx();
