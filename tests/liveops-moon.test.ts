import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CRATERS, MARIA, MOON, type V3, illum, lightDir, litAt, mariaAt, moonAge, moonOff, phaseName } from '../client/src/render/moon-model';
import { limitMag, milkyK } from '../client/src/render/nightsky-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
const DAY = MOON.daySec;
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

describe('LIVEOPS GFX-MOON', () => {
  it('M1 a 29.5-game-day month: new → first quarter → full → last quarter, the same again a month later', () => {
    expect(moonAge(0)).toBeCloseTo(MOON.startAge);
    const t = (age: number) => (age - MOON.startAge) * MOON.synodic * DAY;
    expect(moonAge(t(0.5))).toBeCloseTo(0.5, 6);
    expect(moonAge(t(0.5) + MOON.synodic * DAY)).toBeCloseTo(0.5, 6);
    expect(illum(0)).toBeCloseTo(0);
    expect(illum(0.25)).toBeCloseTo(0.5);
    expect(illum(0.5)).toBeCloseTo(1);
    expect(phaseName(0).en).toBe('New moon');
    expect(phaseName(0.25).en).toBe('First quarter');
    expect(phaseName(0.5).ru).toBe('Полнолуние');
    expect(phaseName(0.75).en).toBe('Last quarter');
    expect(phaseName(0.12).en).toBe('Waxing crescent');
    // a new save opens on a waxing crescent
    expect(illum(moonAge(0))).toBeLessThan(0.25);
  });

  it('the sunlight: from behind the viewer at full, from behind the moon at new, from the west while waxing', () => {
    const m: V3 = [0.3, 0.8, 0.52];
    const n = Math.hypot(...m);
    const mm = m.map((v) => v / n) as V3;
    expect(dot(lightDir(mm, 0.5), mm)).toBeCloseTo(-1, 5);
    expect(dot(lightDir(mm, 0.001), mm)).toBeGreaterThan(0.99);
    expect(lightDir(mm, 0.25)[0]).toBeLessThan(0); // waxing: west (−x)
    expect(lightDir(mm, 0.75)[0]).toBeGreaterThan(0); // waning: east
    expect(Math.abs(dot(lightDir(mm, 0.25), mm))).toBeLessThan(1e-6); // quarter: from the side
    // the disc centre (normal toward the viewer = −m) is lit at full, dark at new
    const face: V3 = [-mm[0], -mm[1], -mm[2]];
    expect(litAt(face, lightDir(mm, 0.5))).toBe(1);
    expect(litAt(face, lightDir(mm, 0.01))).toBe(0);
  });

  it('M2 the face: the real maria are dark, the highlands (south) bright; Tycho sits in the southern highlands', () => {
    expect(MARIA.length).toBeGreaterThanOrEqual(10);
    expect(mariaAt(-0.28, 0.45)).toBe(1); // Mare Imbrium
    expect(mariaAt(0.35, 0.14)).toBe(1); // Mare Tranquillitatis
    expect(mariaAt(0.1, -0.6)).toBe(0); // southern highlands
    const tycho = CRATERS.find((c) => c.name === 'Tycho')!;
    expect(mariaAt(tycho.x, tycho.y)).toBe(0);
    for (const c of CRATERS) expect(Math.hypot(c.x, c.y)).toBeLessThan(1);
  });

  it('M3 new-moon nights are darker: more stars and a brighter Milky Way than at full moon', () => {
    expect(limitMag(0, 'clear', true, illum(0))).toBeGreaterThan(limitMag(0, 'clear', true, illum(0.5)));
    expect(milkyK(0, 'clear', true, illum(0))).toBeGreaterThan(milkyK(0, 'clear', true, illum(0.5)));
    expect(milkyK(0, 'clear', true, 0)).toBe(1);
  });

  it('?moon=0, budget and wiring: 1 draw, 0 lights, 3 marked hooks in main.ts, 1 in sky.ts', () => {
    expect(moonOff('?moon=0')).toBe(true);
    expect(moonOff('?a=1&moon=0')).toBe(true);
    expect(moonOff('?moon=1')).toBe(false);
    const src = read('render/moon.ts');
    expect(src).not.toMatch(/new THREE\.\w*Light\(/);
    expect((src.match(/new THREE\.(Mesh|Points|InstancedMesh)\(/g) ?? []).length).toBe(1);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/);
    expect(src).toContain("getObjectByName('sky-disc')");
    const hooks = read('main.ts').split('\n').filter((l) => /GFX-MOON/.test(l));
    expect(hooks.length).toBe(3);
    for (const l of hooks) expect(l).toMatch(/\/\/ ==== LIVEOPS ==== GFX-MOON/);
    const sky = read('render/sky.ts').split('\n').filter((l) => /GFX-MOON/.test(l));
    expect(sky).toEqual([expect.stringContaining("sunMesh.name = 'sky-disc'; // ==== LIVEOPS ==== GFX-MOON")]);
    expect(read('render/nightsky.ts')).toContain("from './moon-model'");
  });
});
