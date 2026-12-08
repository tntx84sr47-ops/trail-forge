/**
 * HORSE-2 stage 2 (LEAD-2, owner 2026-12-07): horse gear you can craft, put on, take off, wear out and repair, and that
 * changes the horse. Builds on stage 1 (shared/horse-gear.ts) and on ITEMS' tack (horse-tack.ts) without changing it:
 *  - new slots on the horse: stirrups, horseshoes, bridle, barding, head (`h.gear`); each holds the exact bag row (id,
 *    grade, condition, uid, maker) — put on moves it out of the bag, take off moves it back: nothing created or lost;
 *  - saddlebags and blanket stay ITEMS tack (pack_saddle → canvas saddlebags, horse_blanket → wool blanket) and are read
 *    into the same stat model, so the Stable window shows one horse with 8 slots;
 *  - effects now: top speed × (1 + gear speed). Others (turn, accel, courage, stamina) are computed and shown; they act
 *    when the steering / spook / dash hooks land (stage 4);
 *  - wear by distance ridden (1 point / 40 m, shoes 1 / 30 m); broken gives no bonus, is never deleted, repairs like any
 *    instance.
 */
import { GEAR_SLOTS, HORSE_GEAR, gearBonus, horseStats, type GearSlot, type WornGear, type Stats } from './horse-gear.ts';
import { horseInReach, tackOf } from './horse-tack.ts';
import { riddenHorse } from './horse-aa.ts';
import { bondTick } from './horse-bond.ts';
import { maxDurability, qualitySpec, type Grade } from './quality.ts';
import type { GameEvent, GameState, HorseState, InvStack } from './types.ts';

/** Slots stage 2 owns on the horse (the other three come from ITEMS tack / the riding saddle). */
export const OWN_SLOTS = ['stirrups', 'horseshoes', 'bridle', 'barding', 'head'] as const;
export type OwnSlot = (typeof OWN_SLOTS)[number];
type Row = InvStack & { id: string };
type GearHorse = HorseState & { gear?: Partial<Record<OwnSlot, Row>>; bondXp?: number };

const WEAR_M: Record<OwnSlot, number> = { stirrups: 40, horseshoes: 30, bridle: 40, barding: 40, head: 60 };
const isOwnSlot = (s: unknown): s is OwnSlot => typeof s === 'string' && (OWN_SLOTS as readonly string[]).includes(s);
export const gearMax = (id: string, g: number = 0): number => Math.max(1, maxDurability(qualitySpec(id as never)?.durability ?? 100, g as Grade, 1));

/** Is this bag item a stage-2 horse gear piece (and which slot)? */
export function gearSlotOf(itemId: unknown): OwnSlot | null {
  const d = typeof itemId === 'string' ? HORSE_GEAR[itemId] : undefined;
  return d && isOwnSlot(d.slot) ? d.slot : null;
}

/** Everything worn, as the stat model reads it (8 slots; tack mapped in). */
export function wornOf(h: HorseState | undefined): Partial<Record<GearSlot, WornGear & { uid?: string; by?: string }>> {
  const out: Partial<Record<GearSlot, WornGear & { uid?: string; by?: string }>> = {};
  if (!h) return out;
  const gh = h as GearHorse;
  for (const s of OWN_SLOTS) {
    const r = gh.gear?.[s];
    if (r) out[s] = { id: r.id, grade: (r.g ?? 0) as Grade, cond: r.dur ?? gearMax(r.id, r.g ?? 0), max: gearMax(r.id, r.g ?? 0), uid: r.uid, by: (r as { by?: string }).by };
  }
  const t = tackOf(h);
  if (t.pack) out.saddlebags = { id: 'canvas_saddlebags', grade: (t.pack.g ?? 0) as Grade, cond: t.pack.dur, max: gearMax('pack_saddle', t.pack.g ?? 0), uid: t.pack.uid };
  if (t.blanket) out.blanket = { id: 'wool_blanket', grade: (t.blanket.g ?? 0) as Grade, cond: t.blanket.dur, max: gearMax('horse_blanket', t.blanket.g ?? 0), uid: t.blanket.uid };
  return out;
}

/** The horse's stats with its gear (for the window) and the bare horse (for the bars' "+x %"). */
export function horseSheet(h: HorseState): { withGear: Stats; bare: Stats; worn: ReturnType<typeof wornOf> } {
  const gh = h as GearHorse;
  const worn = wornOf(h);
  return { withGear: horseStats({ id: h.id, bondXp: gh.bondXp, worn }), bare: horseStats({ id: h.id, bondXp: gh.bondXp }), worn };
}

/** Top-speed multiplier from gear (1 = no change); used by horseRideMul. Never below 0.9, never above 1.15. */
export function gearSpeedMul(h: HorseState | undefined): number {
  if (!h) return 1;
  const b = gearBonus(wornOf(h)).speed;
  return Math.max(0.9, Math.min(1.15, 1 + b));
}

const toast = (events: GameEvent[], key: string, item?: string) => events.push({ type: 'toast', key, args: item ? { item } : undefined } as GameEvent);

