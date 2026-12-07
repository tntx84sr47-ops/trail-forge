/**
 * WORLD WQ3 H6c — horseshoes (shared/world/horse-care.ts op 'shoe'): with 4 `horseshoe` items you shoe your own horse
 * in its stable or where it is tied at a hitching rail — the 4 shoes are used up, hooves go back to 100, and for
 * HCARE.shoeKm km they wear at HCARE.shodWear (slower than bare); the shoes then wear out. Too few shoes, not your horse
 * or not at its stable / rail are refused and nothing is taken; shoe life is saved.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { applySaveBlob, decodeSaveCode, serializeState } from '../shared/save.ts';
import { plainTotal } from '../shared/inventory.ts';
import { horseIdentity } from '../shared/world/horse-life.ts';
import { HCARE, HORSESHOE, hoofOf, shodKm } from '../shared/world/horse-care.ts';
import { rails } from '../shared/world/horse-hitch.ts';
import { stableGate, stables, stallPos } from '../shared/world/stables.ts';

type G = ReturnType<typeof createGame>;
const toasts = (g: G) => g.drainEvents().flatMap((e) => (e.type === 'toast' ? [e.key] : []));

function setup() {
  const g = createGame({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
  g.tick(0.1);
  const s = stables(g.state)[0]!;
  const me = g.state.activeId;
  const h = g.state.horses.find((q) => !q.tamed)!;
  h.tamed = true;
  const sp = stallPos(s, 0);
  h.x = sp.x;
  h.z = sp.z;
  Object.assign(horseIdentity(g.state, h), { owner: me, herd: null, born: -60, stable: s.id });
  const gt = stableGate(s);
  g.state.player.position.x = gt.x;
  g.state.player.position.z = gt.z;
  g.tick(0.1);
  toasts(g);
  return { g, h, s };
}

/** Ride `h` straight for `km` (real steps). */
function ride(g: G, h: ReturnType<typeof setup>['h'], km: number) {
  horseIdentity(g.state, h).stable = null;
  h.mounted = true;
  for (let i = 0; i < Math.ceil((km * 1000) / 5); i++) {
    h.x += 5;
    g.tick(0.5);
  }
  h.mounted = false;
}

describe('WQ3 H6c horseshoes', () => {
  it('in the stable: 4 shoes used up, hooves 100, then they wear slower until the shoes are gone', () => {
    const { g, h } = setup();
    (g.state.horseLife!.hoof ??= {})[h.id] = 40;
    expect(g.command({ type: 'horseCare', horse: h.id, op: 'shoe' })).toBe(false);
    expect(toasts(g)).toContain('toast.hcare_shoe_need');
    g.state.inventory.push({ id: HORSESHOE, qty: 5 } as never);
    expect(g.command({ type: 'horseCare', horse: h.id, op: 'shoe' })).toBe(true);
    expect(toasts(g)).toContain('toast.hcare_shod');
    expect(plainTotal(g.state.inventory, HORSESHOE)).toBe(1);
    expect(hoofOf(g.state, h.id)).toBe(100);
    expect(shodKm(g.state, h.id)).toBe(HCARE.shoeKm);
    // 4 km shod: wear × shodWear
    ride(g, h, 4);
    const wearShod = 100 - hoofOf(g.state, h.id);
    expect(wearShod).toBeGreaterThan(0);
    expect(wearShod).toBeLessThan(HCARE.hoofPerKm * 4 * HCARE.shodWear * 1.2);
    expect(shodKm(g.state, h.id)).toBeLessThan(HCARE.shoeKm - 3.5);
    // the save keeps the shoe life
    const g2 = createGame({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
    applySaveBlob(g2.state, JSON.parse(decodeSaveCode(serializeState(g.state))));
    expect(shodKm(g2.state, h.id)).toBeCloseTo(shodKm(g.state, h.id), 3);
    // worn-out shoes: bare wear again
    g.state.horseLife!.shod![h.id] = 0.5;
    ride(g, h, 2);
    expect(shodKm(g.state, h.id)).toBe(0);
    const before = hoofOf(g.state, h.id);
    ride(g, h, 2);
    expect(before - hoofOf(g.state, h.id)).toBeGreaterThan(HCARE.hoofPerKm * 2 * 0.8);
  });

  it('tied at a hitching rail works too; elsewhere or not your horse: refused, nothing taken', () => {
    const { g, h } = setup();
    g.state.inventory.push({ id: HORSESHOE, qty: 8 } as never);
    // out of the stable, standing in a field: refused
    horseIdentity(g.state, h).stable = null;
    const p = g.state.player.position;
    p.x += 70;
    h.x = p.x + 1;
    h.z = p.z;
    expect(g.command({ type: 'horseCare', horse: h.id, op: 'shoe' })).toBe(false);
    expect(toasts(g)).toContain('toast.hcare_shoe_where');
    expect(plainTotal(g.state.inventory, HORSESHOE)).toBe(8);
    // tie it at the camp rail, then shoe it there
    const camp = rails(g.state).find((r) => r.id === 'rail:camp')!;
    p.x = camp.x;
    p.z = camp.z + 1;
    h.x = p.x + 1;
    h.z = p.z + 1;
    expect(g.command({ type: 'horseHitch', horse: h.id, on: true })).toBe(true);
    // not yours: refused
    horseIdentity(g.state, h).owner = 'someone-else';
    expect(g.command({ type: 'horseCare', horse: h.id, op: 'shoe' })).toBe(false);
    horseIdentity(g.state, h).owner = g.state.activeId;
    expect(g.command({ type: 'horseCare', horse: h.id, op: 'shoe' })).toBe(true);
    expect(plainTotal(g.state.inventory, HORSESHOE)).toBe(4);
  });
});
