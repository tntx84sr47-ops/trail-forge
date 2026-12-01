import { describe, it, expect } from 'vitest';
import {
  createGame,
  itemQty,
  jacquelinePresenceKind,
  jacquelineOfflineSleep,
} from '../shared/index.ts';

describe('A2 Jacqueline presence + offline invulnerability', () => {
  it('presence marker class: AI badge, online green, offline gray', () => {
    const g = createGame({ seed: 2 });
    const jac = g.state.companions.jacqueline;
    expect(jacquelinePresenceKind(jac, 'hero')).toBe('badge');

    g.command({ type: 'claimJacqueline' });
    expect(g.state.player.id).toBe('jacqueline');
    expect(jacquelinePresenceKind(jac, g.state.player.id)).toBe('hidden');
    g.command({ type: 'setCharacter', id: 'hero' });
    expect(jac.online).toBe(false);
    expect(jacquelinePresenceKind(jac, 'hero')).toBe('offline');
    expect(jacquelineOfflineSleep(jac)).toBe(true);

    g.command({ type: 'setCharacter', id: 'jacqueline' });
    expect(jac.online).toBe(true);
    expect(jacquelinePresenceKind(jac, 'hero')).toBe('online');
  });

  it('offline sleep: damage and attack do not reduce HP or steal loot / base', () => {
    const g = createGame({ seed: 17 });
    g.command({ type: 'claimJacqueline' });
    g.command({ type: 'setCharacter', id: 'hero' });
    const jac = g.state.companions.jacqueline;
    expect(jac.invulnerable).toBe(true);
    expect(jac.anim).toBe('sleep');

    const hp0 = jac.hp;
    const wood0 = itemQty(g.state.inventory, 'wood');
    g.state.ward.on = true;

    g.command({ type: 'damage', target: 'jacqueline', amount: 40 });
    g.command({ type: 'attack', target: 'jacqueline' });

    expect(jac.hp).toBe(hp0);
    expect(itemQty(g.state.inventory, 'wood')).toBe(wood0);
    expect(g.state.ward.on).toBe(true);
  });

  it('vulnerable parked body (invuln off) can take damage', () => {
    const g = createGame({ seed: 21 });
    g.command({ type: 'claimJacqueline' });
    g.command({ type: 'setCharacter', id: 'hero' });
    const jac = g.state.companions.jacqueline;
    jac.invulnerable = false;
    const hp0 = jac.hp;
    g.command({ type: 'damage', target: 'jacqueline', amount: 25 });
    expect(jac.hp).toBeLessThan(hp0);
  });
});