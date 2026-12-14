/* WORLD W87 SNOW-TRACKS: the pure print rules (client/src/render/world2/snow-tracks-model.ts imports no three). */
import { describe, it, expect } from 'vitest';
import { TRACKS, printGone, printShade, snowyAt, startWalker, stepWalker, tracksOn } from '../client/src/render/world2/snow-tracks-model.ts';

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
});
