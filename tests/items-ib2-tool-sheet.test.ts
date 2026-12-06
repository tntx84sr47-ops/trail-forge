/**
 * ITEMS I-B2 — one tool / weapon stat sheet read from the rule tables (never copied numbers): gathering speed and yield come
 * from the tool level, a grade raises durability (shown for every grade), fight stats follow the world mode (gentle worlds
 * show no melee or bow damage), and the sheet stays in step with the functions the game actually uses.
 */
import { describe, it, expect } from 'vitest';
import { toolSheet } from '../shared/tool-sheet.ts';
import { toolTier, upgradeCost } from '../shared/gather.ts';
import { itemMax } from '../shared/repair.ts';
import { weaponInfo } from '../shared/combat/weapon-info.ts';
import { TOOL_FOR } from '../shared/data.ts';

describe('I-B2 tool stat sheet', () => {
  it('gathering: speed and yield by tool level from the balance table; the next upgrade cost', () => {
    const axe1 = toolSheet('axe');
    const axe3 = toolSheet('axe', { level: 3 });
    expect(axe1.gather).not.toBeNull();
    expect(axe1.gather!.kinds).toEqual((Object.keys(TOOL_FOR) as string[]).filter((k) => (TOOL_FOR as Record<string, string>)[k] === 'axe'));
    expect(axe1.gather!.speed).toBe(toolTier(1).speed);
    expect(axe3.gather!.speed).toBe(toolTier(3).speed);
    expect(axe3.gather!.yieldBonus).toBe(toolTier(3).yield);
    expect(axe3.gather!.speed).toBeGreaterThan(axe1.gather!.speed);
    expect(axe1.upgrade).toEqual(upgradeCost(1));
  });

  it('a grade changes durability, not gathering speed; every grade is listed and grows', () => {
    const lo = toolSheet('pick', { g: 0 });
    const hi = toolSheet('pick', { g: 4 });
    expect(hi.gather!.speed).toBe(lo.gather!.speed);
    expect(hi.durability!.max).toBe(itemMax('pick', 4));
    expect(lo.durability!.byGrade).toEqual(hi.durability!.byGrade);
    const bg = hi.durability!.byGrade;
    expect(bg.length).toBe(5);
    for (let i = 1; i < bg.length; i++) expect(bg[i]!).toBeGreaterThanOrEqual(bg[i - 1]!);
    expect(bg[4]!).toBeGreaterThan(bg[0]!);
  });

  it('fight stats follow the mode: gentle worlds show no melee damage, Hardcore matches weaponInfo', () => {
    expect(toolSheet('axe', { hardcore: false }).fight).toBeNull();
    expect(toolSheet('axe', { hardcore: true }).fight).toEqual(weaponInfo('axe', true));
    expect(toolSheet('bow', { hardcore: false }).fight).toEqual(weaponInfo('bow', false)); // COMBAT CQ3: blunt arrows calm in Family / Classic (RANGED-1), shown as calm, never damage
    for (const id of ['sling', 'lasso']) expect(toolSheet(id, { hardcore: false }).fight).toEqual(weaponInfo(id, false));
  });

  it('items that gather nothing have no gathering line and no upgrade', () => {
    const s = toolSheet('bread');
    expect(s.gather).toBeNull();
    expect(s.upgrade).toBeNull();
    expect(s.level).toBe(1);
  });

  it('next level: what the next upgrade gives, none at max level', () => {
    const s1 = toolSheet('axe', { level: 1 });
    expect(s1.next).toEqual({ speed: toolTier(2).speed, yieldBonus: toolTier(2).yield });
    let top = 1;
    while (upgradeCost(top)) top++;
    expect(toolSheet('axe', { level: top }).next).toBeNull();
    expect(toolSheet('bread').next).toBeNull();
  });
});

describe('I-B2c gear sheet by grade', () => {
  it('mirrors create-game gearStat: base × statMult × variant; every grade listed and growing; broken gives nothing', async () => {
    const { gearSheet } = await import('../shared/tool-sheet.ts');
    const { GEAR } = await import('../shared/data.ts');
    const { statMult } = await import('../shared/quality.ts');
    const id = Object.keys(GEAR).find((k) => ((GEAR as Record<string, { armor?: number }>)[k]!.armor ?? 0) > 0)!;
    const base = (GEAR as Record<string, { armor?: number }>)[id]!.armor!;
    const s = gearSheet(id, { g: 3, dur: 20 })!;
    const armor = s.stats.find((x) => x.key === 'armor')!;
    expect(armor.now).toBeCloseTo(base * statMult(3, 1, 20), 1);
    expect(armor.byGrade.length).toBe(5);
    for (let i = 1; i < 5; i++) expect(armor.byGrade[i]!).toBeGreaterThanOrEqual(armor.byGrade[i - 1]!);
    expect(armor.byGrade[0]).toBeCloseTo(base, 1);
    const broken = gearSheet(id, { g: 3, dur: 0 })!;
    expect(broken.broken).toBe(true);
    expect(broken.stats.find((x) => x.key === 'armor')!.now).toBe(0);
    expect(gearSheet('axe')).toBeNull();
  });
});
