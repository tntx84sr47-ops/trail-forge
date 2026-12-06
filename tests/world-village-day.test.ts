/**
 * T-36 WQ2 stage 1 — the villagers' day: water at the well at dawn, meals by the hearth around noon (in turns),
 * supper at dusk, then everyone but the guards sleeps indoors (not drawn, not talkable) and comes out in the morning.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { dayErrand, dayPhase, hearthSeat, homeOf, isAbed } from '../shared/world/village-day.ts';
import { villagerAtMeal, villagerClipIn, villagerToolNow, villagerWork } from '../client/src/actors/npc-style.ts';

const vil = {
  id: 'tv',
  center: { x: 0, z: 0 },
  buildings: [
    { id: 'h1', type: 'house', stage: 'done', x: 10, z: 0 },
    { id: 'h2', type: 'house', stage: 'done', x: -10, z: 0 },
    { id: 'h3', type: 'house', stage: 'walls', x: 0, z: 10 },
    { id: 'f', type: 'hearth', stage: 'done', x: 0, z: 0 },
    { id: 'w', type: 'well', stage: 'done', x: 0, z: -8 },
  ],
} as never;
const npc = (id: string, profession = 'farmer') => ({ id, profession, x: 3, z: 3 }) as never;

describe('village day', () => {
  it('phases and who does what', () => {
    expect(dayPhase(0.05)).toBe('night');
    expect(dayPhase(0.2)).toBe('dawn');
    expect(dayPhase(0.38)).toBe('day');
    expect(dayPhase(0.5)).toBe('noon');
    expect(dayPhase(0.8)).toBe('dusk');
    expect(dayPhase(0.9)).toBe('night');
    // night: in bed in a finished house (never the one still being built); guards keep watch
    for (let i = 0; i < 20; i++) {
      const e = dayErrand(npc(`n${i}`), vil, 0.95)!;
      expect(e.kind).toBe('sleep');
      expect(['day:sleep:h1', 'day:sleep:h2']).toContain(e.target);
    }
    expect(dayErrand(npc('g', 'guard'), vil, 0.95)).toBeNull();
    // both houses get sleepers
    const homes = new Set(Array.from({ length: 20 }, (_, i) => homeOf(npc(`n${i}`), vil)!.id));
    expect(homes.size).toBe(2);
    // dusk: supper round the hearth; children already in bed
    expect(dayErrand(npc('a'), vil, 0.8)!.kind).toBe('supper');
    expect(dayErrand(npc('c', 'child'), vil, 0.84)!.kind).toBe('sleep');
    expect(dayErrand(npc('a'), vil, 0.84)!.kind).toBe('supper');
    // seats are in a ring outside the hearth, stable per villager
    const s = hearthSeat(npc('a'), vil);
    expect(Math.hypot(s.x, s.z)).toBeGreaterThan(2);
    expect(hearthSeat(npc('a'), vil)).toEqual(s);
    // dawn water / noon meal: some villagers, each once, in turns
    let water = 0;
    let meal = 0;
    for (let i = 0; i < 60; i++) {
      let w = 0;
      let m = 0;
      for (let t = 0.17; t < 0.27; t += 0.005) if (dayErrand(npc(`v${i}`), vil, t)?.kind === 'water') w++;
      for (let t = 0.44; t < 0.64; t += 0.005) if (dayErrand(npc(`v${i}`), vil, t)?.kind === 'meal') m++;
      if (w) water++;
      if (m) meal++;
      expect(w).toBeLessThanOrEqual(11);
      expect(m).toBeLessThanOrEqual(15);
    }
    expect(water).toBeGreaterThan(15);
    expect(water).toBeLessThan(45);
    expect(meal).toBeGreaterThan(20);
    expect(meal).toBeLessThan(55);
    // the middle of the day is for work
    for (let i = 0; i < 20; i++) expect(dayErrand(npc(`n${i}`), vil, 0.35)).toBeNull();
  });

  it('client: drawing water bends with empty hands, meals are eaten sitting', () => {
    const w = { id: 'x', anim: 'work', profession: 'lumberjack', taskKind: 'idle', cargo: null, taskTargetId: 'day:water:w' } as never;
    expect(villagerWork(w)).toBe('draw');
    expect(villagerToolNow(w)).toBeNull();
    expect(villagerClipIn(w, { talkId: null, night: false, deep: false })).toBe('harvest');
    const m = { id: 'y', anim: 'idle', profession: 'farmer', taskKind: 'idle', cargo: null, taskTargetId: 'day:meal:hearth' } as never;
    expect(villagerAtMeal(m)).toBe(true);
    expect(villagerClipIn(m, { talkId: null, night: false, deep: false })).toBe('sit');
    expect(isAbed({ taskTargetId: 'day:abed:h1' })).toBe(true);
    expect(isAbed({ taskTargetId: 'day:sleep:h1' })).toBe(false);
  });

  it.each([1, 2] as const)('world v%i: a whole day in a village — they sleep indoors at night, gather by the fire, work by day', (V) => {
    const g = createGame({ seed: 42, worldV: V });
    const v = g.state.villages[0]!;
    g.state.player.position.x = v.center.x + 6;
    g.state.player.position.z = v.center.z + 6;
    g.state.timeOfDay = 0.3;
    const members = () => g.state.npcs.filter((n) => n.villageId === v.id);
    let abedMax = 0;
    let abedAtNoon = 0;
    let mealSeen = 0;
    let waterSeen = 0;
    let supperSeen = 0;
    let workAtNoon = 0;
    let jumps = 0;
    const last = new Map<string, { x: number; z: number }>();
    // ~1.1 days of game time (a day is ~286 s)
    for (let i = 0; i < 3200; i++) {
      g.tick(0.1);
      const tod = g.state.timeOfDay;
      const ms = members();
      const abed = ms.filter(isAbed);
      if (tod > 0.92 || tod < 0.12) abedMax = Math.max(abedMax, abed.length / Math.max(1, ms.filter((n) => n.profession !== 'guard').length));
      if (tod > 0.4 && tod < 0.6) {
        abedAtNoon = Math.max(abedAtNoon, abed.length);
        if (ms.some((n) => n.anim === 'work' || n.anim === 'build')) workAtNoon++;
      }
      for (const n of ms) {
        const t = String(n.taskTargetId ?? '');
        if (t.startsWith('day:meal:') && n.anim === 'idle') mealSeen++;
        if (t.startsWith('day:supper:') && n.anim === 'idle') supperSeen++;
        if (t.startsWith('day:water:') && n.anim === 'work') waterSeen++;
        const p = last.get(n.id);
        // only walking into bed may move a villager in one step, and only from the doorstep
        if (p && Math.hypot(n.x - p.x, n.z - p.z) > 1 && !isAbed(n)) jumps++;
        last.set(n.id, { x: n.x, z: n.z });
      }
      // a sleeper is never the one you can talk to
      if (g.state.nearNativeId) expect(isAbed(g.state.npcs.find((n) => n.id === g.state.nearNativeId)!)).toBe(false);
    }
    expect(abedMax, 'most of the village asleep indoors deep in the night').toBeGreaterThan(0.6);
    expect(abedAtNoon, 'nobody in bed at noon').toBe(0);
    expect(supperSeen).toBeGreaterThan(0);
    expect(mealSeen).toBeGreaterThan(0);
    expect(workAtNoon).toBeGreaterThan(0);
    expect(jumps).toBe(0);
    if (V === 1) expect(waterSeen).toBeGreaterThan(0);
  }, 180_000);
});
