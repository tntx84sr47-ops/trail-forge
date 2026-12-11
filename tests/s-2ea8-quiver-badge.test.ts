/* S-2ea8414 — the hotbar ammo count: arrows on the bow, bolts on the crossbow (Hardcore only, where it is offered), stones on
   the sling; nothing where the ammo is free (Family) or for other items; 0 shown (the badge turns red); 99+ above 99. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { GameState } from '../shared/types.ts';
import { quiverCount, quiverText } from '../client/src/combat/quiver-badge.ts';

function game(mode: 'family' | 'classic' | 'hardcore') {
  const g = createGame({ seed: 7 });
  if (mode !== 'family') g.command({ type: 'setFamily', on: false });
  else g.state.familyMode = true;
  if (mode === 'hardcore') {
    g.state.parental.hardcoreUnlocked = true;
    (g.state as GameState & { hardcore?: boolean }).hardcore = true;
  }
  g.state.inventory = g.state.inventory.filter((r) => !['arrow', 'blunt_arrow', 'crossbow_bolt', 'stone'].includes(r.id as string));
  return g.state;
}
const add = (s: GameState, id: string, qty: number) => s.inventory.push({ id, qty } as never);

describe('S-2ea8414 quiver badge', () => {
  it('Classic: blunt arrows on the bow, stones on the sling, no crossbow (not offered)', () => {
    const s = game('classic');
    add(s, 'blunt_arrow', 7);
    add(s, 'arrow', 50); // broadheads are not what a gentle world shoots
    add(s, 'stone', 3);
    add(s, 'crossbow_bolt', 9);
    expect(quiverCount(s, 'bow')).toBe(7);
    expect(quiverCount(s, 'sling')).toBe(3);
    expect(quiverCount(s, 'crossbow')).toBeNull();
    expect(quiverCount(s, 'axe')).toBeNull();
    expect(quiverCount(s, null)).toBeNull();
  });
  it('Hardcore: broadheads and bolts; 0 is shown, not hidden', () => {
    const s = game('hardcore');
    add(s, 'arrow', 12);
    expect(quiverCount(s, 'bow')).toBe(12);
    expect(quiverCount(s, 'crossbow')).toBe(0);
    add(s, 'crossbow_bolt', 4);
    expect(quiverCount(s, 'crossbow')).toBe(4);
    expect(quiverCount(s, 'sling')).toBe(0);
  });
  it('Family: arrows and stones are free — no badge', () => {
    const s = game('family');
    add(s, 'stone', 5);
    add(s, 'blunt_arrow', 5);
    expect(quiverCount(s, 'bow')).toBeNull();
    expect(quiverCount(s, 'sling')).toBeNull();
  });
  it('text caps at 99+', () => {
    expect(quiverText(0)).toBe('0');
    expect(quiverText(99)).toBe('99');
    expect(quiverText(250)).toBe('99+');
  });
});
