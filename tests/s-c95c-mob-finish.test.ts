/* S-c95c690 — big mobs calmed in a gentle world finish like a boss (client/src/combat/mob-finish.ts is pure). */
import { describe, it, expect } from 'vitest';
import mobsJson from '../data/mobs.json';
import { BIG_CALM, BANNER_GAP, MOB_FADE_FROM, MOB_FADE_TO, MobFinishes, bigCalmLine } from '../client/src/combat/mob-finish.ts';

const DT = 1 / 30;
const run = (f: MobFinishes, m: { uid: string; id: string; mode: string }, sec: number, gentle = true) => {
  let s = 1;
  for (let t = 0; t < sec; t += DT) {
    f.frame(DT);
    s = f.step(m, gentle, false, 1, 2, DT);
  }
  return s;
};

describe('S-c95c690: a big calmed creature sinks away in stars, never pops', () => {
  it('BIG_CALM is exactly the non-Murk mobs with a calm bar of 80 or more', () => {
    const defs = ((mobsJson as { mobs?: unknown }).mobs ?? mobsJson) as { id: string; calm: number; kind: string }[];
    const big = defs.filter((d) => d.calm >= 80 && d.kind !== 'murk').map((d) => d.id).sort();
    expect(Object.keys(BIG_CALM).sort()).toEqual(big);
  });

  it('the fade ends before the shared removal at 6 s (with room for a late snapshot)', () => {
    expect(MOB_FADE_FROM).toBeGreaterThan(2);
    expect(MOB_FADE_TO).toBeLessThanOrEqual(5.5);
  });

  it('banner RU / EN, start burst, then fade + end bursts, scale reaches 0', () => {
    expect(bigCalmLine('touched_boar', true)).toBe('Успокоили: Тронутый кабан');
    expect(bigCalmLine('artel_thug', false)).toBe('Calmed: Artel thug');
    expect(bigCalmLine('touched_wolf', false)).toBeNull();
    const f = new MobFinishes();
    const boar = { uid: 'b1', id: 'touched_boar', mode: 'calmed' };
    expect(run(f, boar, 0.1)).toBe(1);
    let d = f.drain();
    expect(d.lines).toEqual(['Calmed: Touched boar']);
    expect(d.bursts.map((b) => b.stage)).toEqual(['start']);
    expect(d.bursts[0]).toMatchObject({ x: 1, z: 2, size: 1 });
    expect(run(f, boar, MOB_FADE_TO)).toBe(0);
    d = f.drain();
    expect(d.lines).toEqual([]);
    expect(d.bursts.map((b) => b.stage)).toEqual(['fade', 'end']);
  });

  it('small mobs, Hardcore and awake mobs are untouched', () => {
    const f = new MobFinishes();
    expect(run(f, { uid: 'w', id: 'touched_wolf', mode: 'calmed' }, 6)).toBe(1);
    expect(run(f, { uid: 'h', id: 'touched_boar', mode: 'calmed' }, 6, false)).toBe(1);
    expect(run(f, { uid: 'a', id: 'touched_boar', mode: 'approach' }, 6)).toBe(1);
    const d = f.drain();
    expect(d.lines).toEqual([]);
    expect(d.bursts).toEqual([]);
  });

  it('a pack calmed together gives one banner per BANNER_GAP s, but every body still bursts', () => {
    const f = new MobFinishes();
    f.frame(DT);
    f.step({ uid: 'p1', id: 'artel_thug', mode: 'calmed' }, true, true, 0, 0, DT);
    f.step({ uid: 'p2', id: 'artel_thug', mode: 'calmed' }, true, true, 0, 0, DT);
    let d = f.drain();
    expect(d.lines).toEqual(['Успокоили: Громила артели']);
    expect(d.bursts).toHaveLength(2);
    run(f, { uid: 'p3', id: 'artel_drover', mode: 'idle' }, BANNER_GAP);
    f.frame(DT);
    f.step({ uid: 'p3', id: 'artel_drover', mode: 'calmed' }, true, true, 0, 0, DT);
    d = f.drain();
    expect(d.lines).toEqual(['Успокоили: Погонщик артели']);
  });

  it('a creature that wakes / respawns under the same uid starts a fresh finish', () => {
    const f = new MobFinishes();
    const m = { uid: 'x', id: 'touched_gator', mode: 'calmed' };
    run(f, m, 1);
    f.drain();
    run(f, { ...m, mode: 'idle' }, BANNER_GAP + 0.1);
    run(f, m, 0.1);
    const d = f.drain();
    expect(d.lines).toEqual(['Calmed: Touched gator']);
    expect(d.bursts[0]!.size).toBe(1.2);
  });
});
