/**
 * G147: mount only when next to the horse; no 160 m teleport; dismount clears ride.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';

function nearHorse() {
  const g = createGame({ seed: 17 });
  const s = g.state;
  const h = s.horses[0]!;
  h.tamed = true;
  h.mounted = false;
  s.player.position.x = h.x;
  s.player.position.z = h.z;
  s.player.mounted = false;
  return { g, s, h };
}

describe('G147 mount distance + dismount', () => {
  it('refuses mount when the horse is far (no teleport)', () => {
    const { g, s, h } = nearHorse();
    h.x = s.player.position.x + 50;
    h.z = s.player.position.z;
    h.y = g.heightAt(h.x, h.z);
    const hx = h.x;
    const hz = h.z;
    g.command({ type: 'mount' });
    expect(s.player.mounted).toBe(false);
    expect(h.mounted).toBe(false);
    expect(h.x).toBe(hx);
    expect(h.z).toBe(hz);
    expect(g.drainEvents().some((e) => e.type === 'toast' && e.key === 'toast.horse_far')).toBe(true);
  });

  it('mounts when within 4 m and dismounts cleanly', () => {
    const { g, s, h } = nearHorse();
    h.x = s.player.position.x + 2;
    h.z = s.player.position.z + 1;
    h.y = g.heightAt(h.x, h.z);
    g.command({ type: 'mount' });
    expect(s.player.mounted).toBe(true);
    expect(h.mounted).toBe(true);
    g.command({ type: 'dismount' });
    expect(s.player.mounted).toBe(false);
    expect(h.mounted).toBe(false);
  });

  it('dismount finds the ridden horse even if it is not horses[0]', () => {
    const { g, s } = nearHorse();
    const wild = s.horses[1]!;
    const ride = s.horses[2] ?? s.horses[0]!;
    ride.tamed = true;
    ride.mounted = false;
    s.player.position.x = ride.x;
    s.player.position.z = ride.z;
    // put an untamed horse first
    s.horses = [wild, ride, ...s.horses.filter((x) => x !== wild && x !== ride)];
    g.command({ type: 'mount' });
    expect(s.player.mounted).toBe(true);
    expect(ride.mounted).toBe(true);
    // shuffle so ridden is not [0]
    const ridden = s.horses.find((x) => x.mounted)!;
    s.horses = s.horses.filter((x) => x !== ridden);
    s.horses.push(ridden);
    g.command({ type: 'dismount' });
    expect(s.player.mounted).toBe(false);
    expect(ridden.mounted).toBe(false);
  });
});

  it('callHorse brings a far horse within Ride range', () => {
    const { g, s, h } = nearHorse();
    h.x = s.player.position.x + 40;
    h.z = s.player.position.z;
    h.y = g.heightAt(h.x, h.z);
    g.command({ type: 'callHorse' });
    expect(Math.hypot(h.x - s.player.position.x, h.z - s.player.position.z)).toBeLessThan(4);
    g.command({ type: 'mount' });
    expect(s.player.mounted).toBe(true);
  });

