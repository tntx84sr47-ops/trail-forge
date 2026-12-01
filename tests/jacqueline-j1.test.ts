import { describe, it, expect } from 'vitest';
import { createGame, itemQty } from '../shared/index.ts';

describe('J1–J3 Jacqueline companion', () => {
  it('spawns as AI companion beside hero on new game', () => {
    const g = createGame({ seed: 7, mapId: 'moontrail' });
    const jac = g.state.companions.jacqueline;
    expect(jac.controller).toBe('ai');
    expect(jac.firstLoginAt).toBeNull();
    const d = Math.hypot(jac.x - g.state.player.position.x, jac.z - g.state.player.position.z);
    expect(d).toBeLessThan(12);
    expect(g.state.player.id).toBe('hero');
  });

  it('follows hero and soft-teleports if farther than 30 m', () => {
    const g = createGame({ seed: 11 });
    const jac = g.state.companions.jacqueline;
    expect(jac.controller).toBe('ai');
    // Sprint away
    g.state.player.position.x += 80;
    g.state.player.position.z += 40;
    g.state.player.sprinting = true;
    for (let i = 0; i < 40; i++) g.tick(0.05);
    const d = Math.hypot(jac.x - g.state.player.position.x, jac.z - g.state.player.position.z);
    expect(d).toBeLessThanOrEqual(30);
  });

  it('Come / Stay order sticks while AI', () => {
    const g = createGame({ seed: 3 });
    g.command({ type: 'jacquelineOrder', mode: 'wait' });
    expect(g.state.companions.jacqueline.mode).toBe('wait');
    const x0 = g.state.companions.jacqueline.x;
    const z0 = g.state.companions.jacqueline.z;
    g.state.player.position.x += 8;
    for (let i = 0; i < 20; i++) g.tick(0.05);
    // Waiting: should not chase into the 2–4 m ring (still may soft-TP only >30)
    expect(Math.hypot(g.state.companions.jacqueline.x - x0, g.state.companions.jacqueline.z - z0)).toBeLessThan(1.5);
    g.command({ type: 'jacquelineOrder', mode: 'follow' });
    expect(g.state.companions.jacqueline.mode).toBe('follow');
  });

  it('ai→player claim happens once and forever', () => {
    const g = createGame({ seed: 19 });
    expect(g.state.companions.jacqueline.firstLoginAt).toBeNull();
    g.command({ type: 'claimJacqueline' });
    const jac = g.state.companions.jacqueline;
    expect(jac.controller).toBe('player');
    expect(jac.firstLoginAt).toBeTypeOf('number');
    expect(g.state.player.id).toBe('jacqueline');
    expect(g.state.parental.profile).toBe('child');
    expect(g.state.familyMode).toBe(true);
    expect(g.state.parental.hardcoreUnlocked).toBe(false);
    expect(itemQty(g.state.inventory, 'wood')).toBeGreaterThanOrEqual(24); // start + starter kit

    const firstAt = jac.firstLoginAt;
    g.command({ type: 'claimJacqueline' });
    expect(g.state.companions.jacqueline.firstLoginAt).toBe(firstAt);
    expect(g.state.companions.jacqueline.controller).toBe('player');
  });

  it('after first login, switching to hero parks her offline & invulnerable', () => {
    const g = createGame({ seed: 23 });
    g.command({ type: 'claimJacqueline' });
    const parkedX = g.state.player.position.x;
    const parkedZ = g.state.player.position.z;
    g.command({ type: 'setCharacter', id: 'hero' });
    const jac = g.state.companions.jacqueline;
    expect(g.state.player.id).toBe('hero');
    expect(jac.controller).toBe('player');
    expect(jac.online).toBe(false);
    expect(jac.invulnerable).toBe(true);
    expect(jac.anim).toBe('sleep');
    expect(Math.hypot(jac.x - parkedX, jac.z - parkedZ)).toBeLessThan(0.5);
  });

  it('child / Jacqueline cannot unlock Hardcore', () => {
    const g = createGame({ seed: 29 });
    g.command({ type: 'setProfile', profile: 'child' });
    g.command({ type: 'setPin', pin: '5555' });
    g.command({ type: 'unlockPin', pin: '5555', action: 'hardcore' });
    expect(g.state.parental.hardcoreUnlocked).toBe(false);

    g.command({ type: 'claimJacqueline' });
    g.command({ type: 'unlockPin', pin: '5555', action: 'hardcore' });
    expect(g.state.parental.hardcoreUnlocked).toBe(false);
  });

  it('Family mode stays on after claim; AI never returns', () => {
    const g = createGame({ seed: 31 });
    // Real first login of the child profile (the old Team-menu quick switch no longer claims)
    g.command({ type: 'claimJacqueline' });
    expect(g.state.companions.jacqueline.controller).toBe('player');
    expect(g.state.familyMode).toBe(true);
    // Even newGame as hero keeps prior claim only if save — fresh newGame resets
    g.command({ type: 'newGame', mapId: 'moontrail', character: 'hero' });
    expect(g.state.companions.jacqueline.controller).toBe('ai');
    expect(g.state.companions.jacqueline.firstLoginAt).toBeNull();
  });
});
