/**
 * WORLD WQ4 A8 — the traveller was right: a rumoured place the family then finds (walks up to it) turns rumour:<id>
 * into heard:<id> with one toast; the map's '?' goes (no rumour: key left); unfound rumours stay; old saves without
 * rumours are untouched.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { WORLD_MAP } from '../shared/world/map-data.ts';

describe('WQ4 A8 rumour kept', () => {
  it('walking up to a rumoured place: rumour → heard, one toast; others stay', () => {
    const g = createGame({ seed: 42, mapId: 'moontrail', worldV: 2 } as never);
    const [a, b] = WORLD_MAP.poi.filter((q) => q.kind === 'discovery' && !q.dynamicAnchor && Math.hypot(q.x, q.z) > 150);
    g.state.discovered.push(`rumour:${a!.id}`, `rumour:${b!.id}`);
    const p = g.state.player.position;
    p.x = a!.x;
    p.z = a!.z;
    p.y = g.heightAt(p.x, p.z) + 1;
    const toasts: string[] = [];
    for (let k = 0; k < 90; k++) {
      g.tick(1 / 30);
      for (const e of g.drainEvents?.() ?? []) if (e.type === 'toast') toasts.push(e.key);
    }
    const d = g.state.discovered;
    expect(d).toContain(`poi:${a!.id}`);
    expect(d).toContain(`heard:${a!.id}`);
    expect(d).not.toContain(`rumour:${a!.id}`);
    expect(d).toContain(`rumour:${b!.id}`);
    expect(toasts.filter((k) => k === 'toast.rumour_kept')).toHaveLength(1);
  });

  it('no rumours: discovered unchanged by the check', () => {
    const g = createGame({ seed: 42, mapId: 'moontrail', worldV: 2 } as never);
    const before = JSON.stringify(g.state.discovered);
    for (let k = 0; k < 40; k++) g.tick(1 / 30);
    expect(g.state.discovered.some((x) => x.startsWith('heard:') || x.startsWith('rumour:'))).toBe(false);
    expect(JSON.parse(before).every((x: string) => g.state.discovered.includes(x))).toBe(true);
  });
});
