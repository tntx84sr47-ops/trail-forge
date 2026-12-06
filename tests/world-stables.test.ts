/**
 * WORLD WQ3 H1b — village stables (shared/world/stables.ts): two stables are placed once on dry, flat ground just
 * outside a village's building ring; at the gate 'action' leads your own horse in (fee to the village, a free stall) and
 * out again; while stabled it stays in its stall and is looked after (food from the village stock while there is any);
 * a full stable, someone else's horse, a mounted rider and an empty purse are refused with a toast; whistling the horse
 * away ends its stay; all of it survives save/load.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { DAY_SEC } from '../shared/building.ts';
import { STABLE, stableGate, stables, stallPos, stabledHorses } from '../shared/world/stables.ts';

type G = ReturnType<typeof createGame>;
const tick = (g: G, sec: number, dt = 0.05) => {
  for (let t = 0; t < sec; t += dt) g.tick(dt);
};
const toasts = (g: G) => g.drainEvents().flatMap((e) => (e.type === "toast" ? [e.key] : []));

function setup(seed = 5, worldV: 1 | 2 = 1) {
  const g = createGame({ seed, worldV, mapId: 'moontrail' } as never);
  tick(g, 0.5);
  const st = stables(g.state);
  const s = st[0]!;
  const own = g.state.horses.find((h) => h.tamed)!;
  const gate = stableGate(s);
  return { g, st, s, own, gate };
}
function standAtGate(g: G, gate: { x: number; z: number }) {
  g.state.player.position.x = gate.x;
  g.state.player.position.z = gate.z;
}
function horseBeside(g: G, h: { x: number; z: number; mounted: boolean }, gate: { x: number; z: number }) {
  h.x = gate.x + 2;
  h.z = gate.z + 1;
  h.mounted = false;
  g.state.player.mounted = false;
}

describe('WQ3 H1b stables', () => {
  for (const worldV of [1, 2] as const) {
    it(`v${worldV}: two stables, at Meadow and Ridge, on dry flat ground outside the village buildings`, () => {
      const { g, st } = setup(5, worldV);
      expect(st.map((s) => s.villageId)).toEqual(['meadow', 'ridge']);
      const wl = g.waterLevel;
      for (const s of st) {
        const v = g.state.villages.find((q) => q.id === s.villageId)!;
        for (const b of v.buildings) expect(Math.hypot(b.x - s.x, b.z - s.z), `${s.id} clear of ${b.type}`).toBeGreaterThan(STABLE.w / 2 + 4.9);
        let lo = Infinity, hi = -Infinity;
        for (const [dx, dz] of [[0, 0], [4, 3], [-4, -3], [4, -3], [-4, 3]]) {
          const y = g.heightAt(s.x + dx!, s.z + dz!);
          lo = Math.min(lo, y);
          hi = Math.max(hi, y);
        }
        expect(lo, `${s.id} dry`).toBeGreaterThan(wl + 0.5);
        expect(hi - lo, `${s.id} fairly flat`).toBeLessThan(3);
        expect(s.cap).toBe(s.villageId === 'meadow' ? 4 : 3);
      }
    });
  }

  it('leads your horse in for a fee to the village; it is looked after; then out again', () => {
    const { g, s, own, gate } = setup();
    const v = g.state.villages.find((q) => q.id === s.villageId)!;
    g.state.coins = 20;
    const vc = v.stock.coins;
    standAtGate(g, gate);
    horseBeside(g, own, gate);
    toasts(g);
    g.command({ type: 'action' });
    expect(toasts(g)).toContain('toast.stable_in');
    const id = g.state.horseLife!.ids[own.id]!;
    expect(id.stable).toBe(s.id);
    expect(g.state.coins).toBe(20 - STABLE.fee);
    expect(v.stock.coins).toBe(vc + STABLE.fee);
    const p = stallPos(s, 0);
    expect(Math.hypot(own.x - p.x, own.z - p.z)).toBeLessThan(0.01);
    // looked after: low care and hunger come back over a game day; the village pays about one food
    id.care = { water: 5, groom: 5, rest: 5 };
    own.hunger = 10;
    v.stock.food = 10;
    const fed0 = s.fed ?? 0;
    g.state.player.position.x = gate.x + 30; // the player walks off: the horse stays
    for (let t = 0; t < DAY_SEC; t += 0.5) g.tick(0.5);
    expect(Math.hypot(own.x - p.x, own.z - p.z), 'still in its stall').toBeLessThan(0.01);
    expect(id.care.water).toBe(100);
    expect(id.care.groom).toBeGreaterThan(90);
    expect(id.care.rest).toBeGreaterThan(90);
    expect(own.hunger).toBeGreaterThan(80);
    expect((s.fed ?? 0) - fed0, 'about one unit of village food').toBeGreaterThanOrEqual(1);
    expect((s.fed ?? 0) - fed0).toBeLessThanOrEqual(2);
    // out again
    standAtGate(g, gate);
    toasts(g);
    g.command({ type: 'action' });
    expect(toasts(g)).toContain('toast.stable_out');
    expect(id.stable).toBeNull();
    expect(own.follow).toBe('follow');
  });

  it('a village without food cannot feed it, but water, grooming and rest still come back; the horse is never lost', () => {
    const { g, s, own, gate } = setup();
    const v = g.state.villages.find((q) => q.id === s.villageId)!;
    g.state.coins = 20;
    standAtGate(g, gate);
    horseBeside(g, own, gate);
    g.command({ type: 'action' });
    const id = g.state.horseLife!.ids[own.id]!;
    id.care = { water: 5, groom: 5, rest: 5 };
    own.hunger = 10;
    const n = g.state.horses.length;
    for (let t = 0; t < DAY_SEC; t += 0.5) {
      v.stock.food = 0;
      g.tick(0.5);
    }
    expect(id.care.water).toBe(100);
    expect(own.hunger ?? 0).toBeLessThan(25);
    expect(id.stable).toBe(s.id);
    expect(g.state.horses.length).toBe(n);
  });

  it('refuses: no money, mounted, full, and someone else’s horse (which you cannot take out)', () => {
    const { g, s, own, gate } = setup();
    standAtGate(g, gate);
    horseBeside(g, own, gate);
    g.state.coins = 1;
    toasts(g);
    g.command({ type: 'action' });
    expect(toasts(g)).toContain('toast.stable_fee');
    g.state.coins = 50;
    own.mounted = true;
    g.state.player.mounted = true;
    g.command({ type: 'action' });
    expect(toasts(g)).toContain('toast.stable_dismount');
    own.mounted = false;
    g.state.player.mounted = false;
    // fill the stable with someone else's horses
    const ids = g.state.horseLife!.ids;
    const others = g.state.horses.filter((h) => !h.tamed).slice(0, s.cap);
    for (const h of others) {
      const p = stallPos(s, others.indexOf(h));
      h.x = p.x;
      h.z = p.z;
      h.tamed = true;
      tick(g, 0.05);
      ids[h.id]!.owner = 'someone-else';
      ids[h.id]!.stable = s.id;
    }
    while (stabledHorses(g.state, s).length < s.cap) {
      const i = stabledHorses(g.state, s).length;
      const h = { ...others[0]!, id: `hx${i}`, ...stallPos(s, i) };
      g.state.horses.push(h);
      tick(g, 0.05);
      ids[h.id]!.owner = 'someone-else';
      ids[h.id]!.stable = s.id;
    }
    tick(g, 0.1);
    horseBeside(g, own, gate);
    toasts(g);
    g.command({ type: 'action' });
    expect(toasts(g)).toContain('toast.stable_full');
    // no horse of mine here: their horses stay
    own.x = gate.x + 200;
    toasts(g);
    g.command({ type: 'action' });
    expect(toasts(g)).toContain('toast.stable_others');
    expect(stabledHorses(g.state, s).length).toBe(s.cap);
  });

  it('whistled away, the stay ends; stables and stays survive save/load', async () => {
    const { serializeState, applySaveBlob, decodeSaveCode } = await import('../shared/save.ts');
    const { g, s, own, gate } = setup();
    g.state.coins = 20;
    standAtGate(g, gate);
    horseBeside(g, own, gate);
    g.command({ type: 'action' });
    const blob = JSON.parse(decodeSaveCode(serializeState(g.state)));
    const g2 = createGame({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
    applySaveBlob(g2.state, blob);
    expect(stables(g2.state)).toEqual(stables(g.state));
    expect(g2.state.horseLife!.ids[own.id]!.stable).toBe(s.id);
    // whistle: the horse is moved next to the far-away player
    own.x = gate.x + 300;
    tick(g, 0.1);
    expect(g.state.horseLife!.ids[own.id]!.stable).toBeNull();
  });

  it('the village never builds on its stable (10 game days of growth)', () => {
    const { g, st } = setup();
    for (const v of g.state.villages) v.stock = { ...v.stock, wood: 400, stone: 400, fiber: 200, food: 300, tools: 50 };
    for (let t = 0; t < DAY_SEC * 10; t += 0.5) g.tick(0.5);
    for (const s of st) {
      const v = g.state.villages.find((q) => q.id === s.villageId)!;
      for (const b of v.buildings) expect(Math.hypot(b.x - s.x, b.z - s.z), `${b.type} ${b.id}`).toBeGreaterThan(STABLE.w / 2 + 2);
    }
  });
});
