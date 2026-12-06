import { describe, it, expect } from 'vitest';
import {
  AA_HORSE,
  ensureHorseAa,
  feedHorse,
  horseLivingMul,
  horseTakeDamage,
  canHorseDash,
  startHorseDash,
  tickHorseAa,
} from '../shared/horse-aa.ts';
import { createGame } from '../shared/create-game.ts';

function game() {
  const g = createGame({ seed: 'g168', mapId: 'moontrail' });
  const h = g.state.horses.find((x) => x.tamed)!;
  ensureHorseAa(h);
  h.summoned = true;
  h.mounted = true;
  g.state.player.mounted = true;
  return { g, h };
}

describe('G168 horse hunger/stamina + Hardcore damage', () => {
  it('living mul drops when hungry or exhausted', () => {
    const { h } = game();
    h.hunger = 100;
    h.stamina = 100;
    const full = horseLivingMul(h);
    h.hunger = 0;
    h.stamina = 0;
    expect(horseLivingMul(h)).toBeLessThan(full);
    expect(horseLivingMul(h)).toBeCloseTo(0.55, 2);
  });

  it('dash spends stamina; empty stamina blocks dash', () => {
    const { g, h } = game();
    h.stamina = AA_HORSE.staminaDashCost;
    h.dashCd = 0;
    expect(canHorseDash(g.state).ok).toBe(true);
    expect(startHorseDash(g.state)).toBe(true);
    expect(h.stamina).toBe(0);
    h.dashCd = 0;
    h.dashT = 0;
    expect(canHorseDash(g.state).reason).toBe('stamina');
  });

  it('hunger drains while riding; feed restores', () => {
    const { g, h } = game();
    h.hunger = 50;
    tickHorseAa(g.state, 10, () => 0);
    expect(h.hunger!).toBeLessThan(50);
    g.state.inventory.push({ id: 'meat', qty: 2 });
    h.hunger = 10;
    expect(feedHorse(g.state, 'meat').ok).toBe(true);
    expect(h.hunger!).toBeGreaterThan(10);
  });

  it('Family floors horse HP at 1; Hardcore can down and dismount', () => {
    const { g, h } = game();
    h.hp = 20;
    const soft = horseTakeDamage(g.state, 100, false);
    expect(soft.hp).toBe(1);
    expect(soft.downed).toBe(false);
    expect(g.state.player.mounted).toBe(true);
    h.hp = 20;
    const hard = horseTakeDamage(g.state, 100, true);
    expect(hard.hp).toBe(0);
    expect(hard.downed).toBe(true);
    expect(g.state.player.mounted).toBe(false);
  });
});
