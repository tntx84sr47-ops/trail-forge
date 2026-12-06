/**
 * ITEMS IQ3 — horse tack (owner allocation 2026-12-06, HORSE LIFE-CYCLE: "harness/saddle/gear ... affects comfort/cargo;
 * one canonical item weight").
 *
 * Stage 1 (#193): pack saddle (saddlebag 12 stacks / 70 kg instead of 8 / 40) and horse blanket (hunger drains 35 %
 * slower, stamina regen +25 %), put on / taken off next to your own horse on foot, saved with the horse.
 *
 * Stage 2 (now): tack is a graded, repairable instance like the riding saddle (data/items.json `quality`):
 *  - each slot holds the whole row (id, grade, condition, uid, maker); put on moves that exact row out of the bag, take
 *    off moves it back, so nothing is created, lost or regraded;
 *  - the grade scales the effect (GRADE_EFFECT: Standard ×1 … Legendary ×1.22 of the bonus over a bare horse);
 *  - it wears by distance ridden (pack saddle 1 point / 25 m, more under load; blanket 1 point / 40 m); broken tack
 *    gives no bonus but is never deleted — take it off and repair it in the bag like any instance;
 *  - stage-1 tack (a plain id on the horse) becomes a Standard instance at full condition on the first tick (nothing lost).
 */
import { AA_HORSE, ensureHorseAa, riddenHorse, tamedHorse } from './horse-aa.ts';
import { GRADE_EFFECT, maxDurability, qualitySpec, type Grade } from './quality.ts';
import type { ItemId } from './data.ts';
import type { GameEvent, GameState, HorseState, InvStack } from './types.ts';

export const TACK_SLOTS = { pack_saddle: 'pack', horse_blanket: 'blanket' } as const;
export type TackItem = keyof typeof TACK_SLOTS;
export type TackSlot = (typeof TACK_SLOTS)[TackItem];
/** A worn piece: the bag row itself. Stage-1 saves hold a bare id until the first tick turns it into a row. */
export type TackRow = InvStack & { id: TackItem };
export type Tack = Partial<Record<TackSlot, TackRow | TackItem>>;
type TackHorse = HorseState & { tack?: Tack };

/** Saddlebag limits with a Standard pack saddle on (the extra over 8 / 40 grows with the grade). */
export const PACK_SADDLE = { slots: 12, kg: 70 } as const;
/** Blanket (Standard): share of the hunger drain saved, extra share of stamina regen. */
export const BLANKET = { hungerSave: 0.35, staminaBoost: 0.25 } as const;
/** Metres ridden per point of wear (pack saddle: × (1 + saddlebag fill), so a full load wears it twice as fast). */
export const TACK_WEAR_M = { pack: 25, blanket: 40 } as const;

export const isTackItem = (id: unknown): id is TackItem => typeof id === 'string' && id in TACK_SLOTS;
export const tackMax = (id: TackItem, g: Grade = 0): number => Math.max(1, maxDurability(qualitySpec(id)?.durability ?? 100, g, 1));

/** The worn rows of a horse, slot → row (a stage-1 bare id reads as Standard, full condition). */
export function tackOf(h: HorseState | undefined): Partial<Record<TackSlot, TackRow>> {
  const out: Partial<Record<TackSlot, TackRow>> = {};
  for (const [slot, v] of Object.entries((h as TackHorse | undefined)?.tack ?? {})) {
    if (typeof v === 'string') out[slot as TackSlot] = { id: v, qty: 1, g: 0, dur: tackMax(v) };
    else if (v) out[slot as TackSlot] = v;
  }
  return out;
}

/** Bonus factor of a worn piece: 0 when broken, else the grade's effect. */
export const tackFactor = (r: TackRow | undefined): number => (!r || (r.dur ?? 0) <= 0 ? 0 : GRADE_EFFECT[(r.g ?? 0) as Grade] ?? 1);

