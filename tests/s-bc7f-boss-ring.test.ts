/* S-bc7fcfe — the HUD boss ring model: gentle = amber calm share, Hardcore = red health; none for a window, a calmed /
   defeated boss, no boss; the middle letter from the RU / EN name. */
import { describe, expect, it } from 'vitest';
import { BossTurn, bossInView, PULSE_GAP_S, RING_TAPPED_KEY, RingPulse, CALM_COLOR, HP_COLOR, TURN_SEC, ringModel, yawToward } from '../client/src/combat/boss-ring-chip.ts';
import { HINT_KEYS } from '../client/src/start/hint-scope.ts';

const b = (over: Partial<{ bar: number; barMax: number; mode: string; id: string }> = {}) => ({ uid: 'b1', id: 'boss_tinnik', bar: 30, barMax: 100, mode: 'idle', ...over });

describe('S-bc7fcfe boss ring', () => {
  it('gentle: amber, fills as it calms; Hardcore: red, empties with health', () => {
    expect(ringModel(b(), true, true, false)).toEqual({ f: 0.7, color: CALM_COLOR, letter: 'Т' });
    expect(ringModel(b(), false, false, false)).toEqual({ f: 0.3, color: HP_COLOR, letter: 'T' });
  });
  it('no ring: window open, calmed, defeated, no boss, no bar', () => {
    expect(ringModel(b(), true, true, true)).toBeNull();
    expect(ringModel(b({ mode: 'calmed' }), true, true, false)).toBeNull();
    expect(ringModel(b({ mode: 'defeated' }), false, true, false)).toBeNull();
    expect(ringModel(null, true, true, false)).toBeNull();
    expect(ringModel(b({ barMax: 0 }), true, true, false)).toBeNull();
  });
  it('the letter skips a title word (The / Дух / Страж / Королева)', () => {
    expect(ringModel(b({ id: 'boss_breakwood' }), true, false, false)!.letter).toBe('B');
    expect(ringModel(b({ id: 'boss_breakwood' }), true, true, false)!.letter).toBe('Б');
    expect(ringModel(b({ id: 'boss_thorn_queen' }), true, true, false)!.letter).toBe('Ш');
    expect(ringModel(b({ id: 'nope' }), true, true, false)!.letter).toBe('•');
  });
  it('S-425f99b: the turn eases the shortest way round and ends facing the boss', () => {
    const to = yawToward(0, 0, 10, 0); // boss at +x
    expect(to).toBeCloseTo(Math.PI / 2, 6);
    const t = new BossTurn();
    t.start(-Math.PI / 2 + 0.1, to); // nearly facing away: the short way is 180°-0.1, not the long way
    const ys: number[] = [];
    for (let i = 0; i < 30 && t.active; i++) ys.push(t.step(1 / 60)!);
    expect(t.active).toBe(false);
    expect(t.step(1 / 60)).toBeNull();
    const last = ys[ys.length - 1]!;
    expect(Math.cos(last - to)).toBeCloseTo(1, 6);
    expect(ys.length).toBe(Math.ceil(TURN_SEC * 60 - 1e-9));
    const wrap = new BossTurn();
    wrap.start(Math.PI - 0.1, -Math.PI + 0.1); // across ±π: only 0.2 rad
    let y = 0;
    while (wrap.active) y = wrap.step(0.05)!;
    expect(Math.abs(y - (Math.PI + 0.1))).toBeLessThan(1e-9);
  });
  it('S-53cbdc9: pulse when the boss leaves the view, at most once per gap, never after a tap; a new fight resets', () => {
    const p = new RingPulse();
    const no = () => false;
    expect(p.tick(true, true, no, 0)).toBe(false); // in view
    expect(p.tick(true, false, no, 1)).toBe(true); // left the view
    expect(p.tick(true, false, no, 2)).toBe(false); // still out: no repeat
    expect(p.tick(true, true, no, 3)).toBe(false);
    expect(p.tick(true, false, no, 4)).toBe(false); // left again inside the gap
    expect(p.tick(true, true, no, 5)).toBe(false);
    expect(p.tick(true, false, no, 1 + PULSE_GAP_S)).toBe(true); // after the gap
    expect(p.tick(true, true, () => true, 50)).toBe(false);
    expect(p.tick(true, false, () => true, 51)).toBe(false); // tapped before: never
    const q = new RingPulse();
    expect(q.tick(true, false, no, 0)).toBe(true); // a fight that starts with the boss out of view
    expect(q.tick(false, false, no, 1)).toBe(false);
    expect(bossInView({ x: 0, z: 0 }, Math.PI / 2, { x: 10, z: 0 })).toBe(true); // facing +x, boss at +x
    expect(bossInView({ x: 0, z: 0 }, -Math.PI / 2, { x: 10, z: 0 })).toBe(false); // behind
    expect(bossInView({ x: 0, z: 0 }, 0, { x: 10, z: 10 })).toBe(true); // 45° off
    expect(bossInView({ x: 0, z: 0 }, 0, { x: 10, z: 1 })).toBe(false); // ~84° off
    expect(HINT_KEYS).toContain(RING_TAPPED_KEY); // per person, back with the parent's hint reset
  });
});
