/**
 * WORLD WQ3 H2a — wild horses are won by trust (shared/world/horse-trust.ts): crouching calmly near one raises its
 * trust (faster for calm tempers than shy ones), standing still counts half, a rider or a sprinter scares it (trust
 * drops), a hand-offered treat once per game day is a big step, full trust makes it your own horse; trust survives
 * save/load.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { applySaveBlob, decodeSaveCode, serializeState } from '../shared/save.ts';
import { horseIdentity } from '../shared/world/horse-life.ts';
import { TRUST, horseTrust } from '../shared/world/horse-trust.ts';

type G = ReturnType<typeof createGame>;
const toasts = (g: G) => g.drainEvents().flatMap((e) => (e.type === 'toast' ? [e.key] : []));

function setup(temper?: string) {
  const g = createGame({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
  g.tick(0.1);
  const h = g.state.horses.find((q) => !q.tamed)!;
  if (temper) (horseIdentity(g.state, h) as { temper: string }).temper = temper;
  // only this wild horse near the player; the others far away
  for (const q of g.state.horses) if (q !== h && !q.tamed) { q.x += 500; q.z += 500; }
  const p = g.state.player.position;
  p.x = h.x + 5;
  p.z = h.z;
  g.state.player.mounted = false;
  for (const q of g.state.horses) q.mounted = false;
  toasts(g);
  return { g, h };
}
/** Hold the horse in place while ticking (wild horses graze around). */
function hold(g: G, h: { x: number; z: number }, sec: number, dt = 0.1) {
  const x = h.x, z = h.z;
  for (let t = 0; t < sec; t += dt) {
    h.x = x; h.z = z;
    g.tick(dt);
  }
}

describe('WQ3 H2a horse trust', () => {
  it('crouching near a calm horse wins it; progress toasts on the way; it becomes yours', () => {
    const { g, h } = setup('calm');
    g.command({ type: 'crouch', on: true });
    hold(g, h, 10);
    const t10 = horseTrust(g.state, h);
    expect(t10).toBeGreaterThan(30);
    expect(t10).toBeLessThan(50);
    hold(g, h, 20);
    expect(h.tamed).toBe(true);
    expect(horseIdentity(g.state, h).owner).toBe(g.state.activeId);
    const ks = toasts(g);
    expect(ks).toContain('toast.horse_trust');
    expect(ks).toContain('toast.horse_trust_won');
  });

  it('a shy horse warms slower than a calm one; standing still counts about half', () => {
    const a = setup('shy');
    a.g.command({ type: 'crouch', on: true });
    hold(a.g, a.h, 10);
    const shy = horseTrust(a.g.state, a.h);
    const b = setup('calm');
    hold(b.g, b.h, 10);
    const stand = horseTrust(b.g.state, b.h);
    expect(shy).toBeGreaterThan(10);
    expect(shy).toBeLessThan(TRUST.perSec.calm * 10 * 0.6);
    expect(stand).toBeGreaterThan(TRUST.perSec.calm * 10 * 0.35);
    expect(stand).toBeLessThan(TRUST.perSec.calm * 10 * 0.65);
  });

  it('riding up scares it: trust drops', () => {
    const { g, h } = setup('calm');
    g.command({ type: 'crouch', on: true });
    hold(g, h, 8);
    const before = horseTrust(g.state, h);
    g.command({ type: 'crouch', on: false });
    g.state.player.mounted = true;
    hold(g, h, 2);
    expect(horseTrust(g.state, h)).toBeLessThan(before - 15);
    expect(h.tamed).toBe(false);
  });

  it('a treat from the hand once a game day; trust is kept in the save', () => {
    const { g, h } = setup('bold');
    g.state.inventory.push({ id: 'hay', qty: 3 } as never);
    const p = g.state.player.position;
    p.x = h.x + 2;
    p.z = h.z;
    g.command({ type: 'action' });
    expect(toasts(g)).toContain('toast.horse_trust_treat');
    const t1 = horseTrust(g.state, h);
    expect(t1).toBeGreaterThanOrEqual(TRUST.treat - 1);
    g.command({ type: 'action' });
    expect(toasts(g)).toContain('toast.horse_trust_full');
    expect(horseTrust(g.state, h)).toBeLessThan(t1 + 5);
    const g2 = createGame({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
    applySaveBlob(g2.state, JSON.parse(decodeSaveCode(serializeState(g.state))));
    const h2 = g2.state.horses.find((q) => q.id === h.id)!;
    expect(horseTrust(g2.state, h2)).toBeCloseTo(horseTrust(g.state, h), 0);
  });
});