/** Saddlebag limits for this horse: plain 8 / 40; a working pack saddle adds (4 slots, 30 kg) × its grade effect. */
export function saddlebagCaps(h: HorseState | undefined): { slots: number; kg: number } {
  const f = tackFactor(tackOf(h).pack);
  const base = { slots: AA_HORSE.bagSlots, kg: AA_HORSE.bagWeightMax };
  if (!f) return base;
  return { slots: base.slots + Math.round((PACK_SADDLE.slots - base.slots) * f), kg: base.kg + Math.round((PACK_SADDLE.kg - base.kg) * f) };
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

/** Same counter as repair.ts mintUid (kept here so this module does not import repair.ts, which imports it). */
const mint = (state: GameState): string => `i${(state.itemSeq = (state.itemSeq ?? 0) + 1)}`;

/**
 * Put a piece on. `uid` names the bag row (the one selected in the bag); without it the best working one is used
 * (highest grade, then condition). A plain leftover row (more than the instance cap) gives a Standard instance.
 */
export function tackOn(state: GameState, item: unknown, uid: unknown, events: GameEvent[]): boolean {
  if (!isTackItem(item)) return false;
  const h = horseInReach(state) as TackHorse | undefined;
  if (!h) return toast(events, 'toast.tack_near'), false;
  const slot = TACK_SLOTS[item];
  if (tackOf(h)[slot]) return toast(events, 'toast.tack_has'), false;
  const inv = state.inventory;
  let i = typeof uid === 'string' && uid ? inv.findIndex((r) => r.id === item && r.uid === uid) : -1;
  if (i < 0) {
    let best = -1;
    for (let k = 0; k < inv.length; k++) {
      const r = inv[k]!;
      if (r.id !== item || r.uid === undefined) continue;
      const b = best >= 0 ? inv[best]! : undefined;
      const key = (x: InvStack) => ((x.dur ?? 0) > 0 ? 1e6 : 0) + (x.g ?? 0) * 1e4 + (x.dur ?? 0);
      if (!b || key(r) > key(b)) best = k;
    }
    i = best;
  }
  let row: TackRow;
  if (i >= 0) {
    row = inv.splice(i, 1)[0] as TackRow;
  } else {
    const p = inv.findIndex((r) => r.id === item && r.uid === undefined && r.qty > 0);
    if (p < 0) return toast(events, 'toast.need'), false;
    inv[p]!.qty -= 1;
    if (inv[p]!.qty <= 0) inv.splice(p, 1);
    row = { id: item, qty: 1, g: 0, dur: tackMax(item), uid: mint(state) };
  }
  delete (row as { eq?: unknown }).eq;
  h.tack = { ...(h.tack ?? {}), [slot]: row };
  toast(events, 'toast.tack_on', item);
  return true;
}

export function tackOff(state: GameState, slot: unknown, events: GameEvent[]): boolean {
  if (slot !== 'pack' && slot !== 'blanket') return false;
  const h = horseInReach(state) as TackHorse | undefined;
  if (!h) return toast(events, 'toast.tack_near'), false;
  normalizeTack(state);
  const row = tackOf(h)[slot];
  if (!row) return false;
  if (slot === 'pack') {
    ensureHorseAa(h);
    if ((h.bag?.length ?? 0) > AA_HORSE.bagSlots || (h.bagWeight ?? 0) > AA_HORSE.bagWeightMax + 0.01) return toast(events, 'toast.tack_unload'), false;
  }
  const next = { ...h.tack };
  delete next[slot];
  h.tack = next;
  state.inventory.push(row as InvStack & { id: ItemId });
  toast(events, 'toast.tack_off', row.id);
  return true;
}

/** Every worn tack row (for the uid counter and the no-dupe checks in repair.ts allRows). */
export function tackRows(state: GameState): InvStack[] {
  const out: InvStack[] = [];
  for (const h of state.horses ?? []) for (const r of Object.values(tackOf(h))) if (r?.uid) out.push(r);
  return out;
}

/** Stage-1 tack (a bare id on the horse) → a Standard instance at full condition. Idempotent; run after migrateItems. */
export function normalizeTack(state: GameState): void {
  for (const h of (state.horses ?? []) as TackHorse[]) {
    if (!h.tack) continue;
    for (const [slot, v] of Object.entries(h.tack)) {
      if (typeof v === 'string') h.tack[slot as TackSlot] = { id: v, qty: 1, g: 0, dur: tackMax(v), uid: mint(state) };
      else if (v && !v.uid) v.uid = mint(state);
    }
  }
}

type WearFn = (h: { dur: number }, max: number, amount: number, item: string, events: GameEvent[]) => void;
const wearM = new WeakMap<HorseState, { pack: number; blanket: number }>();

/** Wear the ridden horse's tack by the metres covered this tick (from itemsTick; `wear` is repair.ts wear()). */
export function tackWear(state: GameState, metres: number, events: GameEvent[], wear: WearFn): void {
  const h = riddenHorse(state);
  if (!h || !(metres > 0)) return;
  const t = tackOf(h);
  if (!t.pack && !t.blanket) return;
  normalizeTack(state);
  const live = tackOf(h);
  const acc = wearM.get(h) ?? { pack: 0, blanket: 0 };
  ensureHorseAa(h);
  const fill = Math.min(1, (h.bagWeight ?? 0) / Math.max(1, saddlebagCaps(h).kg));
  for (const slot of ['pack', 'blanket'] as const) {
    const r = live[slot];
    if (!r || (r.dur ?? 0) <= 0) continue;
    acc[slot] += metres * (slot === 'pack' ? 1 + fill : 1);
    const n = Math.floor(acc[slot] / TACK_WEAR_M[slot]);
    if (n <= 0) continue;
    acc[slot] -= n * TACK_WEAR_M[slot];
    const holder = { dur: r.dur ?? 0 };
    wear(holder, tackMax(r.id, (r.g ?? 0) as Grade), n, r.id, events);
    r.dur = holder.dur;
  }
  wearM.set(h, acc);
}

/** Last seen hunger / stamina per horse, so the blanket only scales what the horse tick really changed. */
const seen = new WeakMap<HorseState, { hunger: number; stamina: number }>();

/**
 * Per-tick blanket effect (from itemsTick). It gives back hungerSave × grade effect of the hunger the horse actually lost
 * since the last tick and adds staminaBoost × grade effect of the stamina it actually regained, each capped by the
 * horse-aa rates for this dt. A broken blanket does nothing. Order of the ticks does not matter, and a client that does not
 * run the horse tick changes nothing.
 */
export function tackTick(state: GameState, dt: number): void {
  for (const h of state.horses ?? []) {
    if (!h.tamed) continue;
    const prev = seen.get(h);
    const f = tackFactor(tackOf(h).blanket);
    if (prev && f > 0 && dt > 0) {
      const lost = prev.hunger - (h.hunger ?? 0);
      if (lost > 0) h.hunger = Math.min(h.maxHunger ?? AA_HORSE.maxHunger, (h.hunger ?? 0) + Math.min(lost, AA_HORSE.hungerDrainRide * dt) * BLANKET.hungerSave * f);
      const got = (h.stamina ?? 0) - prev.stamina;
      if (got > 0) h.stamina = Math.min(h.maxStamina ?? AA_HORSE.maxStamina, (h.stamina ?? 0) + Math.min(got, AA_HORSE.staminaRegen * dt) * BLANKET.staminaBoost * f);
    }
    seen.set(h, { hunger: h.hunger ?? 0, stamina: h.stamina ?? 0 });
  }
}

/** Save hook: put each saved horse's tack back — known items in their own slot; rows keep grade / condition / uid / maker. */
export function restoreTack(state: GameState, saved: unknown): void {
  if (!Array.isArray(saved)) return;
  for (const s of saved) {
    const o = s as { id?: unknown; tack?: unknown } | null;
    if (!o || typeof o.tack !== 'object' || !o.tack) continue;
    const h = (state.horses ?? []).find((x) => x.id === o.id) as TackHorse | undefined;
    if (!h) continue;
    const t: Tack = {};
    for (const [slot, v] of Object.entries(o.tack as Record<string, unknown>)) {
      if (isTackItem(v)) {
        if (TACK_SLOTS[v] === slot) t[slot as TackSlot] = v;
        continue;
      }
      const r = v as Partial<InvStack> | null;
      if (!r || !isTackItem(r.id) || TACK_SLOTS[r.id] !== slot) continue;
      const g = Math.max(0, Math.min(4, Math.floor(Number(r.g) || 0))) as Grade;
      const max = tackMax(r.id, g);
      const dur = Number.isFinite(Number(r.dur)) ? Math.max(0, Math.min(max, Number(r.dur))) : max;
      t[slot as TackSlot] = { id: r.id, qty: 1, g, dur, ...(typeof r.uid === 'string' ? { uid: r.uid } : {}), ...(typeof r.by === 'string' ? { by: r.by } : {}) };
    }
    h.tack = t;
  }
}
