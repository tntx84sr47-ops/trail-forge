/* B1 stage 2b C4 — combat feel rules (client/src/combat/feel.ts is pure: no three.js). */
import { describe, it, expect } from 'vitest';
import { CombatFeel, SHAKE_HIT, SHAKE_HURT, SHAKE_HEAVY, SHAKE_FAMILY_PHASE, bindCombatShake, feelEvent, feelStats } from '../client/src/combat/feel.ts';
import type { GameEvent } from '../shared/types.ts';

const me = { id: 'ann', x: 0, z: 0 };
const hit = (type: 'mob' | 'boss', x: number, z = 0) => ({ type, name: 'hit', uid: 'u1', mob: 'touched_wolf', boss: 'boss_tinnik', x, z, yaw: 0, how: 'melee' }) as unknown as GameEvent;

describe('B1 C4: hit reaction', () => {
  it('Hardcore: the struck mob squashes and is pushed away from me, then settles', () => {
    const f = new CombatFeel();
    f.onEvent(hit('mob', 2), false, me);
    f.tick(0.1);
    const b = f.body('u1');
    expect(b.sy).toBeLessThan(1);
    expect(b.sxz).toBeGreaterThan(1);
    expect(b.ox).toBeGreaterThan(0.05); // away from me (+x)
    expect(Math.abs(b.oz)).toBeLessThan(1e-6);
    f.tick(0.3);
    expect(f.body('u1')).toEqual({ ox: 0, oy: 0, oz: 0, sy: 1, sxz: 1, tx: 0, tz: 0 });
    expect(f.reacting()).toBe(0);
  });

  it('Family: a soft bounce, never a push; calmed = a happy hop', () => {
    const f = new CombatFeel();
    f.onEvent(hit('mob', 2), true, me);
    f.tick(0.13);
    const b = f.body('u1');
    expect(b.ox).toBe(0);
    expect(b.oz).toBe(0);
    expect(1 - b.sy).toBeLessThanOrEqual(0.08 + 1e-9);
    f.onEvent({ type: 'mob', name: 'calmed', uid: 'u2', mob: 'touched_wolf', x: 3, z: 0, yaw: 0 } as GameEvent, true, me);
    f.tick(0.25);
    expect(f.body('u2').oy).toBeGreaterThan(0.2);
  });
});

describe('B1 C4: light camera shake', () => {
  it('Hardcore: my blow next to me, a hit on me, a heavy boss blow nearby; nothing far away', () => {
    const f = new CombatFeel();
    expect(f.onEvent(hit('mob', 2), false, me)).toEqual(SHAKE_HIT);
    expect(f.onEvent(hit('mob', 20), false, me)).toBe(null);
    expect(f.onEvent({ type: 'fx', name: 'hurt', x: 0, y: 0, z: 0, pid: 'ann' } as GameEvent, false, me)).toEqual(SHAKE_HURT);
    expect(f.onEvent({ type: 'fx', name: 'hurt', x: 0, y: 0, z: 0, pid: 'kid' } as GameEvent, false, me)).toBe(null);
    const atk = (attack: string, x: number) => ({ type: 'boss', name: 'attack', uid: 'b1', boss: 'boss_tinnik', x, z: 0, yaw: 0, phase: 1, attack }) as unknown as GameEvent;
    expect(f.onEvent(atk('mud_slam', 6), false, me)).toEqual(SHAKE_HEAVY);
    expect(f.onEvent(atk('mud_slam', 40), false, me)).toBe(null);
    expect(f.onEvent(atk('spit', 6), false, me)).toBe(null);
    for (const s of [SHAKE_HIT, SHAKE_HURT, SHAKE_HEAVY]) expect(s.amp).toBeLessThan(0.09); // lighter than a falling tree
  });

  it('Family never shakes on blows; only a boss phase change gives a tiny nudge', () => {
    const f = new CombatFeel();
    expect(f.onEvent(hit('mob', 1), true, me)).toBe(null);
    expect(f.onEvent(hit('boss', 1), true, me)).toBe(null);
    expect(f.onEvent({ type: 'fx', name: 'hurt', x: 0, y: 0, z: 0, pid: 'ann' } as GameEvent, true, me)).toBe(null);
    const atk = { type: 'boss', name: 'attack', uid: 'b1', boss: 'boss_tinnik', x: 3, z: 0, yaw: 0, phase: 1, attack: 'mud_slam' } as unknown as GameEvent;
    expect(f.onEvent(atk, true, me)).toBe(null);
    const ph = { type: 'boss', name: 'phase', uid: 'b1', boss: 'boss_tinnik', x: 3, z: 0, yaw: 0, phase: 2 } as unknown as GameEvent;
    expect(f.onEvent(ph, true, me)).toEqual(SHAKE_FAMILY_PHASE);
  });

  it('the shared feel calls the bound camera shake', () => {
    const got: number[] = [];
    bindCombatShake((a) => got.push(a));
    const n = feelStats.shakes;
    feelEvent(hit('boss', 1.5), { familyMode: false, parental: { hardcoreUnlocked: true }, activeId: 'ann', player: { position: { x: 0, z: 0 } } });
    feelEvent(hit('boss', 1.5), { familyMode: true, activeId: 'ann', player: { position: { x: 0, z: 0 } } });
    expect(got).toEqual([SHAKE_HIT.amp]);
    expect(feelStats.shakes).toBe(n + 1);
  });
});

