/**
 * WORLD M1c: the web Golden capture mode loads Lakeside and its stable from the export (no regrow), and reads its URL.
 * golden-mode.ts imports no three, so the root suite may test it.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { stables } from '../shared/world/stables.ts';
import { goldenParams, goldenRequested, loadGoldenVillage } from '../client/src/render/world2/golden-mode.ts';

const G = JSON.parse(readFileSync('godot/data/golden-v2-s42.json', 'utf8'));

describe('M1c golden capture mode', () => {
  it('reads cp / preset / back from the URL with safe fallbacks', () => {
    expect(goldenRequested('?golden=1')).toBe(true);
    expect(goldenRequested('?bench=1')).toBe(false);
    expect(goldenParams('?golden=1')).toEqual({ cp: 'market', preset: 'day', back: 6, turn: false });
    expect(goldenParams('?golden=1&cp=river&preset=rain&back=-10&turn=1')).toEqual({ cp: 'river', preset: 'rain', back: -10, turn: true });
    expect(goldenParams('?golden=1&cp=moon&preset=storm&back=999')).toEqual({ cp: 'market', preset: 'day', back: 40, turn: false });
  });

  it('a fresh v2 seed-42 world gets exactly the exported Lakeside and its stable', () => {
    const g = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' });
    const n = loadGoldenVillage(g.state, G);
    const v = g.state.villages.find((q) => q.id === 'lakeside')!;
    expect(n).toBe(G.village.buildings.length);
    expect(v.buildings.map((b) => [b.type, b.x, b.z, b.stage])).toEqual(G.village.buildings.map((b: { type: string; x: number; z: number }) => [b.type, b.x, b.z, 'done']));
    expect(v.buildings.every((b) => b.hp > 0 && b.hp === b.maxHp)).toBe(true);
    const st = stables(g.state).filter((s) => s.villageId === 'lakeside');
    expect(st).toHaveLength(1);
    expect([st[0]!.x, st[0]!.z]).toEqual([G.stable.x, G.stable.z]);
    // loading twice adds no second stable
    loadGoldenVillage(g.state, G);
    expect(stables(g.state).filter((s) => s.villageId === 'lakeside')).toHaveLength(1);
  });

  it('the village keeps working after the load (ticks without errors)', () => {
    const g = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' });
    loadGoldenVillage(g.state, G);
    for (let i = 0; i < 300; i++) g.tick(0.1);
    expect(g.state.villages.find((q) => q.id === 'lakeside')!.buildings.length).toBeGreaterThanOrEqual(G.village.buildings.length);
  });
});
