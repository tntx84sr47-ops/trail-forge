/**
 * G150: ArcheAge-like horse — summon, follow, dash, dismiss.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { AA_HORSE, aaRideMul, canHorseDash, ensureHorseAa, horseLivingMul } from '../shared/horse-aa.ts';

describe('G150 ArcheAge horse', () => {
  it('follow mode walks the horse toward the player; stay does not', () => {
    const g = createGame({ seed: 21 });
    const h = g.state.horses.find((x) => x.tamed)!;
    ensureHorseAa(h);
    h.follow = 'follow';
    h.summoned = true;
    h.mounted = false;
    g.state.player.mounted = false;
    h.x = g.state.player.position.x + 20;
    h.z = g.state.player.position.z;
    h.y = g.heightAt(h.x, h.z);
    const x0 = h.x;
    for (let i = 0; i < 40; i++) g.tick(0.05);
    expect(h.x).toBeLessThan(x0 - 1);

    h.follow = 'stay';
    const x1 = h.x;
    for (let i = 0; i < 20; i++) g.tick(0.05);
    expect(Math.abs(h.x - x1)).toBeLessThan(0.05);
  });

  it('dash boosts ride mul then cools down; pack blocks dash', () => {
    const g = createGame({ seed: 22 });
    const h = g.state.horses.find((x) => x.tamed)!;
    ensureHorseAa(h);
    // G168 living mul: fill vitals so the Dash mul assertion is not starved
    h.hunger = h.maxHunger!;
    h.stamina = h.maxStamina!;
    g.state.player.position.x = h.x;
    g.state.player.position.z = h.z;
    g.command({ type: 'mount' });
    expect(g.state.player.mounted).toBe(true);
    const base = aaRideMul(g.state);
    expect(base).toBeCloseTo(AA_HORSE.rideMul, 5);
    expect(canHorseDash(g.state).ok).toBe(true);
    g.command({ type: 'horseDash' });
    expect(h.dashT).toBeGreaterThan(4);
    // Dash spends stamina up front → living mul dips; still get the Dash boost
    expect(aaRideMul(g.state)).toBeCloseTo(
      AA_HORSE.rideMul * AA_HORSE.dashMul * horseLivingMul(h),
      5,
    );
    expect(canHorseDash(g.state).ok).toBe(false);
  });

  it('dismiss hides horse; summon brings it back beside the player', () => {
    const g = createGame({ seed: 23 });
    const h = g.state.horses.find((x) => x.tamed)!;
    g.command({ type: 'horseDismiss' });
    expect(h.summoned).toBe(false);
    g.command({ type: 'callHorse' });
    expect(h.summoned).toBe(true);
    expect(Math.hypot(h.x - g.state.player.position.x, h.z - g.state.player.position.z)).toBeLessThan(4);
  });
});
