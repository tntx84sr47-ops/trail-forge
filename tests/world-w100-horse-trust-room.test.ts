/**
 * WORLD W100 HORSE-TRUST-ROOM (S-cb09ee2) — in a room every online member earns a wild horse's trust by calm
 * presence, not only the host: the child crouching next to a horse wins it while the host is far away, the horse
 * becomes hers and her toasts carry her pid; an offline member counts for nothing; a member galloping in scares it.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { horseIdentity } from '../shared/world/horse-life.ts';
import { horseTrust, trustMembers } from '../shared/world/horse-trust.ts';

type G = ReturnType<typeof createGame>;

function room() {
  const g = createGame({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
  g.tick(0.1);
  expect(g.addPlayer('kid', { profile: 'child', char: 'jacqueline' } as never)).toBe(true);
  g.tick(0.1);
  const h = g.state.horses.find((q) => !q.tamed)!;
  (horseIdentity(g.state, h) as { temper: string }).temper = 'calm';
  for (const q of g.state.horses) if (q !== h && !q.tamed) { q.x += 500; q.z += 500; }
  for (const q of g.state.horses) q.mounted = false;
  // host far away, the child 5 m from the horse
  const host = g.state.player;
  host.mounted = false;
  host.position.x = h.x + 200;
  host.position.z = h.z + 200;
  const kid = g.state.slices.kid!.player;
  kid.mounted = false;
  kid.position.x = h.x + 5;
  kid.position.z = h.z;
  g.drainEvents();
  return { g, h, kid };
}
function hold(g: G, h: { x: number; z: number }, kid: { position: { x: number; z: number } }, sec: number, dt = 0.1) {
  const x = h.x, z = h.z, kx = kid.position.x, kz = kid.position.z;
  for (let t = 0; t < sec; t += dt) {
    h.x = x; h.z = z;
    const k = (g.state.slices.kid?.player ?? kid).position;
    k.x = kx; k.z = kz;
    g.tick(dt);
  }
}

describe('W100 horse trust in a room', () => {
  it('the child, not the host, crouches by a wild horse and wins it: hers, toasts to her', () => {
    const { g, h, kid } = room();
    expect(trustMembers(g.state).map((m) => m.id)).toContain('kid');
    g.command({ type: 'crouch', on: true }, 'kid');
    expect(g.state.slices.kid!.player.crouching).toBe(true);
    hold(g, h, kid, 10);
    const t10 = horseTrust(g.state, h);
    expect(t10).toBeGreaterThan(30);
    hold(g, h, kid, 20);
    expect(h.tamed).toBe(true);
    expect(horseIdentity(g.state, h).owner).toBe('kid');
    const ev = g.drainEvents().filter((e) => e.type === 'toast' && /horse_trust/.test((e as { key: string }).key));
    expect(ev.some((e) => (e as { key: string }).key === 'toast.horse_trust_won' && e.pid === 'kid')).toBe(true);
    expect(ev.every((e) => e.pid === 'kid')).toBe(true);
  });

  it('an offline member counts for nothing', () => {
    const { g, h, kid } = room();
    g.command({ type: 'crouch', on: true }, 'kid');
    g.setOnline('kid', false);
    hold(g, h, kid, 10);
    expect(horseTrust(g.state, h)).toBe(0);
  });

  it('a member riding up scares it: trust drops', () => {
    const { g, h, kid } = room();
    g.command({ type: 'crouch', on: true }, 'kid');
    hold(g, h, kid, 8);
    const before = horseTrust(g.state, h);
    expect(before).toBeGreaterThan(20);
    g.state.slices.kid!.player.mounted = true;
    hold(g, h, kid, 1);
    expect(horseTrust(g.state, h)).toBeLessThan(before - 8);
  });
});
