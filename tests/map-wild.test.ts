import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { spawnProvider } from '../shared/combat/spawn-provider.ts';
import { KNOWN_NEAR } from '../shared/combat/lair-marks.ts';
import { NEST_BURN_SEC } from '../shared/combat/nests.ts';
import { WILD_MOB, WILD_TITLE, edgeFactor, glyphsOf, isNight, namesOf, wildCardLines, wildNests, wildZones } from '../shared/combat/wild-zones.ts';
import mobs from '../data/mobs.json';

const fresh = (v: 1 | 2) => {
  const g = createGame({ seed: 7, worldV: v } as never);
  const st = g.state;
  st.timeOfDay = 0.42;
  st.discovered = (st.discovered ?? []).filter((d: string) => !d.startsWith('region:'));
  st.player.position.x = 1e5;
  st.player.position.z = 1e5;
  return st;
};

describe('MAP-WILD model', () => {
  it('every zone of the tables has a title and every creature a name + glyph', () => {
    for (const z of (mobs as unknown as { zones: { zone: string; day: [string, number][]; night: [string, number][] }[] }).zones) {
      expect(WILD_TITLE[z.zone]).toBeTruthy();
      for (const [id] of [...z.day, ...z.night]) expect(WILD_MOB[id]?.glyph).toBeTruthy();
    }
  });
  it('a zone is unknown until its region is reached or someone comes near', () => {
    for (const v of [1, 2] as const) {
      const st = fresh(v);
      expect(wildZones(st)).toEqual([]);
      const z = spawnProvider().zones(st).find((q) => q.id === 'forest_fauna')!;
      st.player.position.x = z.x + z.radius + KNOWN_NEAR - 5;
      st.player.position.z = z.z;
      expect(wildZones(st).map((q) => q.id)).toContain('forest_fauna');
      st.player.position.x = 1e5;
      st.discovered = [...st.discovered, `region:${z.region}`];
      expect(wildZones(st).map((q) => q.id)).toContain('forest_fauna');
    }
  });
  it('glyphs follow the day / night tables the spawner uses', () => {
    const st = fresh(2);
    st.discovered = [...st.discovered, ...spawnProvider().zones(st).map((z) => `region:${z.region}`)];
    const day = wildZones(st).find((z) => z.id === 'forest_fauna')!;
    expect(day.night).toBe(false);
    expect(day.glyphs[0]).toBe('🐺');
    st.timeOfDay = 0.9;
    const night = wildZones(st).find((z) => z.id === 'forest_fauna')!;
    expect(night.night).toBe(true);
    expect(night.glyphs).toContain('🦝');
    expect(night.glyphs).not.toContain('🐺');
    expect(isNight(0.21)).toBe(true);
    expect(isNight(0.5)).toBe(false);
  });
  it('the Crew folds into one name and one glyph; at most 3 glyphs', () => {
    const t: [string, number][] = [['artel_scout', 2], ['artel_thug', 3], ['artel_archer', 1]];
    expect(namesOf(t, false)).toEqual(['Crew folk']);
    expect(glyphsOf(t)).toEqual(['⛺']);
    expect(glyphsOf([['touched_wolf', 1], ['touched_boar', 1], ['touched_raven', 1], ['touched_raccoon', 1]]).length).toBe(3);
  });
  it('the card: title, the one out now first, RU and EN, calm words only', () => {
    const z = { id: 'forest_fauna', x: 0, z: 0, radius: 80, region: 'forest', glyphs: [], night: false };
    const en = wildCardLines(z, false);
    expect(en[0]).toBe('Forest creatures');
    expect(en[1]).toMatch(/^By day: wolves, boars, ravens$/);
    expect(en[2]).toMatch(/^At night: raccoons, harvestmen$/);
    const ru = wildCardLines({ ...z, night: true }, true);
    expect(ru[0]).toBe('Лесные звери');
    expect(ru[1]).toMatch(/^Ночью: /);
    expect(ru.at(-1)).toBe('Сейчас ночь');
    for (const l of [...en, ...ru]) expect(l).not.toMatch(/kill|hunt|убий|охот/i);
  });
  it('nests: known near them; a burnt nest is reported burnt', () => {
    const st = fresh(1);
    expect(wildNests(st)).toEqual([]);
    const n = spawnProvider().nests(st)[0]!;
    st.player.position.x = n.x + 10;
    st.player.position.z = n.z;
    const before = wildNests(st);
    expect(before.find((q) => q.id === n.id)?.burnt).toBe(false);
    (st.combat as unknown as { nests: Record<string, { b: number }> }) = { ...(st.combat ?? {}), nests: { [n.id]: { b: NEST_BURN_SEC } } } as never;
    expect(wildNests(st).find((q) => q.id === n.id)?.burnt).toBe(true);
  });
  it('the territory edge is irregular but bounded and stable', () => {
    let lo = 9, hi = 0;
    for (let a = 0; a < Math.PI * 2; a += 0.05) {
      const f = edgeFactor('forest_fauna', a);
      lo = Math.min(lo, f);
      hi = Math.max(hi, f);
    }
    expect(lo).toBeGreaterThan(0.8);
    expect(hi).toBeLessThan(1.15);
    expect(hi - lo).toBeGreaterThan(0.1);
    expect(edgeFactor('forest_fauna', 1)).toBe(edgeFactor('forest_fauna', 1));
  });
});
