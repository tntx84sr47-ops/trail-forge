import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  DEVIL,
  DEVIL_LANES,
  DEVIL_PARTS,
  DOWN_COUNT,
  devilChance,
  devilEnvelope,
  devilFoot,
  devilPlan,
  devilRadius,
  devilSpots,
  downK,
  dryAirOff,
} from '../client/src/render/dry-air-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-DRY-AIR', () => {
  it('dust devils: dry season, clear, the hot hours, not in strong wind', () => {
    expect(devilChance(0.55, 'dry', 'clear', 0.3)).toBeGreaterThan(0.4);
    expect(devilChance(0.55, 'wet', 'clear', 0.3)).toBe(0);
    for (const w of ['rain', 'storm', 'fog'] as const) expect(devilChance(0.55, 'dry', w, 0.3)).toBe(0);
    expect(devilChance(0.3, 'dry', 'clear', 0.3)).toBe(0); // morning: the ground is not hot yet
    expect(devilChance(0.7, 'dry', 'clear', 0.3)).toBe(0);
    expect(devilChance(0.55, 'dry', 'clear', 1.2)).toBe(0); // a gale tears them apart
    expect(devilChance(0.55, 'dry', 'clear', 0)).toBeGreaterThan(0.4); // calm days make them too
    expect(devilChance(0.55, 'dry', 'clear', Number.NaN)).toBeGreaterThan(0);
  });

  it('plans are deterministic, sometimes empty, bounded, and end inside their slot', () => {
    let n = 0;
    for (let s = 0; s < 300; s++) {
      const p = devilPlan(s, s % 2, 0.55, 'dry', 'clear', 0.3);
      expect(devilPlan(s, s % 2, 0.55, 'dry', 'clear', 0.3)).toEqual(p);
      if (!p) continue;
      n++;
      expect(p.life).toBeGreaterThanOrEqual(DEVIL.lifeMin);
      expect(p.life).toBeLessThanOrEqual(DEVIL.lifeMax);
      expect(p.dist).toBeGreaterThanOrEqual(DEVIL.distMin);
      expect(p.dist).toBeLessThanOrEqual(DEVIL.distMax);
      expect(p.h).toBeGreaterThanOrEqual(DEVIL.hMin);
      expect(p.h).toBeLessThanOrEqual(DEVIL.hMax);
      expect(p.delay + p.life).toBeLessThanOrEqual(DEVIL.slotS + 1e-6);
    }
    expect(n).toBeGreaterThan(100);
    expect(n).toBeLessThan(230);
    expect(devilPlan(1, 0, 0.55, 'wet', 'clear', 0.3)).toBeNull();
  });

  it('spots ring the camera at the planned distance, the first on the planned bearing', () => {
    let p = null as ReturnType<typeof devilPlan>;
    for (let k = 0; !p; k++) p = devilPlan(k, 0, 0.55, 'dry', 'clear', 0.2);
    const s = devilSpots(p, { x: 10, z: -5 });
    expect(s.length).toBe(DEVIL.tries);
    expect(Math.hypot(s[0]!.x - 10, s[0]!.z + 5)).toBeCloseTo(p.dist);
    expect(Math.atan2(s[0]!.z + 5, s[0]!.x - 10)).toBeCloseTo(Math.atan2(Math.sin(p.angle), Math.cos(p.angle)));
    for (const q of s) expect(Math.hypot(q.x - 10, q.z + 5)).toBeGreaterThan(DEVIL.distMin * 0.4);
  });

  it('a devil spins up, holds and collapses; drifts downwind; opens wider at the top', () => {
    expect(devilEnvelope(0, 30)).toBe(0);
    expect(devilEnvelope(15, 30)).toBe(1);
    expect(devilEnvelope(30, 30)).toBe(0);
    expect(devilEnvelope(2, 30)).toBeLessThan(devilEnvelope(5, 30));
    const a = devilFoot({ x: 0, z: 0 }, 0, { x: 1, y: 0 }, 2, 0.3),
      b = devilFoot({ x: 0, z: 0 }, 20, { x: 1, y: 0 }, 2, 0.3);
    expect(b.x - a.x).toBeCloseTo(40); // 2 m/s for 20 s along the wind
    expect(Math.abs(b.z)).toBeLessThan(9); // wander across it stays modest
    expect(devilRadius(0, 6)).toBeCloseTo(DEVIL.rBase);
    expect(devilRadius(1, 6)).toBeCloseTo(6);
    expect(devilRadius(0.5, 6)).toBeLessThan(devilRadius(0.8, 6));
  });

  it('thistledown: dry season by day, more in wind, none in the woods or in rain', () => {
    expect(downK(0.5, 'dry', 'clear', 0.6, 0)).toBeGreaterThan(downK(0.5, 'dry', 'clear', 0, 0));
    expect(downK(0.5, 'wet', 'clear', 0.6, 0)).toBe(0);
    expect(downK(0.5, 'dry', 'rain', 0.6, 0)).toBe(0);
    expect(downK(0.5, 'dry', 'storm', 0.6, 0)).toBe(0);
    expect(downK(0.1, 'dry', 'clear', 0.6, 0)).toBe(0);
    expect(downK(0.5, 'dry', 'clear', 0.6, 1)).toBe(0);
    expect(downK(0.5, 'dry', 'fog', 0.6, 0)).toBeGreaterThan(0);
  });

  it('budget, ?dryair=0 and wiring: 2 draws, 0 lights, steppe rules read-only, 3 marked hooks', () => {
    expect(DEVIL_LANES.low).toBe(0);
    expect(DEVIL_PARTS.low).toBe(0);
    expect(DOWN_COUNT.low).toBe(0);
    expect(DEVIL_LANES.ultra).toBeLessThanOrEqual(2);
    expect(dryAirOff('?dryair=0')).toBe(true);
    expect(dryAirOff('?a=1&dryair=0')).toBe(true);
    expect(dryAirOff('?dryair=1')).toBe(false);
    const src = read('render/dry-air.ts');
    expect(src).not.toMatch(/new THREE\.\w*Light\(/);
    expect((src.match(/new THREE\.(Mesh|Points|InstancedMesh)\(/g) ?? []).length).toBe(2);
    expect(src).toMatch(/castShadow = false/);
    expect(src).toMatch(/steppeGround/);
    const hooks = read('main.ts').split('\n').filter((l) => /GFX-DRY-AIR/.test(l));
    expect(hooks.length).toBe(3);
    for (const l of hooks) expect(l).toMatch(/\/\/ ==== LIVEOPS ==== GFX-DRY-AIR/);
  });
});
