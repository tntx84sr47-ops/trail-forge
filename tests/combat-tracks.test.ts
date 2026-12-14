/* COMBAT-TRACKS: combat mobs and walking bosses leave prints (client/src/combat/combat-tracks.ts; three-free). */
import { describe, expect, it } from 'vitest';
import mobsJson from '../data/mobs.json';
import bossesJson from '../data/bosses.json';
import { BOSS_TRACKS, COMBAT_TRACKS, MOB_TRACKS, combatTrackers } from '../client/src/combat/combat-tracks.ts';
import { GAIT, startWalker, stepWalker } from '../client/src/render/world2/snow-tracks-model.ts';
import { TRACK_NAMES } from '../client/src/render/world2/tracks-store.ts';
import type { GameState } from '../shared/types.ts';

const mobIds = new Set((mobsJson as unknown as { mobs: { id: string }[] }).mobs.map((m) => m.id));
const bossIds = new Set((bossesJson as unknown as { bosses: { id: string }[] }).bosses.map((b) => b.id));

const mob = (uid: string, id: string, x: number, z: number, mode = 'approach', y = 0) => ({ uid, id, x, y, z, yaw: 0, mode, t: 0, bar: 1, barMax: 1, target: null, home: { x, z } });
const boss = (uid: string, id: string, x: number, z: number, mode = 'approach', y = 0) => ({ uid, id, x, y, z, yaw: 0, mode, t: 0, bar: 1, barMax: 1, phase: 1, next: 0, cur: null, home: { x, z }, hits: 0 });
const world = (mobs: unknown[], bosses: unknown[] = []) => ({ combat: { mobs, bosses, rest: {}, rng: 1, seq: 1, spawnT: 0 } }) as unknown as GameState;

describe('COMBAT-TRACKS', () => {
  it('every table entry is a real mob / boss, and every print has a RU + EN name for the «whose tracks?» chip', () => {
    for (const id of Object.keys(MOB_TRACKS)) expect(mobIds.has(id), id).toBe(true);
    for (const id of Object.keys(BOSS_TRACKS)) expect(bossIds.has(id), id).toBe(true);
    for (const t of [...Object.values(MOB_TRACKS), ...Object.values(BOSS_TRACKS)]) {
      const n = TRACK_NAMES[t.sp];
      expect(n, t.sp).toBeTruthy();
      expect(n.ru).toMatch(/^[А-ЯЁа-яё -]+$/);
      expect(n.en).toMatch(/^[A-Z][A-Za-z ]+$/);
      expect(['slot', 'paw']).toContain(t.gait.kind);
    }
  });

  it('flyers, swimmers, drifters and still puzzle bosses leave nothing', () => {
    for (const id of ['touched_raven', 'cave_bat', 'touched_pike', 'touched_eel', 'mist_wisp', 'murk_swarm', 'murk_slug']) expect(MOB_TRACKS[id], id).toBeUndefined();
    for (const id of ['boss_squall', 'boss_python_king', 'boss_soot_murk', 'boss_mirror_keeper', 'boss_il']) expect(BOSS_TRACKS[id], id).toBeUndefined();
  });

  it('touched wild animals keep their species track; bosses leave much bigger prints than any wild animal', () => {
    expect(MOB_TRACKS.touched_wolf.gait).toEqual(GAIT.wolf);
    expect(MOB_TRACKS.touched_boar.gait).toEqual(GAIT.boar);
    expect(MOB_TRACKS.touched_raccoon.gait).toEqual(GAIT.raccoon);
    const wildMax = Math.max(...Object.values(GAIT).map((g) => g.size[0] * g.size[1]));
    for (const [id, t] of Object.entries(BOSS_TRACKS)) if (id !== 'boss_hermit_crab') expect(t.gait.size[0] * t.gait.size[1], id).toBeGreaterThan(wildMax * 2);
    expect(BOSS_TRACKS.boss_artel_golem.gait.stride).toBeGreaterThan(GAIT.elk.stride);
  });

  it('picks the nearest few within reach, skips the dissolving, the defeated and anyone underground', () => {
    const st = world(
      [mob('a', 'touched_wolf', 5, 0), mob('b', 'artel_thug', 2, 0), mob('c', 'touched_raven', 1, 0), mob('d', 'touched_boar', 3, 0, 'dissolve'),
       mob('e', 'touched_gator', 60, 0), mob('f', 'touched_raccoon', 4, 0, 'approach', -20), mob('g', 'shadow_leaper', 9, 0), mob('h', 'artel_scout', 11, 0)],
      [boss('B', 'boss_white_elk', 7, 0), boss('D', 'boss_artel_golem', 1, 1, 'defeated')],
    );
    const got = combatTrackers(st, 0, 0, () => 0);
    expect(got.map((t) => t.key)).toEqual(['a:c:b', 'a:c:a', 'a:c:B', 'a:c:g']);
    expect(got.length).toBe(COMBAT_TRACKS.max);
    expect(got[2].sp).toBe('white_elk');
    expect(combatTrackers(world([]), 0, 0)).toEqual([]);
    expect(combatTrackers({} as GameState, 0, 0)).toEqual([]);
  });

  it('a walking golem lays heavy prints a long stride apart, left and right of its line', () => {
    const g = BOSS_TRACKS.boss_artel_golem.gait;
    const w = startWalker(0, 0);
    const prints: { x: number; z: number }[] = [];
    for (let z = 0; z <= 12; z += 0.2) {
      const p = stepWalker(w, 0, z, g.kind, g);
      if (p) prints.push(p);
    }
    expect(prints.length).toBeGreaterThanOrEqual(5);
    expect(prints.length).toBeLessThanOrEqual(9);
    const sides = prints.map((p) => Math.sign(p.x));
    for (let i = 1; i < sides.length; i++) expect(sides[i]).toBe(-sides[i - 1]);
    for (const p of prints) expect(Math.abs(Math.abs(p.x) - g.side)).toBeLessThan(0.05);
  });
});
