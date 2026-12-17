import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { FIGURES, NAMED_STARS, POINTER } from '../client/src/render/data/constellations';
import { REAL_STARS } from '../client/src/render/data/real-stars';
import { PLANETS, celestial, skyMatrix, venusDir, venusElong } from '../client/src/render/nightsky-model';
import { SF, allLabels, angDeg, atlasK, hiddenByTerrain, planetLabels, worldOf, figureSegments, labels, pickLabels, pointerRatio, pointerSegments, shorten, starfinderOff } from '../client/src/render/starfinder-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
type V3 = [number, number, number];

describe('LIVEOPS GFX-STARFINDER', () => {
  it('data: the major constellations with RU/EN names, the brightest named stars, the BSD-3 notice', () => {
    const ids = FIGURES.map((f) => f.id);
    for (const id of ['Ori', 'UMa', 'UMi', 'Cas', 'Cyg', 'Lyr', 'Sco', 'Leo', 'Gem', 'Tau', 'Cru']) expect(ids).toContain(id);
    expect(FIGURES.length).toBeGreaterThanOrEqual(40);
    for (const f of FIGURES) {
      expect(f.en.length).toBeGreaterThan(2);
      expect(f.ru).toMatch(/[А-Яа-яЁё]/);
      expect(f.seg.length % 4).toBe(0);
    }
    expect(FIGURES.find((f) => f.id === 'UMa')!.ru).toBe('Большая Медведица');
    const names = NAMED_STARS.map((s) => s.en);
    for (const n of ['Sirius', 'Vega', 'Betelgeuse', 'Rigel', 'Arcturus', 'Polaris']) expect(names).toContain(n);
    expect(NAMED_STARS.find((s) => s.en === 'Sirius')!.ru).toBe('Сириус');
    const src = read('render/data/constellations.ts');
    expect(src).toContain('Olaf Frohn, BSD-3-Clause');
    expect(src).toContain('Redistribution and use in source and binary forms');
  });

  it('S1 the figures join the real GFX-REALSKY stars (every line end sits on a catalogue star)', () => {
    const stars: V3[] = [];
    for (let i = 0; i < REAL_STARS.length; i += 4) stars.push(celestial(REAL_STARS[i]! / 100, REAL_STARS[i + 1]! / 100));
    let ends = 0, near = 0;
    for (const f of FIGURES.filter((q) => q.rank === 1)) {
      for (let i = 0; i < f.seg.length; i += 2) {
        const d = celestial(f.seg[i]! / 10, f.seg[i + 1]! / 10);
        ends++;
        if (stars.some((s) => angDeg(s, d) < 0.15)) near++;
      }
    }
    expect(near / ends).toBeGreaterThan(0.95);
  });

  it('lines stop short of their stars; too-short ones are dropped', () => {
    const a = celestial(10, 10), b = celestial(20, 10);
    const s = shorten(a, b)!;
    expect(angDeg(a, s[0])).toBeCloseTo(SF.gapDeg, 3);
    expect(angDeg(b, s[1])).toBeCloseTo(SF.gapDeg, 3);
    expect(shorten(a, celestial(11, 10))).toBeNull();
    const seg = figureSegments();
    expect(seg.length % 6).toBe(0);
    expect(seg.length / 6).toBeGreaterThan(400);
    for (let i = 0; i < seg.length; i += 3) expect(Math.hypot(seg[i]!, seg[i + 1]!, seg[i + 2]!)).toBeCloseTo(1, 4);
  });

  it('S3 the pointer: Dubhe → Polaris is about five Merak–Dubhe gaps, dashed', () => {
    const r = pointerRatio();
    expect(r).toBeGreaterThan(4.5);
    expect(r).toBeLessThan(6.5);
    const p = pointerSegments();
    expect(p.length / 6).toBeGreaterThanOrEqual(6);
    // the last dash ends near Polaris, the first starts near Dubhe
    const pol = celestial(POINTER.polaris[0] / 10, POINTER.polaris[1] / 10), dub = celestial(POINTER.dubhe[0] / 10, POINTER.dubhe[1] / 10);
    const first: V3 = [p[0]!, p[1]!, p[2]!], last: V3 = [p[p.length - 3]!, p[p.length - 2]!, p[p.length - 1]!];
    expect(angDeg(first, dub)).toBeLessThan(3);
    expect(angDeg(last, pol)).toBeLessThan(2 * SF.dashDeg + 2.5);
  });

  it('the gate: only at a dark clear night and only when the camera looks up', () => {
    expect(atlasK(0, 'clear', 0.5)).toBeCloseTo(1, 5);
    expect(atlasK(0, 'clear', 0.0)).toBe(0); // the normal play view (looking at the ground ahead)
    expect(atlasK(0.5, 'clear', 0.5)).toBe(0); // noon
    expect(atlasK(0, 'rain', 0.5)).toBe(0);
    expect(atlasK(0, 'storm', 0.5)).toBe(0);
    expect(atlasK(0, 'fog', 0.5)).toBeLessThan(0.5);
    expect(starfinderOff('?starfinder=0')).toBe(true);
    expect(starfinderOff('?x=1')).toBe(false);
  });

  it('S2 labels: Polaris/North first, famous before faint, no overlaps, at most maxLabels, none at the horizon', () => {
    const all = labels();
    expect(all[0]!.key).toBe('north');
    expect(all.findIndex((l) => l.key === 'Ori')).toBeLessThan(all.findIndex((l) => l.key === 'Cam'));
    // a fake projection: spread them over a 956×440 screen by direction, height from z
    const shown = pickLabels(all, (d) => ({ x: (d[0] + 1) * 478, y: (1 - d[1]) * 220, wy: 0.3 + d[2] * 0.0 }));
    expect(shown.length).toBeLessThanOrEqual(SF.maxLabels);
    for (let i = 0; i < shown.length; i++)
      for (let j = i + 1; j < shown.length; j++) expect(Math.hypot(shown[i]!.x - shown[j]!.x, shown[i]!.y - shown[j]!.y)).toBeGreaterThanOrEqual(54);
    expect(pickLabels(all, () => ({ x: 100, y: 100, wy: 0.0 }))).toEqual([]);
    expect(pickLabels(all, () => null)).toEqual([]);
  });

  it('hooks: ≤3 marked lines in main.ts, 1 draw, labels pointer-events none, no layout reads per frame', () => {
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => l.includes('GFX-STARFINDER'));
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.every((l) => l.includes('==== LIVEOPS ===='))).toBe(true);
    const src = read('render/starfinder.ts');
    expect(src.match(/new THREE\.(LineSegments|Mesh|Points)\(/g)).toHaveLength(1);
    expect(src).toContain('pointer-events:none');
    expect(src.match(/offsetWidth/g)).toHaveLength(1);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/);
  });

  it('S4 (STARFINDER-2) the planets: labels at the REALSKY positions, Venus evening / morning star, none in the glare', () => {
    const day = PLANETS.daySec;
    let evening = -1, morning = -1, glare = -1;
    for (let t = 0; t < PLANETS.venus.period * day; t += day / 4) {
      const el = venusElong(t);
      if (evening < 0 && el > 30) evening = t;
      if (morning < 0 && el < -30) morning = t;
      if (glare < 0 && Math.abs(el) < 5) glare = t;
    }
    const tod = 0.9, m = (t: number) => skyMatrix(tod, undefined, t / day);
    const ev = planetLabels(tod, evening, m(evening));
    expect(ev.find((l) => l.key === 'venus-e')!.ru).toBe('Венера · вечерняя звезда');
    const mo = planetLabels(tod, morning, m(morning));
    expect(mo.find((l) => l.key === 'venus-m')!.en).toBe('Venus · morning star');
    expect(planetLabels(tod, glare, m(glare)).some((l) => l.key.startsWith('venus'))).toBe(false);
    // the label sits exactly where nightsky.ts draws Venus (world frame)
    const w = worldOf(m(evening), ev.find((l) => l.key === 'venus-e')!.d), v = venusDir(tod, evening);
    expect(angDeg(w as [number, number, number], v as [number, number, number])).toBeLessThan(1e-6);
    expect(ev.map((l) => l.ru)).toEqual(expect.arrayContaining(['Юпитер', 'Сатурн', 'Марс']));
    // Venus and Jupiter rank with the famous names
    const all = allLabels(labels(), tod, evening, m(evening));
    expect(all.findIndex((l) => l.key === 'venus-e')).toBeLessThan(all.findIndex((l) => l.key === 'Ori'));
    expect(all.findIndex((l) => l.key === 'Jupiter')).toBeLessThan(all.findIndex((l) => l.key === 'Cam'));
  });

  it('S5 (STARFINDER-3) names hide behind hills: a ridge ahead hides low sky, not the sky above it', () => {
    const ridge = (x: number, z: number) => (z > 100 && z < 160 ? 40 : 0) + x * 0; // a 40 m ridge 100–160 m north
    const eye: [number, number, number] = [0, 2, 0];
    const dir = (el: number): [number, number, number] => [0, Math.sin(el), Math.cos(el)];
    expect(hiddenByTerrain(eye, dir(0.1), ridge)).toBe(true); // 6° up: behind the ridge
    expect(hiddenByTerrain(eye, dir(0.45), ridge)).toBe(false); // 26° up: above it
    expect(hiddenByTerrain(eye, dir(0.1), () => 0)).toBe(false); // flat land
    expect(hiddenByTerrain(eye, [0, 0.9, 0.436], () => 1e6)).toBe(false); // steep up: never tested
    const src = read('render/starfinder.ts');
    expect(src).toMatch(/now - c\.t > 400/); // cached, not every frame
  });
});
