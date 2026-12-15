/* MAP-FIGHT-MARKS: fight sites from the ground marks (client/src/combat/marks-store.ts; three-free). */
import { describe, expect, it } from 'vitest';
import { SITES, fightSites, foughtLine, lairFoughtAgo, type FightMark } from '../client/src/combat/marks-store.ts';
import { LAIR_SCAR_S, MARKS } from '../shared/combat/boss-marks-model.ts';

const mk = (x: number, z: number, boss: boolean, age: number, hold: number = MARKS.holdS): FightMark => ({ x, z, boss, age, hold });

describe('MAP-FIGHT-MARKS', () => {
  it('marks close together are one site (centre, count, boss if any blow was a boss), far ones are separate', () => {
    const s = fightSites([mk(0, 0, false, 10), mk(6, 0, true, 5), mk(3, 6, false, 30), mk(100, 0, false, 2)]);
    expect(s.length).toBe(2);
    expect(s[0]).toMatchObject({ n: 1, boss: false, age: 2 }); // freshest first
    expect(s[1].n).toBe(3);
    expect(s[1].boss).toBe(true);
    expect(s[1].age).toBe(5);
    expect(s[1].x).toBeCloseTo(3);
    expect(s[1].z).toBeCloseTo(2);
  });

  it('a site fades with its marks; gone marks are no site; at most SITES.max sites', () => {
    expect(fightSites([mk(0, 0, true, MARKS.holdS + MARKS.fadeS + 1)])).toEqual([]);
    const fading = fightSites([mk(0, 0, true, MARKS.holdS + MARKS.fadeS / 2)]);
    expect(fading[0].a).toBeCloseTo(0.5);
    // a lair scar is still a site long after a plain mark is gone
    expect(fightSites([mk(0, 0, true, 300, LAIR_SCAR_S)]).length).toBe(1);
    const many = Array.from({ length: 20 }, (_, i) => mk(i * 50, 0, false, i));
    expect(fightSites(many).length).toBe(SITES.max);
    expect(fightSites([])).toEqual([]);
  });

  it('the lair card knows how long ago the lair was fought in', () => {
    const lair = { x: 100, z: 100, radius: 30 };
    expect(lairFoughtAgo(lair, [mk(0, 0, true, 5)])).toBeNull();
    expect(lairFoughtAgo(lair, [mk(110, 95, true, 200, LAIR_SCAR_S), mk(120, 100, false, 75, LAIR_SCAR_S)])).toBe(75);
    expect(lairFoughtAgo(lair, [mk(110, 95, true, LAIR_SCAR_S + MARKS.fadeS, LAIR_SCAR_S)])).toBeNull();
    expect(foughtLine(20, true)).toBe('Следы схватки · только что');
    expect(foughtLine(20, false)).toBe('Signs of a scuffle · just now');
    expect(foughtLine(185, true)).toBe('Следы схватки · 3 мин назад');
    expect(foughtLine(185, false)).toBe('Signs of a scuffle · 3 min ago');
  });
});
