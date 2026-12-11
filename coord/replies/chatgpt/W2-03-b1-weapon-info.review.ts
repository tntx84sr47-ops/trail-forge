/* LEAD P0-3 — weapon identity numbers (shared/combat/weapon-info.ts, pure). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MELEE_BARE, MELEE_TOOL, weaponInfo, weaponLine } from '../shared/combat/weapon-info.ts';
import { RANGED } from '../shared/combat/ranged.ts';
import { MELEE_REACH } from '../shared/combat/strike.ts';
import { meleeBaseDamage, meleeRoleOf } from '../shared/combat/weapon-roles.ts';

describe('LEAD P0-3: what the held weapon does', () => {
  it('ranged tools read data/ranged.json; the bow and crossbow exist only in Hardcore', () => {
    const w = weaponInfo('dart_rifle', false)!;
    expect(w).toMatchObject({ kind: 'ranged', hit: RANGED.dart_rifle!.hit, pace: RANGED.dart_rifle!.reload, speed: 26, reach: 35 });
    expect(weaponInfo('lasso', false)!.reach).toBe(5);
    const net = weaponInfo('net_gun', false)!.reach; // C-B3: drag — a thrown net falls short of the 35 m dot
    expect(net).toBeGreaterThan(15);
    expect(net).toBeLessThan(35);
    expect(weaponInfo('bow', false)!.kind).toBe('ranged'); // RANGED-1: blunt arrows in every mode
    expect(weaponInfo('crossbow', false)).toBeNull();
    expect(weaponInfo('axe', true, 1.22)!.hit).toBe(22); // CQ3: grade-scaled (18 × 1.22)
    expect(weaponInfo('bow', true)!.kind).toBe('ranged');
  });
  it('melee only in Hardcore, with the create-game tool damage (checked against the source)', () => {
    expect(weaponInfo('axe', false)).toBeNull();
    expect(weaponInfo('axe', true)).toMatchObject({ kind: 'melee', hit: 18, reach: MELEE_REACH });
    expect(weaponInfo(null, true)!.hit).toBe(MELEE_BARE);
    const src = readFileSync('shared/create-game.ts', 'utf8');
    const fn = src.slice(src.indexOf('function playerMeleeDamage'), src.indexOf('function lootNative'));
    expect(fn).toContain('return meleeBaseDamage(tool);');
    expect(fn).toContain('return MELEE_BARE;');
    for (const [tool, dmg] of Object.entries(MELEE_TOOL)) {
      expect(meleeBaseDamage(tool), tool).toBe(dmg);
      if (weaponInfo(tool, true)?.kind === 'melee') {
        expect(weaponInfo(tool, true)!.hit, tool).toBe(Math.round(dmg * meleeRoleOf(tool).mul));
        expect(weaponInfo(tool, true, 1.22, false), tool).toMatchObject({ hit: MELEE_BARE, reach: MELEE_REACH, pace: 0.6 });
      }
    }
    expect(meleeBaseDamage('constructor')).toBe(MELEE_BARE);
    expect(meleeRoleOf('constructor')).toEqual(meleeRoleOf(null));
  });
  it('RU / EN lines: gentle worlds say calm, Hardcore says damage; RU decimals with a comma', () => {
    expect(weaponLine('Духовая трубка', weaponInfo('dart_rifle', false)!, true, false)).toBe('Духовая трубка · успокоение 30 · 35 м · 26 м/с · перезарядка 1,2 с');
    expect(weaponLine('Sling', weaponInfo('sling', true)!, false, true)).toBe('Sling · damage 20 · 35 m · 26 m/s · draw 0.4 s · reload 1 s');
    expect(weaponLine('Axe', weaponInfo('axe', true)!, false, true)).toBe('Axe · damage 18 · 2.6 m · pace 0.6 s');
  });
});

import { firstFightHint } from '../shared/combat/weapon-info.ts';
describe('LEAD P0-3: first-fight hint', () => {
  it('Family / Classic explain calming (no fighting words); Hardcore explains Strike / Fire / the ground circle; RU and EN', () => {
    for (const ru of [true, false]) {
      expect(firstFightHint(ru, true)).not.toMatch(/убе|удар|бой|kill|fight|strike|damage/i);
      expect(firstFightHint(ru, true)).toMatch(ru ? /успокаивают/ : /calms/);
      expect(firstFightHint(ru, false)).toMatch(ru ? /«Удар».*«Огонь».*Круг/ : /Strike.*Fire.*circle/);
    }
    expect(firstFightHint(false, true)).not.toMatch(/[А-Яа-я]/);
  });
});
