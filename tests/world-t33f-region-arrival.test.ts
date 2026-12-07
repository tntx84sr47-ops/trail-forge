/**
 * WORLD T-33 T33f — arriving in a region (shared/world/region-arrival.ts): inside a pack region's polygon the
 * `regionFind` command (no find at hand) marks `region:<id>` once per world with a little XP; the buffer between
 * polygons (wild land), v1 and Florida worlds mark nothing; a find at hand is still claimed first; cards carry the map
 * name and the pack's own identity line in RU and EN; the mark survives a save round trip.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { regionAt, regionList } from '../shared/world/regions.ts';
import { findAt, findKey, regionFinds } from '../shared/world/region-packs.ts';
import { regionCard, regionHere, regionKey } from '../shared/world/region-arrival.ts';

const inside = (id: string) => {
  const r = regionList().find((q) => q.id === id)!;
  return { x: r.centre[0], z: r.centre[1] };
};

describe('T-33 T33f region arrival', () => {
  it('every pack region has a RU/EN card with the map name and the identity line', () => {
    for (const id of ['lake', 'forest', 'meadow', 'ridge', 'lighthouse']) {
      const c = regionCard(id)!;
      expect(c.name.ru.length).toBeGreaterThan(2);
      expect(c.name.en.length).toBeGreaterThan(2);
      expect(c.name.ru).not.toBe(c.name.en);
      expect(c.ru).toMatch(/[а-яё]/i);
      expect(c.en).toMatch(/^[A-Z]/);
    }
    expect(regionCard('forest')!.en).toMatch(/Ancient timber/);
    expect(regionCard('wild')).toBeNull();
  });

  it('arriving marks the region once per world, with XP; wild land marks nothing; survives a reload', () => {
    const g = createGame({ seed: 7, worldV: 2, mapId: 'moontrail' } as never);
    g.tick(0.2);
    g.drainEvents();
    const c = createHeightContext(7, 'moontrail', 2);
    const p = g.state.player.position;
    const m = inside('meadow');
    expect(regionAt(m.x, m.z).inside).toBe(true);
    p.x = m.x;
    p.z = m.z;
    expect(findAt(g.state, c, p.x, p.z)).toBeNull();
    expect(regionHere(g.state, p.x, p.z)).toBe('meadow');
    const xp0 = g.state.vitals.xp + g.state.vitals.level * 1e6;
    expect(g.command({ type: 'regionFind' })).toBe(true);
    expect(g.state.discovered).toContain(regionKey('meadow'));
    expect(g.state.vitals.xp + g.state.vitals.level * 1e6).toBeGreaterThan(xp0);
    expect(g.command({ type: 'regionFind' })).toBe(false);
    expect(g.state.discovered.filter((d) => d === regionKey('meadow')).length).toBe(1);
    // on horseback too (arriving is not a find)
    const f = inside('forest');
    p.x = f.x;
    p.z = f.z;
    g.state.player.mounted = true;
    expect(g.command({ type: 'regionFind' })).toBe(true);
    g.state.player.mounted = false;
    // somewhere between the polygons: wild land, nothing marked
    let wild: { x: number; z: number } | null = null;
    for (let x = -900; x <= 900 && !wild; x += 37) for (let z = -900; z <= 900 && !wild; z += 41) if (!regionAt(x, z).inside && !findAt(g.state, c, x, z)) wild = { x, z };
    expect(wild).not.toBeNull();
    p.x = wild!.x;
    p.z = wild!.z;
    expect(regionHere(g.state, p.x, p.z)).toBeNull();
    const n = g.state.discovered.length;
    expect(g.command({ type: 'regionFind' })).toBe(false);
    expect(g.state.discovered.length).toBe(n);
    const blob = deserializeSave(serializeState(g.state))!;
    const g2 = createGame({ seed: 7, worldV: 2, mapId: 'moontrail' } as never);
    applySaveBlob(g2.state, blob);
    expect(g2.state.discovered).toEqual(expect.arrayContaining([regionKey('meadow'), regionKey('forest')]));
  });

  it('a find at hand is claimed first; the region is marked by the next command', () => {
    const g = createGame({ seed: 7, worldV: 2, mapId: 'moontrail' } as never);
    const c = createHeightContext(7, 'moontrail', 2);
    const f = regionFinds(c).find((q) => regionAt(q.x, q.z).inside && regionAt(q.x, q.z).id === q.region)!;
    const p = g.state.player.position;
    p.x = f.x;
    p.z = f.z;
    expect(g.command({ type: 'regionFind' })).toBe(true);
    expect(g.state.discovered).toContain(findKey(f.id));
    expect(g.state.discovered).not.toContain(regionKey(f.region));
    expect(g.command({ type: 'regionFind' })).toBe(true);
    expect(g.state.discovered).toContain(regionKey(f.region));
  });

  it('v1 and Florida worlds mark no region', () => {
    for (const opts of [{ seed: 7, worldV: 1, mapId: 'moontrail' }, { seed: 7, worldV: 2, mapId: 'florida' }]) {
      const g = createGame(opts as never);
      const m = inside('meadow');
      g.state.player.position.x = m.x;
      g.state.player.position.z = m.z;
      expect(regionHere(g.state, m.x, m.z)).toBeNull();
      expect(g.command({ type: 'regionFind' })).toBe(false);
    }
  });
});
