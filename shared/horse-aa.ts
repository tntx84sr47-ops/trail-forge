/**
 * G150: ArcheAge-like mount rules (Lilyut horse slice).
 * Summon/call, Follow/Stay while on foot, Dash while riding, AA-ish speed.
 * Family game: no mount death / PvP — skills are travel-focused.
 *
 * Refs (behaviour only, no IP): ArcheAge mount Dash +50%/5s CD30; Follow modes;
 * ride ~9 m/s, pack slows hard; whistle/summon then mount nearby.
 */
import type { GameState, HorseState } from './types.ts';
import type { ItemId } from './data.ts';
import { HORSE_CALL_MAX } from './travel.ts';
import { bondCallMax } from './horse-bond.ts'; // ==== LEAD ==== HORSE-2 4c
import { packSpeedMul } from './market.ts';
import { itemQty, takeItem, addItem } from './inventory.ts';
import { canPutInSaddlebag } from './horse-pack-split.ts';
import { bondDashExtra, bondCdCut } from './horse-bond.ts'; // ==== LEAD ==== HORSE-2 stage 4a
import { moveSpeedMul, tickMove } from './horse-skills.ts'; // ==== LEAD ==== HORSE-2 stage 4b

export type HorseFollowMode = 'follow' | 'stay';

/** Tuned so walk ~3.8 → ride ~9 m/s like AA horse (9/3.8 ≈ 2.37). */
export const AA_HORSE = {
  mountRange: 4,
  callMax: HORSE_CALL_MAX,
  followStart: 8,
  followStop: 2.6,
  followSpeed: 6.2,
  rideMul: 2.35,
  dashMul: 1.5,
  dashSec: 5,
  dashCd: 30,
  /** G157 living mount + saddlebag (kg of item weight). */
  maxHp: 100,
  bagSlots: 8,
  bagWeightMax: 40,
  /** G162: mounted vault impulse is applied in create-game; this is the documented height cue. */
  jumpVy: 8.6,
  /** G168 living systems */
  maxStamina: 100,
  maxHunger: 100,
  staminaDashCost: 28,
  staminaRegen: 7,
  hungerDrainRide: 0.42,
  hungerDrainIdle: 0.06,
  hungerFeed: 38,
  feedHeal: 8,
} as const;

/** Items the mount will eat from the player bag. */
/** G183: hay is the proper mount feed; meat/fiber/hide/wood remain fallbacks. */
export const HORSE_FEED_IDS = ['hay', 'meat', 'fiber', 'hide', 'wood'] as const;

export function ensureHorseAa(h: HorseState): void {
  if (h.follow !== 'follow' && h.follow !== 'stay') h.follow = 'follow';
  if (typeof h.dashT !== 'number') h.dashT = 0;
  if (typeof h.dashCd !== 'number') h.dashCd = 0;
  if (typeof h.summoned !== 'boolean') h.summoned = true;
  if (!h.name) h.name = '';
  if (typeof h.maxHp !== 'number') h.maxHp = AA_HORSE.maxHp;
  if (typeof h.hp !== 'number') h.hp = h.maxHp;
  if (typeof h.maxStamina !== 'number') h.maxStamina = AA_HORSE.maxStamina;
  if (typeof h.stamina !== 'number') h.stamina = h.maxStamina;
  if (typeof h.maxHunger !== 'number') h.maxHunger = AA_HORSE.maxHunger;
  if (typeof h.hunger !== 'number') h.hunger = h.maxHunger;
  if (!Array.isArray(h.bag)) h.bag = [];
  if (typeof h.bagWeight !== 'number') h.bagWeight = 0;
}

/** How full the saddlebag is (0..1). Overweight slows the mount. */
export function horseBagFill(h: HorseState): number {
  ensureHorseAa(h);
  return Math.min(1, (h.bagWeight ?? 0) / AA_HORSE.bagWeightMax);
}

/** Extra ride mul from bag weight (full bag → ~0.72×). */
export function horseBagSpeedMul(h: HorseState): number {
  const fill = horseBagFill(h);
  return 1 - fill * 0.28;
}

/** Crude kg per stack unit — tools heavy, mats light. */
export function horseItemWeight(id: string, qty: number): number {
  if (/axe|pick|rifle|gun|hammer|sword|spear/.test(id)) return qty * 2.5;
  if (/ingot|stone|ore|wood|plank/.test(id)) return qty * 1.2;
  return qty * 0.8;
}

function reweigh(h: HorseState): void {
  ensureHorseAa(h);
  h.bagWeight = (h.bag ?? []).reduce((n, r) => n + horseItemWeight(r.id, r.qty), 0);
}

