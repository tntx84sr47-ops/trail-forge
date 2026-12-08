// S-03cb5b1: another member's boss pile is drawn dimmer with an owner tag (client/src/combat/pile-owner-rule.ts, pure).
import { describe, it, expect } from 'vitest';
import { foreignOwner, ownerTag } from '../client/src/combat/pile-owner-rule.ts';
import { mayPick } from '../shared/combat/boss-pile.ts';
import { readFileSync } from 'node:fs';

const st = { activeId: 'kid' } as never;
const drop = (own?: string) => ({ id: 'd', item: 'stone', qty: 1, x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 0, t: 1, ...(own ? { own } : {}) }) as never;

describe('S-03cb5b1 foreign boss piles', () => {
  it('foreign = owned by another member, exactly the piles this member may not pick up', () => {
    expect(foreignOwner(st, drop('dad'))).toBe('dad');
    expect(foreignOwner(st, drop('kid'))).toBeNull();
    expect(foreignOwner(st, drop())).toBeNull(); // old owner-less piles: anyone's, look as before
    for (const d of [drop('dad'), drop('kid'), drop()]) expect(foreignOwner(st, d) !== null).toBe(!mayPick(st, d));
  });

  it('tag lines RU / EN, with and without a roster name', () => {
    expect(ownerTag('Viktor', true)).toBe('Добыча: Viktor');
    expect(ownerTag('Viktor', false)).toBe("Viktor's loot");
    expect(ownerTag(null, true)).toBe('Чужая добыча');
    expect(ownerTag(null, false)).toBe("Someone's loot");
  });

  it('the drop renderer calls the hook (marked COMBAT lines) and main binds roster names', () => {
    const drops = readFileSync('client/src/world/drops.ts', 'utf8');
    expect(drops).toMatch(/markPile\(v, d, state\); \/\/ ==== COMBAT ====/);
    expect(drops).toMatch(/unmarkPile\(v\); \/\/ ==== COMBAT ====/);
    expect(readFileSync('client/src/main.ts', 'utf8')).toMatch(/setPileNames\(/);
  });
});
