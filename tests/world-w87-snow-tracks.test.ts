/* WORLD W87 SNOW-TRACKS: the pure print rules (client/src/render/world2/snow-tracks-model.ts imports no three). */
import { describe, it, expect } from 'vitest';
import { SHORE, TRACKS, printGone, printShade, shoreAt, snowyAt, startWalker, stepWalker, tracksOn } from '../client/src/render/world2/snow-tracks-model.ts';

describe('W87 snow tracks', () => {
  it('a walker lays one print per stride, alternating sides of the path', () => {
    const w = startWalker(0, 0);
    const prints = [];
    for (let z = 0.05; z <= 10; z += 0.05) {
      const p = stepWalker(w, 0, z, 'foot');
      if (p) prints.push(p);
    }
    expect(prints.length).toBeGreaterThanOrEqual(Math.floor(10 / TRACKS.strideFoot) - 1);
    expect(prints.length).toBeLessThanOrEqual(Math.ceil(10 / TRACKS.strideFoot));
    // walking +z: the side offset is on x and flips each print; yaw points along +z
    for (let i = 1; i < prints.length; i++) expect(Math.sign(prints[i].x)).toBe(-Math.sign(prints[i - 1].x));
    for (const p of prints) {
      expect(Math.abs(Math.abs(p.x) - TRACKS.sideFoot)).toBeLessThan(1e-9);
      expect(Math.abs(p.yaw)).toBeLessThan(1e-9);
    }
  });

  it('horses step longer, wider apart', () => {
    const w = startWalker(0, 0);
    let n = 0;
    for (let x = 0.05; x <= 10; x += 0.05) if (stepWalker(w, x, 0, 'hoof')) n++;
    expect(n).toBeLessThanOrEqual(Math.ceil(10 / TRACKS.strideHoof));
    expect(TRACKS.sideHoof).toBeGreaterThan(TRACKS.sideFoot);
  });

  it('a teleport starts a new track instead of a strip of prints', () => {
    const w = startWalker(0, 0);
    expect(stepWalker(w, 50, 50, 'foot')).toBeNull();
    expect(w.lx).toBe(50);
    expect(stepWalker(w, 50, 50.3, 'foot')).toBeNull();
  });

  it('prints stay dark, then fade to nothing', () => {
    expect(printShade(0)).toBe(TRACKS.depth);
    expect(printShade(TRACKS.holdS)).toBe(TRACKS.depth);
    const mid = printShade(TRACKS.holdS + TRACKS.fadeS / 2);
    expect(mid).toBeGreaterThan(TRACKS.depth);
    expect(mid).toBeLessThan(1);
    expect(printShade(TRACKS.holdS + TRACKS.fadeS)).toBe(1);
    expect(printGone(TRACKS.holdS + TRACKS.fadeS)).toBe(true);
    expect(printGone(TRACKS.holdS)).toBe(false);
  });

  it('prints only where the shader shows snow: high flat ground yes, valley or cliff no', () => {
    const line = 150;
    expect(snowyAt(10, line + 30, 10, 1, line, 0)).toBe(true);
    expect(snowyAt(10, 20, 10, 1, line, 0)).toBe(false);
    expect(snowyAt(10, line + 30, 10, 0.3, line, 0)).toBe(false); // a steep face sheds the snow
  });

  it('on at every tier; off with battery saver and ?tracks=0', () => {
    expect(tracksOn('', 'high', false)).toBe(true);
    expect(tracksOn('', 'low', false)).toBe(true);
    expect(tracksOn('', 'medium', true)).toBe(false);
    expect(tracksOn('?tracks=0', 'high', false)).toBe(false);
  });

  // W88 SHORE-TRACKS: water for x < 0 (surface 0 m), dry land for x >= 0
  const water = (x: number): number | null => (x < 0 ? 0 : null);
  const probe = (x: number, _z: number) => water(x);

  it('W88: a low dry strip next to the water takes prints (beach / bank)', () => {
    expect(shoreAt(1, 0, 0.4, probe)).toBe(true);
    expect(shoreAt(SHORE.reachM - 0.2, 0, 0.6, probe)).toBe(true);
  });

  it('W88: not in the water, not far from it, not high above it', () => {
    expect(shoreAt(-1, 0, -0.5, probe)).toBe(false); // in the water
    expect(shoreAt(SHORE.reachM + 1, 0, 0.2, probe)).toBe(false); // too far inland
    expect(shoreAt(1, 0, SHORE.aboveM + 0.5, probe)).toBe(false); // a bank top / cliff above the water
  });

  it('W88: no water anywhere = no shore', () => {
    expect(shoreAt(0, 0, 0, () => null)).toBe(false);
  });
});
