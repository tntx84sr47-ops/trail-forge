/* B1 K11 — boss encounter rules (client/src/combat/boss-encounter.ts is pure: no three.js). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { BOSS_TITLES, Encounters, MUSIC_OFF_R, MUSIC_ON_R, ROAR_SEC, pickMusic, titleLine, type EncounterBoss } from '../client/src/combat/boss-encounter.ts';
import { A3_IDS } from '../client/src/audio/a3-defs.ts';

const boss = (o: Partial<EncounterBoss> = {}): EncounterBoss => ({ uid: 'b1', id: 'boss_tinnik', x: 0, z: 0, mode: 'idle', phase: 1, ...o });

describe('B1 K11: boss music', () => {
  it('starts within 35 m of an active boss and follows its phase', () => {
    expect(pickMusic([boss({ x: MUSIC_ON_R + 1 })], { x: 0, z: 0 }, null)).toBeNull();
    expect(pickMusic([boss({ x: 30 })], { x: 0, z: 0 }, null)).toEqual({ uid: 'b1', id: 'boss_tinnik', phase: 1 });
    expect(pickMusic([boss({ x: 30, phase: 3 })], { x: 0, z: 0 }, null)?.phase).toBe(3);
  });
  it('keeps playing to 50 m once started (no flicker at the edge), then stops', () => {
    const b = boss({ x: 45 });
    expect(pickMusic([b], { x: 0, z: 0 }, null)).toBeNull(); // too far to start
    expect(pickMusic([b], { x: 0, z: 0 }, 'b1')?.uid).toBe('b1'); // close enough to keep
    expect(pickMusic([boss({ x: MUSIC_OFF_R + 1 })], { x: 0, z: 0 }, 'b1')).toBeNull();
  });
  it('stops when the boss is calmed, defeated or gone', () => {
    expect(pickMusic([boss({ x: 5, mode: 'calmed' })], { x: 0, z: 0 }, 'b1')).toBeNull();
    expect(pickMusic([boss({ x: 5, mode: 'defeated' })], { x: 0, z: 0 }, 'b1')).toBeNull();
    expect(pickMusic([], { x: 0, z: 0 }, 'b1')).toBeNull();
  });
  it('picks the nearest of two bosses, and does not jump to another boss while the current one is in range', () => {
    const a = boss({ uid: 'a', id: 'boss_il', x: 30 });
    const b = boss({ uid: 'b', id: 'boss_tinnik', x: 10 });
    expect(pickMusic([a, b], { x: 0, z: 0 }, null)?.uid).toBe('b');
    expect(pickMusic([a, b], { x: 0, z: 0 }, 'a')?.uid).toBe('a');
  });
  it('every fighting boss has its music_1 track in the existing A3 bank (no new sounds)', () => {
    const data = JSON.parse(readFileSync('data/bosses.json', 'utf8'));
    const list = (Array.isArray(data) ? data : data.bosses ?? Object.values(data)) as { id: string; attacks?: unknown[] }[];
    for (const b of list.filter((x) => Array.isArray(x.attacks) && x.attacks.length > 0)) expect((A3_IDS as readonly string[]).includes(`${b.id}_music_1`), b.id).toBe(true);
  });
});

describe('B1 K11: name card and entrance roar', () => {
  it('a name card once per boss per session, only when close and active', () => {
    const e = new Encounters();
    expect(e.meet(boss({ x: 60 }), { x: 0, z: 0 })).toBeNull();
    expect(e.meet(boss({ x: 20, mode: 'calmed' }), { x: 0, z: 0 })).toBeNull();
    expect(e.meet(boss({ x: 20 }), { x: 0, z: 0 })).toBe('boss_tinnik');
    expect(e.meet(boss({ x: 10 }), { x: 0, z: 0 })).toBeNull();
    expect(e.meet(boss({ uid: 'b2', x: 10 }), { x: 0, z: 0 })).toBeNull(); // a rematch spawn of the same boss: no repeat
  });
  it('every boss has a RU and EN title; Family/Classic add "calm it together", Hardcore only names it', () => {
    const data = JSON.parse(readFileSync('data/bosses.json', 'utf8'));
    const list = (Array.isArray(data) ? data : data.bosses ?? Object.values(data)) as { id: string }[];
    for (const b of list) {
      const t = BOSS_TITLES[b.id];
      expect(t, b.id).toBeTruthy();
      expect(t![0]).toMatch(/[А-Яа-яЁё]/);
      expect(t![1]).toMatch(/^[A-Z]/);
    }
    expect(titleLine('boss_tinnik', true, true)).toBe('Тинник, хозяин тины — успокой его вместе');
    expect(titleLine('boss_tinnik', false, true)).toBe('Tinnik, keeper of the mud — calm it together');
    expect(titleLine('boss_tinnik', false, false)).toBe('Tinnik, keeper of the mud');
    // S-73dcffc: a rematch names its tier
    expect(titleLine('boss_tinnik', true, true, 2)).toBe('Тинник, хозяин тины · реванш 2 — успокой его вместе');
    expect(titleLine('boss_tinnik', false, false, 1)).toBe('Tinnik, keeper of the mud · rematch 1');
    expect(titleLine('boss_tinnik', false, false, 0)).toBe('Tinnik, keeper of the mud');
  });
  it('the first approach after meeting plays the rear-up for 0.9 s, once per spawn', () => {
    const e = new Encounters();
    const b = boss({ x: 20 });
    expect(e.motionMode({ ...b, mode: 'approach' }, 0.1)).toBe('approach'); // not met yet: no roar
    e.meet(b, { x: 0, z: 0 });
    expect(e.motionMode({ ...b, mode: 'idle' }, 0.1)).toBe('idle');
    const a = { ...b, mode: 'approach' };
    expect(e.motionMode(a, 1 / 60)).toBe('phase');
    expect(e.takeRoarStart('b1')).toBe(true);
    expect(e.takeRoarStart('b1')).toBe(false); // the sound plays once
    let t = 1 / 60;
    while (e.motionMode(a, 1 / 60) === 'phase') t += 1 / 60;
    expect(t).toBeGreaterThan(ROAR_SEC - 0.05);
    expect(t).toBeLessThan(ROAR_SEC + 0.05);
    expect(e.motionMode({ ...a, mode: 'idle' }, 0.1)).toBe('idle');
    expect(e.motionMode(a, 0.1)).toBe('approach'); // never again for this spawn
  });
  it('a telegraph or attack during the roar cuts it short (gameplay timing never waits for the pose)', () => {
    const e = new Encounters();
    const b = boss({ x: 20 });
    e.meet(b, { x: 0, z: 0 });
    expect(e.motionMode({ ...b, mode: 'approach' }, 0.1)).toBe('phase');
    expect(e.motionMode({ ...b, mode: 'telegraph' }, 0.1)).toBe('telegraph');
    expect(e.motionMode({ ...b, mode: 'approach' }, 0.1)).toBe('approach');
  });
});
