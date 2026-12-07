/**
 * WORLD WQ3 H6b — retirement (shared/world/horse-retire.ts): your senior horse in a stable retires to the pasture beside
 * it (the stall is freed, no more fees); it grazes there, is cared for free, is never ridden (dismounted), sold, put to
 * stud or led on a rope; whistled away it walks straight back; younger horses, other members' horses and a horse not in
 * that stable are refused; it can be brought home again at that stable; retirement is saved.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { DAY_SEC } from '../shared/building.ts';
import { applySaveBlob, decodeSaveCode, serializeState } from '../shared/save.ts';
import { HORSE_LIFE, horseIdentity } from '../shared/world/horse-life.ts';
import { RETIRE, pastureOf, retiredOf } from '../shared/world/horse-retire.ts';
import { stableGate, stables, stabledHorses, stallPos } from '../shared/world/stables.ts';
import { createHeightContext } from '../shared/terrain.ts';

const ctxOf = (g: { state: { seed: number; mapId: string; worldV?: number } }) => createHeightContext(g.state.seed, g.state.mapId as never, g.state.worldV === 2 ? 2 : 1); // W5a: the pasture side comes from the terrain

type G = ReturnType<typeof createGame>;
const toasts = (g: G) => g.drainEvents().flatMap((e) => (e.type === 'toast' ? [e.key] : []));

function setup() {
  const g = createGame({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
  g.tick(0.1);
  const s = stables(g.state)[0]!;
  const me = g.state.activeId;
  const [old, young] = g.state.horses.filter((q) => !q.tamed);
  for (const [x, i, yrs] of [[old!, 0, 18], [young!, 1, 6]] as const) {
    x.tamed = true;
    const p = stallPos(s, i);
    x.x = p.x;
    x.z = p.z;
    Object.assign(horseIdentity(g.state, x), { owner: me, herd: null, born: -yrs * HORSE_LIFE.daysPerYear - 1, stable: s.id });
  }
  const gt = stableGate(s);
  const p = g.state.player.position;
  p.x = gt.x;
  p.z = gt.z;
  g.tick(0.1);
  toasts(g);
  return { g, old: old!, young: young!, s };
}

describe('WQ3 H6b retirement', () => {
  it('a senior retires to the pasture: stall freed, grazes near it, cared for free; younger ones refused', () => {
    const { g, old, young, s } = setup();
    expect(g.command({ type: 'horseRetire', horse: young.id, on: true })).toBe(false);
    expect(toasts(g)).toContain('toast.retire_young');
    expect(g.command({ type: 'horseRetire', horse: old.id, on: true })).toBe(true);
    expect(retiredOf(g.state, old.id)?.stable).toBe(s.id);
    expect(stabledHorses(g.state, s).map((h) => h.id)).toEqual([young.id]);
    const id = horseIdentity(g.state, old);
    id.care = { water: 10, groom: 10, rest: 10 };
    old.hunger = 5;
    for (let t = 0; t < DAY_SEC / 2; t += 0.5) g.tick(0.5);
    const c = pastureOf(s, ctxOf(g));
    expect(Math.hypot(old.x - c.x, old.z - c.z)).toBeLessThanOrEqual(RETIRE.roamM + 0.5);
    expect(Math.min(id.care.water, id.care.groom, id.care.rest, old.hunger!)).toBeGreaterThan(90);
    expect(id.stable).toBeNull();
  });

  it('never ridden, sold, put to stud or led; whistled away it walks back; brought home at the stable', () => {
    const { g, old, s } = setup();
    g.command({ type: 'horseRetire', horse: old.id, on: true });
    toasts(g);
    old.mounted = true;
    g.state.player.mounted = true;
    g.tick(0.1);
    expect(old.mounted).toBe(false);
    expect(toasts(g)).toContain('toast.retire_noride');
    expect(g.command({ type: 'horseList', horse: old.id, price: 50, txId: 'r1' } as never)).toBe(false);
    expect(g.command({ type: 'horseLead', horse: old.id, on: true })).toBe(false);
    old.x += 300; // whistled away
    g.tick(0.1);
    const c = pastureOf(s, ctxOf(g));
    expect(Math.hypot(old.x - c.x, old.z - c.z)).toBeLessThanOrEqual(RETIRE.roamM + 0.5);
    // not yours: refused
    horseIdentity(g.state, old).owner = 'mom';
    expect(g.command({ type: 'horseRetire', horse: old.id, on: false })).toBe(false);
    horseIdentity(g.state, old).owner = g.state.activeId;
    // the save keeps it
    const g2 = createGame({ seed: 5 } as never);
    applySaveBlob(g2.state, JSON.parse(decodeSaveCode(serializeState(g.state))));
    expect(retiredOf(g2.state, old.id)?.stable).toBe(s.id);
    // bring it home: it follows you again from the gate
    expect(g.command({ type: 'horseRetire', horse: old.id, on: false })).toBe(true);
    expect(retiredOf(g.state, old.id)).toBeUndefined();
    expect(old.follow).toBe('follow');
    expect(Math.hypot(old.x - stableGate(s).x, old.z - stableGate(s).z)).toBeLessThan(1);
  });
});