/** Move qty of item from the player bag into the horse saddlebag. */
export function horseBagPut(state: GameState, item: string, qty: number): { ok: boolean; reason?: string } {
  const h = tamedHorse(state);
  if (!h) return { ok: false, reason: 'no_horse' };
  ensureHorseAa(h);
  // G185: trade packs are hauler burden — never stash in the saddlebag
  if (!canPutInSaddlebag(item)) return { ok: false, reason: 'pack' };
  const n = Math.floor(qty);
  const id = item as ItemId;
  if (n <= 0 || itemQty(state.inventory, id) < n) return { ok: false, reason: 'need' };
  const addW = horseItemWeight(item, n);
  if ((h.bagWeight ?? 0) + addW > AA_HORSE.bagWeightMax + 0.01) return { ok: false, reason: 'heavy' };
  if ((h.bag?.length ?? 0) >= AA_HORSE.bagSlots && !h.bag!.some((r) => r.id === item)) return { ok: false, reason: 'full' };
  if (!takeItem(state.inventory, id, n)) return { ok: false, reason: 'need' };
  addItem(h.bag!, id, n);
  reweigh(h);
  return { ok: true };
}

/** Move qty of item from the horse saddlebag into the player bag. */
export function horseBagTake(state: GameState, item: string, qty: number): { ok: boolean; reason?: string } {
  const h = tamedHorse(state);
  if (!h?.bag) return { ok: false, reason: 'no_horse' };
  ensureHorseAa(h);
  const n = Math.floor(qty);
  const id = item as ItemId;
  if (n <= 0 || itemQty(h.bag, id) < n) return { ok: false, reason: 'need' };
  if (!takeItem(h.bag, id, n)) return { ok: false, reason: 'need' };
  addItem(state.inventory, id, n);
  reweigh(h);
  return { ok: true };
}

/** Low hunger / stamina slows the mount (0.55…1). */
export function horseLivingMul(h: HorseState): number {
  ensureHorseAa(h);
  const hung = Math.min(1, Math.max(0, (h.hunger ?? 0) / Math.max(1, h.maxHunger ?? AA_HORSE.maxHunger)));
  const stam = Math.min(1, Math.max(0, (h.stamina ?? 0) / Math.max(1, h.maxStamina ?? AA_HORSE.maxStamina)));
  return 0.55 + 0.45 * (0.55 * hung + 0.45 * stam);
}

export function canFeedHorse(state: GameState, item: string): { ok: boolean; reason?: string } {
  const h = tamedHorse(state);
  if (!h) return { ok: false, reason: 'no_horse' };
  ensureHorseAa(h);
  if (!(HORSE_FEED_IDS as readonly string[]).includes(item)) return { ok: false, reason: 'food' };
  if (itemQty(state.inventory, item as ItemId) < 1) return { ok: false, reason: 'need' };
  if ((h.hunger ?? 0) >= (h.maxHunger ?? AA_HORSE.maxHunger) - 0.5) return { ok: false, reason: 'full' };
  return { ok: true };
}

export function feedHorse(state: GameState, item: string): { ok: boolean; reason?: string } {
  const gate = canFeedHorse(state, item);
  if (!gate.ok) return gate;
  const h = tamedHorse(state)!;
  if (!takeItem(state.inventory, item as ItemId, 1)) return { ok: false, reason: 'need' };
  h.hunger = Math.min(h.maxHunger!, (h.hunger ?? 0) + AA_HORSE.hungerFeed);
  h.hp = Math.min(h.maxHp!, (h.hp ?? 0) + AA_HORSE.feedHeal);
  h.stamina = Math.min(h.maxStamina!, (h.stamina ?? 0) + 12);
  return { ok: true };
}

/**
 * Damage the ridden/tamed mount. Family clamps to 1 HP; Hardcore can hit 0 (auto-dismount).
 */
export function horseTakeDamage(
  state: GameState,
  amount: number,
  hardcore: boolean,
): { hp: number; downed: boolean } {
  const h = riddenHorse(state) ?? tamedHorse(state);
  if (!h || amount <= 0) return { hp: h?.hp ?? 0, downed: false };
  ensureHorseAa(h);
  const floor = hardcore ? 0 : 1;
  h.hp = Math.max(floor, (h.hp ?? AA_HORSE.maxHp) - amount);
  const downed = hardcore && h.hp <= 0;
  if (downed && state.player.mounted) {
    state.player.mounted = false;
    h.mounted = false;
  }
  return { hp: h.hp, downed };
}

export function tamedHorse(state: GameState): HorseState | undefined {
  return state.horses.find((h) => h.tamed);
}

export function riddenHorse(state: GameState): HorseState | undefined {
  return state.horses.find((h) => h.mounted) ?? (state.player.mounted ? state.horses.find((h) => h.tamed) : undefined);
}

/** Multiplier applied on top of the walk base when mounted (includes active Dash + bag drag). */
export function aaRideMul(state: GameState): number {
  if (!state.player.mounted) return 1;
  const h = riddenHorse(state);
  if (!h) return AA_HORSE.rideMul;
  ensureHorseAa(h);
  const dash = (h.dashT ?? 0) > 0 ? AA_HORSE.dashMul : 1;
  return AA_HORSE.rideMul * dash * horseBagSpeedMul(h) * horseLivingMul(h) * moveSpeedMul(h); // ==== LEAD ==== HORSE-2 4b: a bond move
}

