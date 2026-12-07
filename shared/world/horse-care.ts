/**
 * WQ3 H6a — vet and farrier, as simple game abstractions. Riding wears the hooves (HCARE.hoofPerKm per km on a real
 * ride); worn hooves (under HCARE.hoofLow) cut the horse's stamina pool by up to HCARE.hoofStaminaK, and a hurt horse
 * (low health) cannot breed. At a stable where your horse stands, the farrier trims and shoes it (hooves back to 100) and
 * the vet treats it (health back to full), each for a small fee paid to the village; a stabled horse also heals slowly by
 * itself. Nothing here harms a horse: it is care only. Numbers are balancing proposals.
 * H6c: with HCARE.shoes horseshoes (ITEMS item `horseshoe`, forged) you shoe your horse yourself — in your stable or
 * at the hitching rail it is tied to (H7): hooves back to 100 and, for HCARE.shoeKm km, they wear at HCARE.shodWear.
 */
import type { GameEvent, GameState, HorseState } from '../types.ts';
import { DAY_SEC } from '../building.ts';
import { horseIdentity, horseLife } from './horse-life.ts';
import { stableAtGate, stables } from './stables.ts';
import { plainTotal, takePlain } from '../inventory.ts';
import { hitchedAt, railAt } from './horse-hitch.ts';

export const HCARE = {
  vetFee: 6,
  farrierFee: 4,
  /** Hooves lost per km ridden (100 → 0 in 40 km). */
  hoofPerKm: 2.5,
  /** Below this the hooves need the farrier: the stamina pool shrinks. */
  hoofLow: 35,
  /** Stamina pool cut at hooves 0 (linear from hoofLow). */
  hoofStaminaK: 0.25,
  /** Health a stabled horse gets back per game day. */
  stableHealPerDay: 40,
  /** The vet / farrier is worth calling below these. */
  vetBelow: 0.95,
  farrierBelow: 90,
  /** H6c: horseshoes one shoeing takes, the km a set lasts and the hoof wear factor while shod. */
  shoes: 4,
  shoeKm: 60,
  shodWear: 0.4,
} as const;

/** The item a shoeing uses up (ITEMS adds it with a forge recipe; until then nobody carries any). */
export const HORSESHOE = 'horseshoe';

export type HorseCareCommand = { type: 'horseCare'; horse: string; op: 'vet' | 'farrier' | 'shoe' };

/** Km of shoe life left (0 = unshod). */
export function shodKm(state: GameState, horseId: string): number {
  return state.horseLife?.shod?.[horseId] ?? 0;
}

/** Hoof condition 0..100 (100 = freshly shod). */
export function hoofOf(state: GameState, horseId: string): number {
  return state.horseLife?.hoof?.[horseId] ?? 100;
}

/** Stamina pool factor from the hooves (1 = fine). */
export function hoofStaminaK(state: GameState, horseId: string): number {
  const v = hoofOf(state, horseId);
  return v >= HCARE.hoofLow ? 1 : 1 - HCARE.hoofStaminaK * (1 - v / HCARE.hoofLow);
}

/** Health 0..1. */
export function healthOf(h: HorseState): number {
  return Math.max(0, Math.min(1, (h.hp ?? h.maxHp ?? 100) / Math.max(1, h.maxHp ?? 100)));
}

const last = new WeakMap<HorseState, { x: number; z: number }>();

/** Per tick (host): ridden hooves wear; stabled horses heal slowly. */
export function tickHorseCare(state: GameState, dt: number): void {
  if (!state.horses?.length || dt <= 0) return;
  const life = state.horseLife;
  for (const h of state.horses) {
    const prev = last.get(h);
    last.set(h, { x: h.x, z: h.z });
    if (!h.tamed || !life?.ids[h.id]) continue;
    if (h.mounted && prev) {
      const d = Math.hypot(h.x - prev.x, h.z - prev.z);
      if (d > 0.01 && d < 40 * dt + 1) {
        const hoof = (life.hoof ??= {});
        const km = d / 1000;
        const shod = life.shod?.[h.id] ?? 0;
        hoof[h.id] = Math.max(0, (hoof[h.id] ?? 100) - HCARE.hoofPerKm * km * (shod > 0 ? HCARE.shodWear : 1));
        if (shod > 0) {
          if (shod - km > 0) life.shod![h.id] = shod - km;
          else delete life.shod![h.id];
        }
      }
    }
    if (life.ids[h.id]!.stable && typeof h.hp === 'number' && h.hp > 0) {
      h.hp = Math.min(h.maxHp ?? 100, h.hp + HCARE.stableHealPerDay * (dt / DAY_SEC));
    }
  }
}

/** Call the vet or the farrier for your horse standing in the stable you are at. */
export function horseCare(state: GameState, events: GameEvent[], cmd: HorseCareCommand): boolean {
  const h = state.horses.find((q) => q.id === cmd.horse);
  if (!h) return false;
  const id = horseIdentity(state, h);
  const p = state.player.position;
  if (cmd.op === 'shoe') return shoeHorse(state, events, h);
  const s = stableAtGate(state, p.x, p.z);
  if (id.owner !== state.activeId || !s || id.stable !== s.id) {
    events.push({ type: 'toast', key: 'toast.hcare_stable' });
    return false;
  }
  const vet = cmd.op === 'vet';
  if (vet ? healthOf(h) >= HCARE.vetBelow || (h.hp ?? 1) <= 0 : hoofOf(state, h.id) >= HCARE.farrierBelow) {
    events.push({ type: 'toast', key: vet ? 'toast.hcare_vet_fine' : 'toast.hcare_hoof_fine' });
    return false;
  }
  const fee = vet ? HCARE.vetFee : HCARE.farrierFee;
  if ((state.coins ?? 0) < fee) {
    events.push({ type: 'toast', key: 'toast.hcare_coins', args: { n: fee } });
    return false;
  }
  state.coins -= fee;
  const v = state.villages.find((q) => q.id === stables(state).find((x) => x.id === s.id)?.villageId);
  if (v) v.stock.coins = (v.stock.coins ?? 0) + fee;
  if (vet) h.hp = h.maxHp ?? 100;
  else (horseLife(state).hoof ??= {})[h.id] = 100;
  events.push({ type: 'toast', key: vet ? 'toast.hcare_vet' : 'toast.hcare_farrier', args: { n: fee } });
  return true;
}

/** H6c: shoe your own horse with HCARE.shoes horseshoes — in its stable or tied at the rail you stand at. */
function shoeHorse(state: GameState, events: GameEvent[], h: HorseState): boolean {
  const id = horseIdentity(state, h);
  const p = state.player.position;
  const s = stableAtGate(state, p.x, p.z);
  const r = railAt(state, p.x, p.z);
  const here = (s && id.stable === s.id) || (r && hitchedAt(state, h.id) === r.id);
  if (id.owner !== state.activeId || !here) {
    events.push({ type: 'toast', key: 'toast.hcare_shoe_where' });
    return false;
  }
  if (plainTotal(state.inventory, HORSESHOE) < HCARE.shoes) {
    events.push({ type: 'toast', key: 'toast.hcare_shoe_need', args: { n: HCARE.shoes } });
    return false;
  }
  takePlain(state.inventory, HORSESHOE, HCARE.shoes);
  const life = horseLife(state);
  (life.hoof ??= {})[h.id] = 100;
  (life.shod ??= {})[h.id] = HCARE.shoeKm;
  events.push({ type: 'toast', key: 'toast.hcare_shod', args: { n: HCARE.shoeKm } });
  return true;
}
