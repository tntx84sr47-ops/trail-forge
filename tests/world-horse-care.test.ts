/**
 * WORLD WQ3 H6a — vet and farrier (shared/world/horse-care.ts): riding wears the hooves (not a teleport, not standing);
 * worn hooves shrink the stamina pool; the farrier at the stable where the horse stands puts them back to 100 and the vet
 * heals it, each for a fee to the village; not your horse, not at its stable, nothing to do or too few coins are refused;
 * a stabled horse heals slowly by itself; a hurt horse is not bred; hooves are saved.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { DAY_SEC } from '../shared/building.ts';
import { applySaveBlob, decodeSaveCode, serializeState } from '../shared/save.ts';
import { horseIdentity } from '../shared/world/horse-life.ts';
import { HCARE, hoofOf } from '../shared/world/horse-care.ts';
import { horseStaminaMax } from '../shared/world/horse-train.ts';
import { breedBlock } from '../shared/world/horse-breed.ts';
import { stableGate, stables, stallPos } from '../shared/world/stables.ts';

type G = ReturnType<typeof createGame>;
const toasts = (g: G) => g.drainEvents().flatMap((e) => (e.type === 'toast' ? [e.key] : []));

function setup() {
  const g = createGame({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
  g.tick(0.1);
  const s = stables(g.state)[0]!;
  const me = g.state.activeId;
  const [h, h2] = g.state.horses.filter((q) => !q.tamed);
  for (const [x, i, sex] of [[h!, 0, 'stallion'], [h2!, 1, 'mare']] as const) {
    x.tamed = true;
    const p = stallPos(s, i);
    x.x = p.x;
    x.z = p.z;
    const id = horseIdentity(g.state, x);
    Object.assign(id, { owner: me, herd: null, born: -60, stable: s.id, sex, sire: undefined, dam: undefined });
    id.care = { water: 100, groom: 100, rest: 100 };
    x.hunger = x.maxHunger ?? 100;
  }
  const gt = stableGate(s);
  const p = g.state.player.position;
  p.x = gt.x;
  p.z = gt.z;
  g.state.coins = 50;
  g.tick(0.1);
  toasts(g);
  return { g, h: h!, h2: h2!, s };
}

/** Ride `h` in a straight line for `km` (real steps). */
function ride(g: G, h: ReturnType<typeof setup>['h'], km: number) {
  horseIdentity(g.state, h).stable = null;
  h.mounted = true;
  const n = Math.ceil((km * 1000) / 5);
  for (let i = 0; i < n; i++) {
    h.x += 5;
    g.tick(0.5);
  }
  h.mounted = false;
}

describe('WQ3 H6a vet and farrier', () => {
  it('riding wears the hooves; a teleport does not; worn hooves shrink the stamina pool', () => {
    const { g, h } = setup();
    ride(g, h, 4);
    expect(hoofOf(g.state, h.id)).toBeCloseTo(100 - 4 * HCARE.hoofPerKm, 0);
    h.mounted = true;
    h.x += 900; // a whistle / teleport
    g.tick(0.5);
    h.mounted = false;
    expect(hoofOf(g.state, h.id)).toBeCloseTo(100 - 4 * HCARE.hoofPerKm, 0);
    g.state.horseLife!.hoof![h.id] = 100;
    const max0 = horseStaminaMax(g.state, h); // after the ride trained stamina a little
    g.state.horseLife!.hoof![h.id] = 0;
    expect(horseStaminaMax(g.state, h)).toBe(Math.round(max0 * (1 - HCARE.hoofStaminaK)));
  });

  it('the farrier and the vet at its stable restore it for a fee to the village; refusals', () => {
    const { g, h, s } = setup();
    const v = g.state.villages.find((q) => q.id === s.villageId)!;
    const c0 = v.stock.coins ?? 0;
    expect(g.command({ type: 'horseCare', horse: h.id, op: 'farrier' })).toBe(false); // hooves fine
    expect(toasts(g)).toContain('toast.hcare_hoof_fine');
    expect(g.command({ type: 'horseCare', horse: h.id, op: 'vet' })).toBe(false); // healthy
    g.state.horseLife!.hoof = { [h.id]: 20 };
    h.hp = 30;
    g.state.coins = 3;
    expect(g.command({ type: 'horseCare', horse: h.id, op: 'farrier' })).toBe(false);
    expect(toasts(g)).toContain('toast.hcare_coins');
    g.state.coins = 50;
    expect(g.command({ type: 'horseCare', horse: h.id, op: 'farrier' })).toBe(true);
    expect(g.command({ type: 'horseCare', horse: h.id, op: 'vet' })).toBe(true);
    expect(hoofOf(g.state, h.id)).toBe(100);
    expect(h.hp).toBe(h.maxHp);
    expect(g.state.coins).toBe(50 - HCARE.farrierFee - HCARE.vetFee);
    expect((v.stock.coins ?? 0) - c0).toBe(HCARE.farrierFee + HCARE.vetFee);
    // not at the stable / not yours
    g.state.horseLife!.hoof![h.id] = 10;
    g.state.player.position.x += 80;
    expect(g.command({ type: 'horseCare', horse: h.id, op: 'farrier' })).toBe(false);
    g.state.player.position.x -= 80;
    horseIdentity(g.state, h).owner = 'mom';
    expect(g.command({ type: 'horseCare', horse: h.id, op: 'farrier' })).toBe(false);
    expect(toasts(g)).toContain('toast.hcare_stable');
  });

  it('a stabled horse heals slowly; a hurt horse is not bred until it has healed; hooves are saved', () => {
    const { g, h, h2 } = setup();
    expect(breedBlock(g.state, h2, h)).toBeNull();
    h.hp = 20;
    expect(breedBlock(g.state, h2, h)).toBe('care');
    for (let t = 0; t < DAY_SEC; t += 0.5) g.tick(0.5);
    expect(h.hp).toBeGreaterThan(55);
    g.state.horseLife!.hoof = { [h.id]: 42 };
    const g2 = createGame({ seed: 5 } as never);
    applySaveBlob(g2.state, JSON.parse(decodeSaveCode(serializeState(g.state))));
    expect(hoofOf(g2.state, h.id)).toBe(42);
  });
});
