/**
 * ITEMS IQ3 stage 1 — horse tack (owner allocation 2026-12-06, HORSE LIFE-CYCLE: "harness/saddle/gear ... affects
 * comfort/cargo; one canonical item weight").
 *
 * Before: a horse had no gear of its own. Its saddlebag was always 8 stacks / 40 kg, and nothing a player made changed
 * how far or how long the horse could work.
 *
 * Now (ITEMS command hook, Grok's horse-aa.ts keeps its API):
 *  - pack saddle (planks, straps, canvas, rivets, an iron rod): the saddlebag holds 12 stacks and 70 kg;
 *  - horse blanket (cloth, thread, straps): the horse loses hunger 35 % slower and gets stamina back 25 % faster;
 *  - put on / taken off next to your own tamed horse, on foot (within the mount range); the item leaves / returns to the
 *    player's bag, nothing is created or lost; the pack saddle only comes off when the saddlebag fits the plain limits;
 *  - tack lives on the horse (`h.tack`), is saved with the horse and restored on load.
 */
import { AA_HORSE, ensureHorseAa, tamedHorse } from './horse-aa.ts';
import { addItem, plainTotal, takePlain } from './inventory.ts';
import type { ItemId } from './data.ts';
import type { GameEvent, GameState, HorseState } from './types.ts';

export const TACK_SLOTS = { pack_saddle: 'pack', horse_blanket: 'blanket' } as const;
export type TackItem = keyof typeof TACK_SLOTS;
export type TackSlot = (typeof TACK_SLOTS)[TackItem];
export type Tack = Partial<Record<TackSlot, TackItem>>;
type TackHorse = HorseState & { tack?: Tack };

/** Saddlebag limits with a pack saddle on. */
export const PACK_SADDLE = { slots: 12, kg: 70 } as const;
/** Blanket: share of the hunger drain saved, extra share of stamina regen. */
export const BLANKET = { hungerSave: 0.35, staminaBoost: 0.25 } as const;

export const isTackItem = (id: unknown): id is TackItem => typeof id === 'string' && id in TACK_SLOTS;
export const tackOf = (h: HorseState | undefined): Tack => ((h as TackHorse | undefined)?.tack ?? {});

/** Saddlebag limits for this horse (the plain 8 / 40, or the pack saddle's). */
export function saddlebagCaps(h: HorseState | undefined): { slots: number; kg: number } {
  return tackOf(h).pack ? { ...PACK_SADDLE } : { slots: AA_HORSE.bagSlots, kg: AA_HORSE.bagWeightMax };
}

/** Your tamed horse within reach, on foot (tack is not changed from the saddle). */
export function horseInReach(state: GameState): HorseState | undefined {
  if (state.player.mounted) return undefined;
  const h = tamedHorse(state);
  if (!h || h.mounted) return undefined;
  const p = state.player.position;
  return Math.hypot(h.x - p.x, h.z - p.z) <= AA_HORSE.mountRange ? h : undefined;
}

const toast = (events: GameEvent[], key: string, item?: string) =>
  events.push(item ? { type: 'toast', key, args: { item } } : { type: 'toast', key });

export function tackOn(state: GameState, item: unknown, events: GameEvent[]): boolean {
  if (!isTackItem(item)) return false;
  const h = horseInReach(state) as TackHorse | undefined;
  if (!h) return toast(events, 'toast.tack_near'), false;
  const slot = TACK_SLOTS[item];
  if (h.tack?.[slot]) return toast(events, 'toast.tack_has'), false;
  if (plainTotal(state.inventory, item) < 1 || !takePlain(state.inventory, item, 1)) return toast(events, 'toast.need'), false;
  h.tack = { ...(h.tack ?? {}), [slot]: item };
  toast(events, 'toast.tack_on', item);
  return true;
}

export function tackOff(state: GameState, slot: unknown, events: GameEvent[]): boolean {
  if (slot !== 'pack' && slot !== 'blanket') return false;
  const h = horseInReach(state) as TackHorse | undefined;
  if (!h) return toast(events, 'toast.tack_near'), false;
  const item = h.tack?.[slot];
  if (!item) return false;
  if (slot === 'pack') {
    ensureHorseAa(h);
    if ((h.bag?.length ?? 0) > AA_HORSE.bagSlots || (h.bagWeight ?? 0) > AA_HORSE.bagWeightMax + 0.01) return toast(events, 'toast.tack_unload'), false;
  }
  const next = { ...h.tack };
  delete next[slot];
  h.tack = next;
  addItem(state.inventory, item as ItemId, 1);
  toast(events, 'toast.tack_off', item);
  return true;
}

/** Last seen hunger / stamina per horse, so the blanket only scales what the horse tick really changed. */
const seen = new WeakMap<HorseState, { hunger: number; stamina: number }>();

/**
 * Per-tick blanket effect (from itemsTick). It gives back BLANKET.hungerSave of the hunger the horse actually lost since
 * the last tick and adds BLANKET.staminaBoost of the stamina it actually regained, each capped by the horse-aa rates for
 * this dt. Order of the ticks does not matter, and a client that does not run the horse tick changes nothing.
 */
export function tackTick(state: GameState, dt: number): void {
  for (const h of state.horses ?? []) {
    if (!h.tamed) continue;
    const prev = seen.get(h);
    if (prev && tackOf(h).blanket && dt > 0) {
      const lost = prev.hunger - (h.hunger ?? 0);
      if (lost > 0) h.hunger = Math.min(h.maxHunger ?? AA_HORSE.maxHunger, (h.hunger ?? 0) + Math.min(lost, AA_HORSE.hungerDrainRide * dt) * BLANKET.hungerSave);
      const got = (h.stamina ?? 0) - prev.stamina;
      if (got > 0) h.stamina = Math.min(h.maxStamina ?? AA_HORSE.maxStamina, (h.stamina ?? 0) + Math.min(got, AA_HORSE.staminaRegen * dt) * BLANKET.staminaBoost);
    }
    seen.set(h, { hunger: h.hunger ?? 0, stamina: h.stamina ?? 0 });
  }
}

/** Save hook: put each saved horse's tack back (only known items in their own slot). */
export function restoreTack(state: GameState, saved: unknown): void {
  if (!Array.isArray(saved)) return;
  for (const s of saved) {
    const o = s as { id?: unknown; tack?: unknown } | null;
    if (!o || typeof o.tack !== 'object' || !o.tack) continue;
    const h = (state.horses ?? []).find((x) => x.id === o.id) as TackHorse | undefined;
    if (!h) continue;
    const t: Tack = {};
    for (const [slot, item] of Object.entries(o.tack as Record<string, unknown>)) if (isTackItem(item) && TACK_SLOTS[item] === slot) t[slot as TackSlot] = item;
    h.tack = t;
  }
}
