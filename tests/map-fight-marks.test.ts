/* MAP-FIGHT-MARKS: fight sites from the ground marks (client/src/combat/marks-store.ts; three-free). */
import { describe, expect, it } from 'vitest';
import { MOB_NAMES, SITES, fightSites, foughtLine, lairFoughtAgo, outcomeLine, outcomeOf, siteCardLines, siteTitle, MEMBER_COLORS, memberColor, sitePulse, type FightMark } from '../client/src/combat/marks-store.ts';
import { MOB_MARK_OF } from '../shared/combat/boss-marks-model.ts';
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

  it('MAP-FIGHT-MARKS-2: a site knows who struck last and turns grey after 5 min; its card names them RU / EN', () => {
    const [s] = fightSites([{ ...mk(0, 0, true, 400, LAIR_SCAR_S), who: 'boss_white_elk' }, { ...mk(2, 0, false, 20), who: 'touched_wolf' }]);
    expect(s.who).toBe('touched_wolf'); // the freshest blow
    expect(s.boss).toBe(true);
    expect(s.old).toBe(false);
    const [o] = fightSites([{ ...mk(0, 0, true, SITES.oldS + 10, LAIR_SCAR_S), who: 'boss_white_elk' }]);
    expect(o.old).toBe(true);
    expect(siteCardLines(o, true)).toEqual(['Белый олень', 'Следы схватки · 5 мин назад']);
    expect(siteCardLines(o, false)[1]).toBe('Signs of a scuffle · 5 min ago');
    expect(siteTitle('touched_boar', false, false)).toBe('Touched boar');
    expect(siteTitle(undefined, true, false)).toBe('A lair keeper scuffle');
    expect(siteTitle('nope', false, true)).toBe('Стычка');
    // every mob that leaves a mark has a name
    for (const id of Object.keys(MOB_MARK_OF)) expect(MOB_NAMES[id], id).toBeTruthy();
  });

  it('FIGHT-OUTCOME: follows the striker — calmed stays calmed, a vanished fighter went away, a fleeing one ran off', () => {
    expect(outcomeOf('attack', 'here')).toBe('here');
    expect(outcomeOf('approach', undefined)).toBe('here');
    expect(outcomeOf('calmed', 'here')).toBe('calmed');
    expect(outcomeOf(undefined, 'calmed')).toBe('calmed'); // faded away after the calm
    expect(outcomeOf('dissolve', 'calmed')).toBe('calmed');
    expect(outcomeOf('flee', 'here')).toBe('fled');
    expect(outcomeOf(undefined, 'here')).toBe('gone');
    expect(outcomeOf(undefined, 'fled')).toBe('fled');
    expect(outcomeOf('defeated', 'here')).toBe('beaten');
    expect(outcomeLine('calmed', true)).toBe('Успокоен ✓');
    expect(outcomeLine('here', false)).toBe('Still nearby!');
    const [s] = fightSites([{ ...mk(0, 0, false, 70), who: 'touched_boar', out: 'calmed', pid: 'p1' }]);
    expect(s.out).toBe('calmed');
    expect(s.pid).toBe('p1');
    expect(siteCardLines(s, true, 'Вы')).toEqual(['Тронутый кабан', 'Успокоен ✓', 'Встреча: Вы', 'Следы схватки · 1 мин назад']);
    expect(siteCardLines(s, false)).toEqual(['Touched boar', 'Calmed ✓', 'Signs of a scuffle · 1 min ago']);
  });

  it('FIGHT-COLORS: a stable colour per member (by character, else a pid hash); only an unfinished fight pulses', () => {
    const st = { players: { a: { char: 'hero' }, b: { char: 'adam' }, c: { char: 'jacqueline' }, d: { char: 'stranger' } } };
    expect(memberColor(st, 'a')).toBe(MEMBER_COLORS.hero);
    expect(memberColor(st, 'b')).toBe(MEMBER_COLORS.adam);
    expect(memberColor(st, 'c')).toBe(MEMBER_COLORS.jacqueline);
    expect(new Set([memberColor(st, 'a'), memberColor(st, 'b'), memberColor(st, 'c')]).size).toBe(3);
    expect(memberColor(st, 'd')).toMatch(/^#[0-9a-f]{6}$/);
    expect(memberColor(st, 'd')).toBe(memberColor(st, 'd')); // stable
    expect(memberColor(st, 'zz9')).toMatch(/^#[0-9a-f]{6}$/);
    expect(memberColor(st, undefined)).toBeNull();
    expect(sitePulse({ out: 'calmed' }, 1000)).toBe(0);
    expect(sitePulse({}, 1000)).toBe(0);
    const ps = [0, 300, 600, 900].map((t) => sitePulse({ out: 'here' }, t));
    for (const p of ps) { expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThanOrEqual(1); }
    expect(Math.max(...ps) - Math.min(...ps)).toBeGreaterThan(0.3); // it breathes
  });
});