describe('B1 K3: hit-stop, reduce motion, calm marks', () => {
  it('hit-stop holds the struck creature for <= 60 ms, then it moves again', async () => {
    const { HIT_STOP } = await import('../client/src/combat/feel.ts');
    const f = new CombatFeel();
    f.onEvent(hit('mob', 2), false, me);
    expect(f.frozen('u1')).toBe(true);
    f.tick(0.03);
    expect(f.frozen('u1')).toBe(true);
    f.tick(0.03);
    expect(f.frozen('u1')).toBe(false);
    expect(HIT_STOP.hardcore).toBeLessThanOrEqual(0.06);
    expect(HIT_STOP.family).toBeLessThanOrEqual(0.06);
  });

  it('reduce motion: no shake at all, no push, half the squash, no hit-stop', () => {
    const f = new CombatFeel();
    f.reduced = true;
    expect(f.onEvent(hit('mob', 1), false, me)).toBe(null);
    expect(f.onEvent({ type: 'fx', name: 'hurt', x: 0, y: 0, z: 0, pid: 'ann' } as GameEvent, false, me)).toBe(null);
    const ph = { type: 'boss', name: 'phase', uid: 'b1', boss: 'boss_tinnik', x: 3, z: 0, yaw: 0, phase: 2 } as unknown as GameEvent;
    expect(f.onEvent(ph, true, me)).toBe(null);
    expect(f.frozen('u1')).toBe(false);
    f.tick(0.13);
    const b = f.body('u1');
    expect(b.ox).toBe(0);
    expect(1 - b.sy).toBeLessThanOrEqual(0.06 + 1e-9);
  });

  it('Family shows calm marks, never numbers; Hardcore shows none except a calmed creature', async () => {
    const { markFor } = await import('../client/src/combat/feel.ts');
    expect(markFor(hit('mob', 1), true)).toBe('✨');
    expect(markFor(hit('boss', 1), true)).toBe('✨');
    expect(markFor(hit('mob', 1), false)).toBe(null);
    const calmed = { type: 'mob', name: 'calmed', uid: 'u2', mob: 'touched_wolf', x: 0, z: 0, yaw: 0 } as GameEvent;
    expect(markFor(calmed, true)).toBe('💤');
    expect(markFor(calmed, false)).toBe('💤'); // Dark Deer / White Elk are calmed even in Hardcore
    expect(markFor({ type: 'fx', name: 'hurt', x: 0, y: 0, z: 0 } as GameEvent, true)).toBe(null);
  });

describe('OD-2b: directional flinch', () => {
  const peak = (family: boolean, type: 'mob' | 'boss', x: number, z: number, reduced = false) => {
    const f = new CombatFeel();
    f.reduced = reduced;
    f.onEvent(hit(type, x, z), family, me);
    f.tick(0.26 * 0.3); // the flinch peaks at 30 % of the reaction
    const b = f.body('u1');
    return { tx: b.tx, tz: b.tz };
  };
  it('the struck creature tips away from the blow, then straightens', () => {
    const a = peak(false, 'mob', 2, 0); // I stand at -x of it: it tips toward +x
    expect(a.tx).toBeGreaterThan(0.2);
    expect(Math.abs(a.tz)).toBeLessThan(1e-6);
    const b = peak(false, 'mob', 0, -3); // I stand at +z of it: it tips toward -z
    expect(b.tz).toBeLessThan(-0.2);
    const f = new CombatFeel();
    f.onEvent(hit('mob', 2), false, me);
    f.tick(0.27);
    expect(f.body('u1').tx).toBe(0);
  });
  it('Family is a soft sway, a boss barely rocks, reduce motion is smaller still', () => {
    const hc = peak(false, 'mob', 2, 0).tx;
    const fam = peak(true, 'mob', 2, 0).tx;
    const boss = peak(false, 'boss', 2, 0).tx;
    const red = peak(false, 'mob', 2, 0, true).tx;
    expect(fam).toBeGreaterThan(0);
    expect(fam).toBeLessThan(0.08);
    expect(boss).toBeLessThan(hc / 2);
    expect(red).toBeLessThan(hc / 2);
  });
});
});
