/**
 * ITEMS I-E2 — the stat sheet names the held tool's melee role (COMBAT weapon-roles.ts) in Hardcore only; gentle worlds and
 * ranged weapons have no role line. The role is read from meleeRoleOf, never copied.
 */
import { describe, it, expect } from 'vitest';
import { toolSheet } from '../shared/tool-sheet.ts';
import { meleeRoleOf } from '../shared/combat/weapon-roles.ts';

describe('I-E2 melee role in the tool sheet', () => {
  it('Hardcore: each melee tool carries its COMBAT role', () => {
    for (const [id, role] of [['axe', 'cleave'], ['pick', 'pierce'], ['hammer', 'stun'], ['sickle', 'quick']] as const) {
      const sh = toolSheet(id, { hardcore: true });
      if (!sh.fight) continue; // a tool COMBAT does not list as a weapon has no fight line at all
      expect(sh.role, id).toEqual(meleeRoleOf(id));
      expect(sh.role!.role, id).toBe(role);
    }
    expect(toolSheet('axe', { hardcore: true }).role?.role).toBe('cleave');
  });
  it('gentle worlds: no role (no melee there)', () => {
    for (const id of ['axe', 'pick', 'hammer', 'sickle']) expect(toolSheet(id).role, id).toBeNull();
  });
  it('ranged weapons have no melee role', () => {
    expect(toolSheet('bow', { hardcore: true }).role).toBeNull();
  });
});
