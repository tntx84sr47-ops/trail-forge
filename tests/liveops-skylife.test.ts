import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  MURM,
  MURM_COUNT,
  SKEIN,
  SKEIN_MAX,
  dayK,
  formationSlot,
  murmK,
  murmPlace,
  skeinChance,
  skeinFade,
  skeinLeader,
  skeinPlan,
  skylifeOff,
  sunAzimuth,
} from '../client/src/render/skylife-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-SKYLIFE', () => {
  it('skeins fly by day in clear air, more at the day edges and in the wet season', () => {
    expect(dayK(0.5)).toBeCloseTo(1);
    expect(dayK(0.1)).toBe(0);
    expect(skeinChance(0.1, 'wet', 'clear')).toBe(0); // night
    for (const w of ['rain', 'storm', 'fog'] as const) expect(skeinChance(0.3, 'wet', w)).toBe(0);
    expect(skeinChance(0.3, 'dry', 'clear')).toBeGreaterThan(skeinChance(0.5, 'dry', 'clear'));
    expect(skeinChance(0.3, 'wet', 'clear')).toBeGreaterThan(skeinChance(0.3, 'dry', 'clear'));
    expect(skeinChance(0.3, 'wet', 'clear')).toBeLessThanOrEqual(0.8);
  });

  it('plans are deterministic, sometimes empty, and within bounds', () => {
    let some = 0;
    for (let slot = 0; slot < 400; slot++) {
      const p = skeinPlan(slot, 0.3, 'wet', 'clear', SKEIN_MAX.high);
      expect(skeinPlan(slot, 0.3, 'wet', 'clear', SKEIN_MAX.high)).toEqual(p);
      if (!p) continue;
      some++;
      expect(p.count).toBeGreaterThanOrEqual(SKEIN.minBirds);
      expect(p.count).toBeLessThanOrEqual(SKEIN.maxBirds);
      expect(Math.abs(p.offset)).toBeGreaterThanOrEqual(SKEIN.offMin);
      expect(Math.abs(p.offset)).toBeLessThanOrEqual(SKEIN.offMax);
      expect(p.alt).toBeGreaterThanOrEqual(SKEIN.altMin);
      expect(p.alt).toBeLessThanOrEqual(SKEIN.altMax);
      expect(p.delay + (2 * SKEIN.halfPath) / SKEIN.speed).toBeLessThanOrEqual(SKEIN.slotS + 1e-6); // done inside its slot
    }
    expect(some).toBeGreaterThan(80); // ~0.48 of 400
    expect(some).toBeLessThan(280);
    expect(skeinPlan(3, 0.3, 'wet', 'clear', SKEIN_MAX.low)?.count ?? 0).toBeLessThanOrEqual(SKEIN_MAX.low);
  });

  it('a V alternates its arms behind the leader; a line is an echelon', () => {
    expect(formationSlot('v', 0, 0.5)).toEqual([0, 0]);
    const a = formationSlot('v', 1, 0.5),
      b = formationSlot('v', 2, 0.5);
    expect(a[0]).toBeCloseTo(b[0]);
    expect(a[1]).toBeCloseTo(-b[1]);
    expect(formationSlot('v', 4, 0.5)[0]).toBeGreaterThan(a[0]);
    const l3 = formationSlot('line', 3, 0.5);
    expect(l3[0]).toBeGreaterThan(formationSlot('line', 2, 0.5)[0]);
    expect(l3[1]).toBeGreaterThan(0);
  });

  it('the leader crosses past the anchor at its offset, fading in and out at the path ends', () => {
    const p = { heading: 0, offset: 100, alt: 50, count: 9, kind: 'v' as const, half: 0.5, delay: 2 };
    const mid = skeinLeader(p, 2 + SKEIN.halfPath / SKEIN.speed, { x: 10, z: 20 });
    expect(mid.s).toBeCloseTo(0);
    expect(mid.x).toBeCloseTo(10);
    expect(mid.z).toBeCloseTo(120); // heading +x, right of it = +z
    expect(mid.on).toBe(true);
    expect(skeinLeader(p, 0, { x: 0, z: 0 }).on).toBe(false); // before its delay
    expect(skeinFade(0)).toBe(1);
    expect(skeinFade(-SKEIN.halfPath)).toBe(0);
    expect(skeinFade(SKEIN.halfPath)).toBe(0);
  });

  it('murmuration: the last sunset light only, settling into the wood before night; clear air', () => {
    expect(murmK(0.5, 'clear').k).toBe(0);
    expect(murmK(0.3, 'clear').k).toBe(0); // starlings gather in the evening, not at dawn
    expect(murmK(0.7, 'clear').k).toBeCloseTo(1);
    expect(murmK(0.75, 'clear').k).toBe(0); // gone by sunset (0.75): the sky turns to night
    expect(murmK(0.7, 'clear').settle).toBe(0);
    expect(murmK(0.745, 'clear').settle).toBeGreaterThan(0.9);
    expect(murmK(0.7, 'fog').k).toBeCloseTo(0.5);
    expect(murmK(0.7, 'rain').k).toBe(0);
    expect(murmK(0.7, 'storm').k).toBe(0);
  });

  it('murmuration swirls toward the sunset, 150–230 m out', () => {
    const az = sunAzimuth(0.7);
    expect(Math.abs(Math.abs(az) - Math.PI)).toBeLessThan(0.5); // evening sun is in the -x half
    for (let s = 0; s < 50; s++) {
      const p = murmPlace(s, { x: 5, z: 5 }, az);
      const d = Math.hypot(p.x - 5, p.z - 5);
      expect(d).toBeGreaterThanOrEqual(MURM.distMin - 1e-6);
      expect(d).toBeLessThanOrEqual(MURM.distMax + 1e-6);
      const da = Math.atan2(p.z - 5, p.x - 5) - az;
      expect(Math.abs(Math.atan2(Math.sin(da), Math.cos(da)))).toBeLessThanOrEqual((50 * Math.PI) / 180 + 1e-6);
    }
  });

  it('budget, ?skylife=0 and wiring: 2 draws, 0 lights, 3 marked hooks', () => {
    expect(MURM_COUNT.low).toBe(0);
    expect(MURM_COUNT.ultra).toBeLessThanOrEqual(500);
    expect(SKEIN_MAX.ultra).toBeLessThanOrEqual(SKEIN.maxBirds);
    expect(skylifeOff('?skylife=0')).toBe(true);
    expect(skylifeOff('?x=1&skylife=0')).toBe(true);
    expect(skylifeOff('?skylife=1')).toBe(false);
    const src = read('render/skylife.ts');
    expect(src).not.toMatch(/new THREE\.\w*Light\(/);
    expect((src.match(/new THREE\.(Mesh|Points|InstancedMesh)\(/g) ?? []).length).toBe(2);
    expect(src).toMatch(/castShadow = false/);
    const hooks = read('main.ts').split('\n').filter((l) => /GFX-SKYLIFE/.test(l));
    expect(hooks.length).toBe(3);
    for (const l of hooks) expect(l).toMatch(/\/\/ ==== LIVEOPS ==== GFX-SKYLIFE/);
  });
});
