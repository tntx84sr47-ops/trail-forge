/* LEAD P0-4 — ranged use time from data/ranged.json, enforced in shared logic (shared/combat/ranged.ts). */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { RANGED, rangedGate, rangedSpeed } from '../shared/combat/ranged.ts';
import { HIT_AMOUNT } from '../shared/combat/bosses.ts';
import type { InvStack } from '../shared/types.ts';

function armed(tool: 'dart_rifle' | 'net_gun' | 'sling', family = false) {
  const g = createGame({ seed: 7 });
  g.command({ type: 'setFamily', on: family });
  if (!family) g.state.parental.hardcoreUnlocked = true;
  if (!g.state.inventory.some((r) => r.id === tool)) g.state.inventory.push({ id: tool, qty: 1 } as InvStack);
  g.command({ type: 'setHotbarItem', slot: 2, itemId: tool });
  g.command({ type: 'hotbar', slot: 2 });
  g.state.player.pitch = 0.1;
  g.drainEvents();
  const shots = () => g.state.projectiles.length;
  const fx = () => g.drainEvents().filter((e) => e.type === 'fx' && String((e as { name: string }).name).startsWith('ranged:')).map((e) => (e as { name: string }).name);
  return { g, shots, fx };
}

describe('LEAD P0-4: ranged weapons have a use time', () => {
  it('every weapon has draw / reload / speed / hit; hits match the boss rules; old launch speeds kept', () => {
    for (const [id, s] of Object.entries(RANGED)) {
      expect(s.reload, id).toBeGreaterThan(0);
      expect(s.draw, id).toBeGreaterThanOrEqual(0);
      expect(s.hit, id).toBe(HIT_AMOUNT[(id === 'dart_rifle' ? 'dart' : id === 'net_gun' ? 'net' : id) as keyof typeof HIT_AMOUNT]);
    }
    expect(rangedSpeed('net_gun')).toBe(18);
    expect(rangedSpeed('dart_rifle')).toBe(26);
    expect(rangedSpeed('sling')).toBe(26);
    expect(Object.keys(RANGED)).not.toContain('gun'); // no firearms anywhere
  });

  it('the blowpipe: a second shot during the reload throws nothing; after the reload it throws again', () => {
    const { g, shots, fx } = armed('dart_rifle', true);
    g.command({ type: 'fire' });
    expect(shots()).toBe(1);
    expect(rangedGate(g.state, 'dart_rifle').reload).toBe(0);
    g.command({ type: 'fire' });
    expect(shots()).toBe(1);
    expect(fx()).toContain('ranged:reload');
    g.tick(RANGED.dart_rifle!.reload / 2);
    expect(rangedGate(g.state, 'dart_rifle').reload).toBeCloseTo(0.5, 1);
    g.tick(RANGED.dart_rifle!.reload / 2 + 0.05);
    g.command({ type: 'fire' });
    expect(g.drainEvents().some((e) => e.type === 'fx' && (e as { name: string }).name === 'throw')).toBe(true);
  });

  it('the net reloads longer than the blowpipe (rate differs per weapon)', () => {
    expect(RANGED.net_gun!.reload).toBeGreaterThan(RANGED.dart_rifle!.reload);
    const { g, fx } = armed('net_gun', true);
    const throws = () => g.drainEvents().filter((e) => e.type === 'fx' && (e as { name: string }).name === 'throw').length;
    g.command({ type: 'fire' });
    expect(throws()).toBe(1);
    g.tick(RANGED.dart_rifle!.reload + 0.05); // the blowpipe would be ready by now, the net is not
    g.command({ type: 'fire' });
    const ev = g.drainEvents();
    expect(ev.some((e) => e.type === 'fx' && (e as { name: string }).name === 'throw')).toBe(false);
    expect(ev.some((e) => e.type === 'fx' && (e as { name: string }).name === 'ranged:reload')).toBe(true);
    g.tick(RANGED.net_gun!.reload);
    g.command({ type: 'fire' });
    expect(throws()).toBe(1);
    fx();
  });

  it('the sling must be drawn: Fire right after Aim throws nothing, after the draw it throws', () => {
    const { g, fx } = armed('sling');
    g.command({ type: 'aim', on: true });
    expect(g.state.player.aiming).toBe(true);
    g.command({ type: 'fire' });
    expect(fx()).toContain('ranged:draw');
    expect(g.state.projectiles.length).toBe(0);
    g.tick(RANGED.sling!.draw + 0.05);
    expect(rangedGate(g.state, 'sling').draw).toBe(1);
    g.command({ type: 'fire' });
    expect(g.state.projectiles.some((p) => p.sling)).toBe(true);
  });

});