/** Put a gear piece from the bag on the horse in reach (best row, or the chosen uid). */
export function gearOn(state: GameState, item: unknown, uid: unknown, events: GameEvent[]): boolean {
  const slot = gearSlotOf(item);
  if (!slot) return false;
  const h = horseInReach(state) as GearHorse | undefined;
  if (!h) return toast(events, 'toast.tack_near'), false;
  const inv = state.inventory;
  let i = typeof uid === 'string' && uid ? inv.findIndex((r) => r.id === item && r.uid === uid) : -1;
  if (i < 0) {
    let best = -1;
    for (let k = 0; k < inv.length; k++) {
      const r = inv[k]!;
      if (r.id !== item) continue;
      const key = (x: InvStack) => ((x.dur ?? 1) > 0 ? 1e6 : 0) + (x.g ?? 0) * 1e4 + (x.dur ?? 0);
      if (best < 0 || key(r) > key(inv[best]!)) best = k;
    }
    i = best;
  }
  if (i < 0) return toast(events, 'toast.need'), false;
  const src = inv[i]!;
  let row: Row;
  if ((src.qty ?? 1) > 1) { src.qty -= 1; row = { ...src, qty: 1 } as Row; delete (row as { uid?: string }).uid; }
  else row = inv.splice(i, 1)[0] as Row;
  if (row.dur === undefined) row.dur = gearMax(row.id, row.g ?? 0);
  if (row.g === undefined) row.g = 0;
  delete (row as { eq?: unknown }).eq;
  const prev = h.gear?.[slot];
  h.gear = { ...(h.gear ?? {}), [slot]: row };
  if (prev) inv.push(prev as InvStack & { id: never }); // swap: the old piece goes back to the bag
  toast(events, 'toast.tack_on', String(item));
  return true;
}

/** Take a stage-2 piece off the horse in reach, back into the bag. */
export function gearOff(state: GameState, slot: unknown, events: GameEvent[]): boolean {
  if (!isOwnSlot(slot)) return false;
  const h = horseInReach(state) as GearHorse | undefined;
  if (!h) return toast(events, 'toast.tack_near'), false;
  const row = h.gear?.[slot];
  if (!row) return false;
  const next = { ...h.gear };
  delete next[slot];
  h.gear = next;
  state.inventory.push(row as InvStack & { id: never });
  toast(events, 'toast.tack_off', row.id);
  return true;
}

const lastPos = new WeakMap<HorseState, { x: number; z: number; acc: Partial<Record<OwnSlot, number>> }>();
/** Wear by metres ridden (call every tick). Broken pieces stay on the horse with 0 condition. */
export function gearTick(state: GameState, events: GameEvent[]): void {
  const h = riddenHorse(state) as GearHorse | undefined;
  bondTick(h, events); // HORSE-2 stage 4a: riding the same horse builds the bond (horse-bond.ts)
  if (!h?.gear) return;
  const lp = lastPos.get(h);
  if (!lp) { lastPos.set(h, { x: h.x, z: h.z, acc: {} }); return; }
  const m = Math.hypot(h.x - lp.x, h.z - lp.z);
  lp.x = h.x; lp.z = h.z;
  if (!(m > 0) || m > 30) return; // teleports / calls do not wear
  for (const s of OWN_SLOTS) {
    const r = h.gear[s];
    if (!r || (r.dur ?? 0) <= 0) continue;
    lp.acc[s] = (lp.acc[s] ?? 0) + m;
    const n = Math.floor(lp.acc[s]! / WEAR_M[s]);
    if (n <= 0) continue;
    lp.acc[s]! -= n * WEAR_M[s];
    r.dur = Math.max(0, (r.dur ?? 0) - n);
    if (r.dur === 0) toast(events, 'toast.horse_gear_broken', r.id);
  }
}

/** Save hook: bring `gear` back onto the horses (save.ts restores only `tamed` in the core). */
export function restoreHorseGear(state: GameState, saved: unknown): void {
  if (!Array.isArray(saved)) return;
  for (const s of saved as Array<{ id?: string; gear?: unknown; bondXp?: unknown }>) {
    const h = state.horses.find((x) => x.id === s?.id) as GearHorse | undefined;
    if (!h) continue;
    if (s.gear && typeof s.gear === 'object') {
      const g: Partial<Record<OwnSlot, Row>> = {};
      for (const [k, v] of Object.entries(s.gear as Record<string, Row>)) if (isOwnSlot(k) && v && typeof v.id === 'string' && gearSlotOf(v.id) === k) g[k] = { ...v, qty: 1 };
      h.gear = g;
    }
    if (Number.isFinite(Number(s.bondXp))) h.bondXp = Math.max(0, Number(s.bondXp));
  }
}

/** Every worn row (uid counters / no-dupe checks can include them). */
export function horseGearRows(state: GameState): InvStack[] {
  const out: InvStack[] = [];
  for (const h of state.horses as GearHorse[]) for (const s of OWN_SLOTS) { const r = h.gear?.[s]; if (r) out.push(r); }
  return out;
}

export { GEAR_SLOTS };