export function canHorseDash(
  state: GameState,
): { ok: boolean; reason?: 'dismounted' | 'cd' | 'pack' | 'no_horse' | 'stamina' | 'downed' } {
  const h = riddenHorse(state);
  if (!state.player.mounted || !h) return { ok: false, reason: 'dismounted' };
  ensureHorseAa(h);
  if ((h.hp ?? 0) <= 0) return { ok: false, reason: 'downed' };
  if ((h.dashCd ?? 0) > 0.05) return { ok: false, reason: 'cd' };
  if ((h.stamina ?? 0) < AA_HORSE.staminaDashCost) return { ok: false, reason: 'stamina' };
  // ArcheAge: Dash blocked while carrying a trade pack
  if (packSpeedMul(state) < 0.99) return { ok: false, reason: 'pack' };
  return { ok: true };
}

export function startHorseDash(state: GameState): boolean {
  const gate = canHorseDash(state);
  if (!gate.ok) return false;
  const h = riddenHorse(state)!;
  ensureHorseAa(h);
  h.stamina = Math.max(0, (h.stamina ?? 0) - AA_HORSE.staminaDashCost);
  h.dashT = AA_HORSE.dashSec + bondDashExtra(h); // ==== LEAD ==== HORSE-2 bond: sprint_plus
  h.dashCd = AA_HORSE.dashCd - bondCdCut(h); // ==== LEAD ==== HORSE-2 bond: instant_accel
  return true;
}

/**
 * Tick dash timers + Follow mode (ArcheAge pet follow while you walk).
 * Call once per host frame after player move.
 */
/**
 * The view reads the saddle after this tick. A horse system may clear only one of the
 * two flags; if the player is still riding, both stay set so the hips are not dropped
 * for that frame.
 */
export function holdMount(state: GameState): void {
  const riding = !!(state.player.mounted || state.player.anim === 'ride_horse');
  if (!riding) return;
  const h = state.horses.find((x) => x.mounted) ?? state.horses.find((x) => x.tamed && x.summoned !== false);
  if (!h) return;
  h.mounted = true;
  state.player.mounted = true;
  state.player.anim = 'ride_horse';
}

export function tickHorseAa(
  state: GameState,
  dt: number,
  heightAt: (x: number, z: number) => number,
): void {
  const p = state.player.position;
  for (const h of state.horses) {
    if (!h.tamed) continue;
    ensureHorseAa(h);
    h.dashT = Math.max(0, (h.dashT ?? 0) - dt);
    h.dashCd = Math.max(0, (h.dashCd ?? 0) - dt);
    tickMove(h, dt); // ==== LEAD ==== HORSE-2 4b
    // G168: hunger drain + stamina regen (Dash burns stamina up front)
    const riding = !!(h.mounted || (state.player.mounted && riddenHorse(state)?.id === h.id));
    const drain = riding ? AA_HORSE.hungerDrainRide : AA_HORSE.hungerDrainIdle;
    h.hunger = Math.max(0, (h.hunger ?? 0) - drain * dt);
    if ((h.dashT ?? 0) <= 0) {
      h.stamina = Math.min(h.maxStamina!, (h.stamina ?? 0) + AA_HORSE.staminaRegen * dt);
    }
    if (!h.summoned) continue;
    if (h.mounted || state.player.mounted) continue;
    if (h.follow !== 'follow') continue;
    const dx = p.x - h.x;
    const dz = p.z - h.z;
    const d = Math.hypot(dx, dz);
    if (d < AA_HORSE.followStop) continue;
    if (d > bondCallMax(h)) continue; // too far — wait for whistle (4c: bond lengthens it)
    if (d < AA_HORSE.followStart && d < AA_HORSE.followStop + 0.4) continue;
    const step = Math.min(AA_HORSE.followSpeed * dt, d - AA_HORSE.followStop);
    if (step <= 0) continue;
    h.x += (dx / d) * step;
    h.z += (dz / d) * step;
    h.y = heightAt(h.x, h.z);
    h.yaw = Math.atan2(dx, dz);
  }
}

export function summonHorseNear(
  state: GameState,
  heightAt: (x: number, z: number) => number,
): HorseState | null {
  const h = tamedHorse(state);
  if (!h) return null;
  ensureHorseAa(h);
  const p = state.player.position;
  if (Math.hypot(h.x - p.x, h.z - p.z) > bondCallMax(h) && h.summoned) { // ==== LEAD ==== 4c bond whistle
    // already summoned but too far — still refuse like whistle range
    return null;
  }
  h.summoned = true;
  h.follow = h.follow === 'stay' ? 'stay' : 'follow';
  h.x = p.x + Math.sin(state.player.yaw) * 2.6;
  h.z = p.z + Math.cos(state.player.yaw) * 2.6;
  h.y = heightAt(h.x, h.z);
  h.yaw = state.player.yaw + Math.PI;
  return h;
}
