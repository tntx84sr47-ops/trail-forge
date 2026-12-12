/**
 * T-18 B1 — wear from real use, broken-but-kept items, and the repair command.
 *
 * Owner rules (coord/inbox-claude.md "T-18 OWNER DECISION"):
 * - Wear only from relevant use: tool → gather cycle, tool/weapon → hit, armour → damage taken, saddle → riding, station → craft.
 *   Never from wall-clock time or offline time.
 * - Warnings at 25 % and 10 %. At 0 the item is BROKEN: no stats, no quality odds, does not work — but it keeps its uid, grade,
 *   maker and owner and is never deleted, downgraded or shrunk.
 * - Family safety fallback: a broken gathering tool still lets a child gather at the basic rate (no grade bonus), so nobody is ever stuck.
 * - Repair: field kit restores up to 50 %, a working workbench restores fully, broken items too. A station is repaired by hand
 *   (no broken-workbench deadlock). Cost is quoted before confirm, the transaction is atomic and idempotent by txId.
 *
 * Unique durable items live as bag rows `{id, qty:1, uid, g, dur, by?, eq?}`. `eq:1` marks the active instance of a hotbar tool.
 * Worn gear lives in `state.equipQ[slot]` with the same uid. Old saves are migrated by `migrateItems` (full condition, Standard).
 */
import { spendMarksman } from './skills.ts';
import { orderCancel, orderClaim, orderPlace } from './orderbook.ts';
import { lotBuy, lotCancel, lotClaim, lotList, lotReq, lotReqCancel, lotWatch } from './orderbook-lots.ts';
import { jobCancel, jobClaim, jobStart, siteRepair, jobSeen } from './production.ts';
import { feedVillage } from './village-feed.ts'; // I-G6
import { woCancel, woClaim, woDeliver, woPost } from './contracts.ts';
import { jobShift, shopStand } from './shop-work.ts'; // ==== LEAD ==== G-5c
import { shopBrand } from './shop-brand.ts'; // ==== LEAD ==== G-9b
import { shopBuy, shopClose, shopFire, shopHire, shopOpen, shopPrice, shopRename, shopTill, shopUpgrade } from './shops.ts'; // ==== LEAD ==== G-3 / G-5
import { needCouncil, needDeliver } from './village-needs.ts'; // ==== LEAD ==== G-4 / G-6
import { frAccept, frCancel, frDeliver, frPost } from './freight.ts';
import { frPostBox } from './box-freight.ts';
import { GEAR, ITEMS, RECIPES, type ItemId, type Recipe } from './data.ts';
import { findUid, itemQty, takeItem, takeUid } from './inventory.ts';
import { claimTx, txSeen } from './market.ts';
import { recipeShown, unlockFromBuilds } from './craft.ts';
import { craftCancel, craftEnqueue, craftMove } from './craft-queue.ts';
import { horseBagPutItems, horseBagTakeItems, horseFeedItems, migrateSaddlebags } from './horse-feed.ts';
import { upgradeTool } from './tool-upgrade.ts';
import { normalizeTack, tackOff, tackOn, tackRows, tackTick, tackWear } from './horse-tack.ts';
import { sellUid } from './resale.ts';
import { itemRefit } from './sidegrade.ts';
import { CROP_ITEM, eatCrop, farmFertilize } from './crops.ts';
import { craftProf, profGain, profRank } from './professions.ts';
import { gainXpP2 } from './progression.ts';
import { moveIn, moveInGraded, moveInUid, moveOut, moveOutGraded, moveOutUid } from './container.ts';
import { playerLoad, type Load } from './weight.ts';
import {
  GRADE_EFFECT,
  craftDistribution,
  jobRoll,
  masteryScore,
  maxDurability,
  repairQuote,
  rollGrade,
  wearState,
  QUALITY_GEAR,
  qualitySpec,
  sgSpec,
  type Grade,
  type Sidegrade,
} from './quality.ts';
import type { GameEvent, GameState, GearSlot, InvStack, PlacedBuild } from './types.ts';

// ---------------------------------------------------------------------------------------------------------------- data

/** Hotbar tools that carry durability (gather + melee). */
export const DURABLE_TOOLS: ReadonlySet<string> = new Set(['axe', 'pick', 'sickle', 'hammer']);
/** Base max durability per durable item id (grade multiplies it, see quality.ts GRADE_DURABILITY). */
export function baseDurability(id: string): number {
  const q = qualitySpec(id); // I5: authored in data/items.json
  if (q) return q.durability;
  if (id === 'saddle') return 150;
  return 100;
}
export const isDurable = (id: string): boolean => DURABLE_TOOLS.has(id) || id in GEAR || id === 'saddle' || QUALITY_GEAR.has(id);
/** Max condition of an item: base × grade × sidegrade (I5b `sg`, e.g. sturdy ×1.4). */
export const itemMax = (id: string, g: Grade = 0, sg?: unknown): number => Math.max(1, Math.round(maxDurability(baseDurability(id), g, 1) * sgSpec(id, sg).durability));

/** Stations: max durability grows with tier. */
const STATIONS: Record<string, number> = { workbench: 1, workbench_2: 2, workbench_3: 3 };
export const isStation = (b: PlacedBuild): boolean => b.id in STATIONS;
export const stationTier = (b: PlacedBuild): number => STATIONS[b.id] ?? 0;
export const stationMax = (b: PlacedBuild): number => 100 + 50 * (stationTier(b) - 1);
export const stationDur = (b: PlacedBuild): number => Math.max(0, Math.min(stationMax(b), b.sdur ?? stationMax(b)));
const STATION_REACH = 10;

/** Matching repair material: metal tools need wood for the handle, leather gear needs hide. Scrap is always part of it. */
export function repairMaterial(id: string): ItemId {
  if (DURABLE_TOOLS.has(id) || id in STATIONS) return 'wood' as ItemId;
  return 'hide' as ItemId;
}
/** Base scrap for a full repair of a Standard item (grade raises it, quality.ts REPAIR_COST_MULT). */
export const REPAIR_BASE_SCRAP = 4;
export const FIELD_KIT: ItemId = 'repair_kit' as ItemId;

// ---------------------------------------------------------------------------------------------------------------- uid

function uidNum(uid: string | undefined): number {
  const m = /^i(\d+)$/.exec(uid ?? '');
  return m ? Number(m[1]) : 0;
}
export function mintUid(state: GameState): string {
  state.itemSeq = (state.itemSeq ?? 0) + 1;
  return `i${state.itemSeq}`;
}

/** Every place a unique item can be. Used by migration (uid counter) and by the no-dupe tests. */
export function allRows(state: GameState): InvStack[] {
  const out: InvStack[] = [...state.inventory];
  for (const sl of Object.values(state.slices ?? {})) out.push(...(sl.inventory ?? []));
  for (const b of state.builds ?? []) out.push(...(b.store?.slots ?? []));
  const mk = state.market as unknown as { family?: { uniq?: InvStack[] }; parcels?: { row?: InvStack }[] } | undefined;
  out.push(...(mk?.family?.uniq ?? []));
  for (const p of mk?.parcels ?? []) if (p.row) out.push(p.row);
  for (const d of state.drops ?? []) if (d.row) out.push(d.row);
  for (const q of Object.values(state.equipQ ?? {})) if (q) out.push({ id: 'x' as ItemId, qty: 1, uid: q.uid, g: q.g, dur: q.dur });
  for (const sl of Object.values(state.slices ?? {})) for (const q of Object.values(sl.equipQ ?? {})) if (q) out.push({ id: 'x' as ItemId, qty: 1, uid: q.uid, g: q.g, dur: q.dur });
  out.push(...tackRows(state)); // IQ3: tack worn by horses
  return out;
}

/**
 * I2: worn gear is per member (SLICE_KEYS). Rooms saved before that kept one shared set at the top level; it stays with
 * the member whose fields are on top, everyone else starts with nothing worn. Nothing is deleted. Idempotent.
 */
export function sliceWorn(state: GameState): void {
  state.equipment ??= {};
  for (const sl of Object.values(state.slices ?? {})) {
    const w = sl as { equipment?: GameState['equipment'] };
    if (!w.equipment || typeof w.equipment !== 'object' || w.equipment === state.equipment) w.equipment = {};
  }
}

/**
 * I3: at most this many unique rows of one durable item per bag. The rest stays one plain stack (Standard, full condition)
 * and becomes instances only as rows are used up, so a 9999 stack never turns into 9999 rows (Grok G29: 110016 rows, bag
 * grid 2.4 M px). Nothing is deleted or downgraded: the plain stack keeps every unit.
 */
export const INSTANCE_CAP = 24;

/** Turn durable plain rows into unique rows (Standard, full), up to INSTANCE_CAP per item id; the rest stays one plain row. */
function explode(state: GameState, inv: InvStack[]): void {
  const have = new Map<string, number>();
  for (const r of inv) if (r.uid !== undefined) have.set(r.id, (have.get(r.id) ?? 0) + 1);
  const rest = new Map<string, number>();
  for (let i = 0; i < inv.length; i++) {
    const r = inv[i]!;
    if (!isDurable(r.id) || r.uid !== undefined) continue;
    const g = (r.g ?? 0) as Grade;
    let n = Number.isFinite(r.qty) ? Math.max(0, Math.floor(r.qty)) : 0;
    if (r.dur !== undefined && n > 0) {
      // A row that knew its condition always keeps it as one instance (never repaired for free); extra units stay plain
      // (full condition) — before I3 they were lost.
      inv.push({ id: r.id, qty: 1, g, dur: Math.max(0, Math.min(itemMax(r.id, g), Number.isFinite(r.dur) ? r.dur : itemMax(r.id, g))), uid: mintUid(state), ...(r.by ? { by: r.by } : {}) });
      have.set(r.id, (have.get(r.id) ?? 0) + 1);
      n--;
    }
    const k = Math.min(n, Math.max(0, INSTANCE_CAP - (have.get(r.id) ?? 0)));
    for (let j = 0; j < k; j++) inv.push({ id: r.id, qty: 1, g, dur: itemMax(r.id, g), uid: mintUid(state) });
    have.set(r.id, (have.get(r.id) ?? 0) + k);
    n -= k;
    if (n > 0) rest.set(r.id, (rest.get(r.id) ?? 0) + n);
    inv.splice(i--, 1);
  }
  for (const [id, n] of rest) inv.push({ id: id as ItemId, qty: n });
}

/** True when explode() would change something (a plain durable row while that item has room for instances). */
function needsExplode(inv: readonly InvStack[]): boolean {
  let plain: Set<string> | undefined;
  for (const r of inv) if (r.uid === undefined && isDurable(r.id)) (plain ??= new Set()).add(r.id);
  if (!plain) return false;
  for (const r of inv) if (r.uid === undefined && isDurable(r.id) && r.dur !== undefined) return true;
  const have = new Map<string, number>();
  for (const r of inv) if (r.uid !== undefined) have.set(r.id, (have.get(r.id) ?? 0) + 1);
  let plainRows = 0;
  for (const r of inv) if (r.uid === undefined && isDurable(r.id)) plainRows++;
  if (plainRows > plain.size) return true; // two plain rows of one id: merge them
  for (const id of plain) if ((have.get(id) ?? 0) < INSTANCE_CAP) return true;
  return false;
}

/** ITEMS I-H2: right after something lands in a bag (a market buy), give durable plain units their instances exactly as the loader
 *  would (same INSTANCE_CAP rule), so a bought hammer is a real tool at once, not only after the next load. Idempotent. */
export function instanceDurables(state: GameState, inv: InvStack[]): void {
  if (needsExplode(inv)) explode(state, inv);
}

/**
 * Old or partial saves: uid counter above every known uid, durable bag rows become unique instances (full condition,
 * Standard unless the row knew its grade), worn gear gets an instance. Idempotent. Never deletes or downgrades anything.
 */
export function migrateItems(state: GameState): void {
  let max = state.itemSeq ?? 0;
  for (const r of allRows(state)) max = Math.max(max, uidNum(r.uid));
  state.itemSeq = max;
  explode(state, state.inventory);
  for (const sl of Object.values(state.slices ?? {})) if (sl.inventory) explode(state, sl.inventory);
  sliceWorn(state);
  for (const sl of Object.values(state.slices ?? {})) wornInstances(state, sl);
  wornInstances(state, state);
  for (const k of Object.keys(state.toolDurability ?? {})) {
    const v = state.toolDurability[k as ItemId];
    state.toolDurability[k as ItemId] = Math.max(0, Math.min(100, Number.isFinite(v) ? v! : 100));
  }
}

/** Worn gear of one member gets an instance (uid, clamped durability). */
function wornInstances(state: GameState, w: Pick<GameState, 'equipment' | 'equipQ'>): void {
  if (w !== state && !Object.values(w.equipment ?? {}).some(Boolean)) return; // nothing worn: leave the slice shape alone
  w.equipQ ??= {};
  for (const [slot, id] of Object.entries(w.equipment ?? {})) {
    if (!id) continue;
    const q = w.equipQ[slot as GearSlot];
    if (!q) w.equipQ[slot as GearSlot] = { g: 0, dur: itemMax(id), uid: mintUid(state) };
    else {
      q.uid ??= mintUid(state);
      q.dur = Math.max(0, Math.min(itemMax(id, q.g, q.sg), Number.isFinite(q.dur) ? q.dur : itemMax(id, q.g, q.sg)));
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------- wear

export interface WearHolder {
  dur: number;
}
/** Lower durability; emits the 25 % / 10 % warning once when crossed and a "broke" toast at 0. */
export function wear(h: WearHolder, max: number, amount: number, item: string, events: GameEvent[]): void {
  if (h.dur <= 0 || amount <= 0) return;
  const before = wearState(h.dur, max);
  h.dur = Math.max(0, h.dur - amount);
  const after = wearState(h.dur, max);
  if (after === before) return;
  const key = after === 'broken' ? 'toast.item_broke' : after === 'warn10' ? 'toast.wear10' : after === 'warn25' ? 'toast.wear25' : '';
  if (key) events.push({ type: 'toast', key, args: { item } });
}

/** I-D3b: hand-held items that live as graded instances — the starter tools plus graded tools without a starter (bow). */
export const isHoldable = (id: string): boolean => DURABLE_TOOLS.has(id) || (QUALITY_GEAR.has(id) && !!(ITEMS[id as ItemId] as { tool?: boolean } | undefined)?.tool);

/** The active instance of a hotbar tool, if the player equipped a crafted one. */
export const toolInstance = (state: GameState, tool: string): InvStack | undefined =>
  state.inventory.find((r) => r.id === tool && r.eq === 1 && r.uid !== undefined);

/** Current durability holder of a hotbar tool: the crafted instance, or the starting tool (state.toolDurability). */
function toolHolder(state: GameState, tool: string): { h: WearHolder; max: number; g: Grade; fx?: number; commit: () => void } | null {
  const inst = toolInstance(state, tool);
  if (inst) return { h: inst as WearHolder, max: itemMax(tool, (inst.g ?? 0) as Grade, inst.sg), g: (inst.g ?? 0) as Grade, fx: sgSpec(tool, inst.sg).effect, commit: () => {} };
  if (!DURABLE_TOOLS.has(tool) || !(tool in (state.toolDurability ?? {}))) return null;
  const h = { dur: state.toolDurability[tool as ItemId] ?? 100 };
  return { h, max: 100, g: 0, commit: () => (state.toolDurability[tool as ItemId] = h.dur) };
}

/** I-H6: per member (state.activeId) — in a room every member ticks on the same state, so one shared time let one member's
 *  "tool broken" toast silence the other's for 8 s. */
const brokeToastAt = new WeakMap<GameState, Map<string, number>>();
/**
 * One gather cycle with a tool. Returns speed / yield multipliers for this cycle:
 * broken → {0,0} (Classic/Hardcore: the tool does not work) or {1,1} in Family (basic by-hand fallback: no grade bonus, no wear).
 */
export function toolCycle(state: GameState, tool: string | null | undefined, events: GameEvent[]): { speed: number; yield: number } {
  if (!tool) return { speed: 1, yield: 1 };
  const t = toolHolder(state, tool);
  if (!t) return { speed: 1, yield: 1 };
  if (t.h.dur <= 0) {
    let told = brokeToastAt.get(state);
    if (!told) brokeToastAt.set(state, (told = new Map()));
    const last = told.get(state.activeId ?? '') ?? -1e9;
    if (state.simTime - last >= 8) {
      told.set(state.activeId ?? '', state.simTime);
      events.push({ type: 'toast', key: state.familyMode ? 'toast.tool_broken_family' : 'toast.tool_broken', args: { item: tool } });
    }
    return state.familyMode ? { speed: 1, yield: 1 } : { speed: 0, yield: 0 };
  }
  wear(t.h, t.max, 1, tool, events);
  t.commit();
  return { speed: GRADE_EFFECT[t.g]! * (t.fx ?? 1), yield: 1 };
}

/** A melee hit with the held tool. Returns 0 when the tool is broken (caller then uses bare-hands damage), else 1. */
export function weaponHit(state: GameState, tool: string | null | undefined, events: GameEvent[]): number {
  if (!tool) return 1;
  const t = toolHolder(state, tool);
  if (!t) return 1;
  if (t.h.dur <= 0) return 0;
  wear(t.h, t.max, 1, tool, events);
  t.commit();
  return 1;
}

/** Damage taken: every worn piece wears by 1 (worn-out pieces stop protecting; nothing is removed). */
export function armorHit(state: GameState, events: GameEvent[]): void {
  for (const [slot, q] of Object.entries(state.equipQ ?? {})) {
    const id = state.equipment[slot as GearSlot];
    if (!q || !id || slot === 'bag') continue;
    wear(q, itemMax(id, q.g, q.sg), 1, id, events);
  }
}

/** Station wear: one point per finished craft job at the nearest working station of that kind. */
export function nearStationBuild(state: GameState, station: string | undefined, working = true): PlacedBuild | undefined {
  if (!station || station === 'none') return undefined;
  const ok = station === 'workbench_2' ? ['workbench_2', 'workbench_3'] : station === 'workbench' ? Object.keys(STATIONS) : [];
  const p = state.player.position;
  let best: PlacedBuild | undefined;
  let bd = Infinity;
  for (const b of state.builds) {
    if (!ok.includes(b.id)) continue;
    if (working && stationDur(b) <= 0) continue;
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    if (d <= STATION_REACH && (d < bd || (best && stationTier(b) > stationTier(best) && d <= STATION_REACH))) {
      best = b;
      bd = d;
    }
  }
  return best;
}

/** A working workbench (any tier) in reach. */
export const benchInReach = (state: GameState): boolean => !!nearStationBuild(state, 'workbench');

/** Best working workbench in reach (highest tier), or undefined. */
export function bestWorkbench(state: GameState): PlacedBuild | undefined {
  const p = state.player.position;
  return state.builds
    .filter((b) => isStation(b) && stationDur(b) > 0 && Math.hypot(b.x - p.x, b.z - p.z) <= STATION_REACH)
    .sort((a, b) => stationTier(b) - stationTier(a) || stationDur(b) - stationDur(a))[0];
}

// ---------------------------------------------------------------------------------------------------------------- craft

/** Character level that counts as "max" for craft mastery (owner: 75 % Legendary at all maxima). */
export const CRAFT_LEVEL_FULL = 30;

/** Mastery inputs of the active player for a recipe (profession = max(builder | tracker rank, smith | tailor rank), I8). */
export function craftMastery(state: GameState, r: Recipe): { s: number; cap: Grade; tier: number; condition: number } {
  const wb = bestWorkbench(state);
  const tier = wb ? stationTier(wb) : 0;
  const ranks = state.skills?.[state.player.id] ?? { builder: 0, tracker: 0 };
  // I8: the learned profession (smith / tailor) counts when it is higher than the K7 branch — nobody loses odds
  const cp = craftProf(r);
  const prof = Math.max((r.meta?.cat === 'clothes' ? ranks.tracker : ranks.builder) ?? 0, cp ? profRank(state, cp) : 0);
  const condition = wb ? stationDur(wb) / stationMax(wb) : 1;
  const s = masteryScore({
    profession: Math.min(1, prof / 5),
    station: tier / 3,
    level: Math.min(1, (state.vitals.level - 1) / (CRAFT_LEVEL_FULL - 1)),
    condition,
  });
  // I5: the item's own maxGrade (data) can only lower the tier cap
  return { s, cap: Math.min(4, Math.max(1, tier) + 1, qualitySpec(r.output)?.maxGrade ?? 4) as Grade, tier, condition };
}

/** Exact odds (percent per grade) the player would get right now for this recipe — for the UI "chances" view. */
export function craftOdds(state: GameState, r: Recipe, bonus = 0) { // ==== LEAD ==== CRAFT-2 6: optional focus bonus (mastery points)
  const m = craftMastery(state, r);
  return { ...m, dist: craftDistribution(Math.min(1, m.s + Math.max(0, bonus)), m.cap) };
}

/**
 * Hook for completeRecipe: wears the station used, and makes durable outputs as unique rows
 * (quality roll for QUALITY_GEAR, Standard for other durable items). Returns true if it delivered the output.
 */
export function craftOutput(state: GameState, r: Recipe, qty: number, seed: number, events: GameEvent[], focus = 0): boolean { // ==== LEAD ==== CRAFT-2 6 focus bonus
  const st = nearStationBuild(state, r.meta?.station);
  if (st) {
    const h = { dur: stationDur(st) };
    wear(h, stationMax(st), 1, st.id, events);
    st.sdur = h.dur;
  }
  // I8: crafting trains a profession (after the roll, so a rank-up helps the next craft)
  // G139: also grant character XP — craft never called gainXp before, so the XP bar looked stuck
  const units = Math.max(1, (r.qty > 0 ? r.qty : 1) * qty);
  const learn = () => {
    profGain(state, craftProf(r), units, events);
    const xp = Math.max(4, 3 * units + (r.meta?.labor ?? 0));
    gainXpP2(state, xp, events);
    events.push({ type: 'toast', key: 'toast.xp_earn', args: { n: xp } });
  };
  if (!(r.qty > 0) || !isDurable(r.output)) {
    learn();
    return false;
  }
  const q = QUALITY_GEAR.has(r.output);
  const dist = q ? craftOdds(state, r, focus).dist : null;
  const job = `${r.id}:${Math.floor(state.simTime * 10)}:${state.craftSeq ?? 0}`;
  for (let i = 0; i < r.qty * qty; i++) {
    const g = dist ? rollGrade(dist, jobRoll(seed, job, i)) : 0;
    state.inventory.push({ id: r.output, qty: 1, g, dur: itemMax(r.output, g), uid: mintUid(state), by: state.activeId });
    if (q) events.push({ type: 'toast', key: 'toast.crafted_grade', args: { item: r.output, grade: g } });
  }
  // I-D3b: a graded hand-held item with no starter (bow) — the first crafted one becomes the held instance, so its grade counts
  if (!DURABLE_TOOLS.has(r.output) && isHoldable(r.output) && !toolInstance(state, r.output)) {
    const row = state.inventory.find((x) => x.id === r.output && x.uid !== undefined);
    if (row) row.eq = 1;
  }
  state.craftSeq = (state.craftSeq ?? 0) + 1;
  learn();
  return true;
}

/** A recipe needing a station is refused when every such station in reach is broken (repair it by hand first). */
export function stationBroken(state: GameState, r: Recipe | undefined): boolean {
  const s = r?.meta?.station;
  if (!s || s === 'none' || !s.startsWith('workbench')) return false;
  return !nearStationBuild(state, s, true) && !!nearStationBuild(state, s, false);
}

// ---------------------------------------------------------------------------------------------------------------- repair

export type RepairTargetRef = { uid?: string; slot?: GearSlot; tool?: string; build?: string; itemId?: string; index?: number };
export interface RepairQuoteFull {
  ok: boolean;
  reason?: 'none' | 'full' | 'no_kit';
  item: string;
  grade: Grade;
  dur: number;
  max: number;
  /** Durability after the repair. */
  target: number;
  workshop: boolean;
  cost: Record<string, number>;
  /** All cost items are in the bag. */
  affordable: boolean;
}

type Target = { item: string; grade: Grade; h: WearHolder; max: number; commit: () => void; station: boolean };

function resolve(state: GameState, ref: RepairTargetRef): Target | null {
  if (ref.build) {
    const b = state.builds.find((x) => x.uid === ref.build && isStation(x));
    if (!b) return null;
    const h = { dur: stationDur(b) };
    return { item: b.id, grade: 0, h, max: stationMax(b), commit: () => (b.sdur = h.dur), station: true };
  }
  if (ref.slot) {
    const q = state.equipQ?.[ref.slot];
    const id = state.equipment[ref.slot];
    if (!q || !id) return null;
    return { item: id, grade: q.g, h: q, max: itemMax(id, q.g, q.sg), commit: () => {}, station: false };
  }
  let row: InvStack | undefined;
  if (ref.uid) row = findUid(state.inventory, ref.uid);
  else if (ref.index !== undefined) row = state.inventory[ref.index];
  else if (ref.itemId) row = state.inventory.find((r) => r.id === ref.itemId && r.dur !== undefined);
  if (row && row.dur !== undefined) {
    const g = (row.g ?? 0) as Grade;
    return { item: row.id, grade: g, h: row as WearHolder, max: itemMax(row.id, g, row.sg), commit: () => {}, station: false };
  }
  const tool = ref.tool ?? (ref.itemId && DURABLE_TOOLS.has(ref.itemId) ? ref.itemId : undefined);
  if (tool && DURABLE_TOOLS.has(tool) && !toolInstance(state, tool)) {
    const h = { dur: state.toolDurability[tool as ItemId] ?? 100 };
    return { item: tool, grade: 0, h, max: 100, commit: () => (state.toolDurability[tool as ItemId] = h.dur), station: false };
  }
  if (tool) {
    const inst = toolInstance(state, tool)!;
    const g = (inst.g ?? 0) as Grade;
    return { item: tool, grade: g, h: inst as WearHolder, max: itemMax(tool, g, inst.sg), commit: () => {}, station: false };
  }
  return null;
}

/** Quote before confirm: exact target durability and cost. A station is always repaired fully by hand. */
export function quoteRepair(state: GameState, ref: RepairTargetRef): RepairQuoteFull | null {
  const t = resolve(state, ref);
  if (!t) return null;
  const workshop = t.station || !!bestWorkbench(state);
  const q = repairQuote(t.h.dur, t.max, t.grade, REPAIR_BASE_SCRAP, workshop);
  const cost: Record<string, number> = {};
  if (q.restore > 0) {
    cost['scrap'] = q.cost;
    const mat = repairMaterial(t.item);
    cost[mat] = (cost[mat] ?? 0) + Math.max(1, Math.ceil(q.cost / 2));
    if (!workshop) cost[FIELD_KIT] = 1;
  }
  const affordable = Object.entries(cost).every(([id, n]) => itemQty(state.inventory, id as ItemId) >= n);
  const reason = q.restore <= 0 ? (t.h.dur >= t.max ? 'full' : 'none') : !workshop && itemQty(state.inventory, FIELD_KIT) < 1 ? 'no_kit' : undefined;
  return { ok: q.restore > 0, reason, item: t.item, grade: t.grade, dur: t.h.dur, max: t.max, target: t.h.dur + q.restore, workshop, cost, affordable };
}

/** Atomic, idempotent repair. Same txId twice = one repair. Nothing is taken unless everything is there. */
export function doRepair(state: GameState, ref: RepairTargetRef & { txId?: string }, events: GameEvent[]): boolean {
  if (txSeen(state, ref.txId)) return false;
  const t = resolve(state, ref);
  const q = quoteRepair(state, ref);
  if (!t || !q) return false;
  if (!q.ok) {
    events.push({ type: 'toast', key: q.reason === 'full' ? 'toast.repair_full' : 'toast.need' });
    return false;
  }
  if (!q.affordable) {
    events.push({ type: 'toast', key: q.reason === 'no_kit' ? 'toast.repair_need_kit' : 'toast.need' });
    return false;
  }
  claimTx(state, ref.txId);
  for (const [id, n] of Object.entries(q.cost)) takeItem(state.inventory, id as ItemId, n);
  t.h.dur = q.target;
  t.commit();
  events.push({ type: 'toast', key: 'toast.repaired', args: { item: t.item, dur: q.target, max: q.max } });
  return true;
}

// ---------------------------------------------------------------------------------------------------------------- commands

export type ItemsCommand =
  | { type: 'repairItem'; uid?: string; slot?: GearSlot; tool?: ItemId; build?: string; txId?: string }
  | { type: 'equipTool'; uid: string; off?: boolean }
  | { type: 'equipUid'; uid: string }
  | { type: 'dropItem'; uid: string; txId?: string }
  | { type: 'containerPut' | 'containerTake'; uid: string; item: string; qty: number; itemUid?: string; g?: number; txId?: string }
  | import('./orderbook.ts').BookCommand
  | import('./production.ts').JobCommand
  | import('./contracts.ts').WoCommand
  | import('./shops.ts').ShopCommand // ==== LEAD ==== G-3
  | import('./village-needs.ts').NeedsCommand // ==== LEAD ==== G-4
  | import('./freight.ts').FrCommand
  | import('./resale.ts').SellUidCommand
  | import('./sidegrade.ts').RefitCommand
  | import('./crops.ts').CropCommand
  | import('./craft-queue.ts').CraftMoveCommand;

export interface ItemsEnv {
  events: GameEvent[];
  bagCap: () => number;
}

function wornRow(id: ItemId, q: { g: Grade; dur: number; uid?: string; by?: string; sg?: Sidegrade }, state: GameState): InvStack {
  const row: InvStack = { id, qty: 1, g: q.g, dur: q.dur, uid: q.uid ?? mintUid(state) };
  if (q.by) row.by = q.by;
  if (q.sg) row.sg = q.sg; // I5b: the refit stays with the item
  return row;
}

function equipRow(state: GameState, env: ItemsEnv, row: InvStack): boolean {
  const slot = (ITEMS[row.id] as { gear?: GearSlot } | undefined)?.gear;
  if (!slot || row.uid === undefined) return false;
  takeUid(state.inventory, row.uid);
  const prev = state.equipment[slot];
  const prevQ = state.equipQ?.[slot];
  if (prev) state.inventory.push(wornRow(prev, prevQ ?? { g: 0, dur: itemMax(prev) }, state));
  state.equipment[slot] = row.id;
  state.equipQ ??= {};
  const q: { g: Grade; dur: number; uid?: string; by?: string; sg?: Sidegrade } = { g: (row.g ?? 0) as Grade, dur: row.dur ?? itemMax(row.id, (row.g ?? 0) as Grade, row.sg), uid: row.uid };
  if (row.by) q.by = row.by;
  if (row.sg) q.sg = row.sg;
  state.equipQ[slot] = q;
  env.events.push({ type: 'toast', key: 'toast.equipped' });
  return true;
}

/**
 * Command hook (called before the core switch). Returns undefined for commands it does not own.
 * Takes over equip / unequip / repair so worn gear keeps its uid, grade, durability and maker.
 */
export function itemsCommand(state: GameState, cmd: { type: string } & Record<string, unknown>, env: ItemsEnv): boolean | undefined {
  switch (cmd.type) {
    case 'containerPut':
    case 'containerTake': {
      // ==== LEAD begin ==== plain stacks answer with the real result too (was: always ok), parity fixtures
      const r =
        typeof cmd.itemUid !== 'string' && cmd.g === undefined
          ? (cmd.type === 'containerPut' ? moveIn : moveOut)(state, String(cmd.uid), String(cmd.item), Number(cmd.qty), cmd.txId as string | undefined)
          : typeof cmd.itemUid === 'string'
          ? (cmd.type === 'containerPut' ? moveInUid : moveOutUid)(state, String(cmd.uid), cmd.itemUid, cmd.txId as string | undefined)
          : (cmd.type === 'containerPut' ? moveInGraded : moveOutGraded)(state, String(cmd.uid), String(cmd.item), cmd.g, Number(cmd.qty), cmd.txId as string | undefined); // I9b graded stacks
      if ('reason' in r && r.reason !== 'dup') env.events.push({ type: 'toast', key: r.reason === 'denied' ? 'toast.locked' : r.reason === 'full' ? 'toast.container_full' : 'toast.need' });
      return r.ok;
      // ==== LEAD end ====
    }
    case 'orderPlace':
      return orderPlace(state, env, cmd as never) === 'ok';
    case 'orderCancel':
      return orderCancel(state, env, cmd as never) === 'ok';
    case 'orderClaim':
      return orderClaim(state, env, cmd as never) === 'ok';
    case 'lotList':
      return lotList(state, env, cmd as never) === 'ok';
    case 'lotBuy':
      return lotBuy(state, env, cmd as never) === 'ok';
    case 'lotCancel':
      return lotCancel(state, env, cmd as never) === 'ok';
    case 'lotClaim':
      return lotClaim(state, env, cmd as never) === 'ok';
    case 'lotReq':
      return lotReq(state, env, cmd as never) === 'ok';
    case 'lotReqCancel':
      return lotReqCancel(state, env, cmd as never) === 'ok';
    case 'lotWatch':
      return lotWatch(state, env, cmd as never) === 'ok';
    case 'jobStart':
      return jobStart(state, env, cmd as never) === 'ok';
    case 'jobCancel':
      return jobCancel(state, env, cmd as never) === 'ok';
    case 'jobClaim':
      return jobClaim(state, env, cmd as never) === 'ok';
    case 'siteRepair': // I-E7 workshop tool upkeep
      return siteRepair(state, env, cmd as never) === 'ok';
    case 'prodSeen': // I-G1 production journal read
      return jobSeen(state) === 'ok';
    case 'feedVillage': // I-G6 food from the bag / my boxes into the village store
      return feedVillage(state, env, cmd as never) === 'ok';
    // ==== LEAD begin ==== G-3 player stalls
    case 'shopOpen':
      return shopOpen(state, env, cmd as never) === 'ok';
    case 'shopClose':
      return shopClose(state, env, cmd as never) === 'ok';
    case 'shopStand':
      return shopStand(state, cmd as never) === 'ok';
    case 'jobShift':
      return jobShift(state, cmd as never) === 'ok';
    case 'shopBrand':
      return shopBrand(state, env, cmd as never) === 'ok';
    case 'shopRename':
      return shopRename(state, cmd as never) === 'ok';
    case 'shopPrice':
      return shopPrice(state, cmd as never) === 'ok';
    case 'shopBuy':
      return shopBuy(state, env, cmd as never) === 'ok';
    case 'shopTill':
      return shopTill(state, env, cmd as never) === 'ok';
    case 'shopUpgrade': // ==== LEAD ==== G-5 shop tiers
      return shopUpgrade(state, env, cmd as never) === 'ok';
    case 'shopHire': // ==== LEAD ==== G-5b shopkeeper
      return shopHire(state, env, cmd as never) === 'ok';
    case 'shopFire':
      return shopFire(state, env, cmd as never) === 'ok';
    case 'needDeliver': // G-4 village needs board
      return needDeliver(state, env, cmd as never) === 'ok';
    case 'needCouncil': // G-6 council seat
      return needCouncil(state, env, cmd as never) === 'ok';
    // ==== LEAD end ====
    case 'woPost':
      return woPost(state, env, cmd as never) === 'ok';
    case 'woDeliver':
      return woDeliver(state, env, cmd as never) === 'ok';
    case 'woCancel':
      return woCancel(state, env, cmd as never) === 'ok';
    case 'woClaim':
      return woClaim(state, env, cmd as never) === 'ok';
    case 'frPost':
      return frPost(state, env, cmd as never) === 'ok';
    case 'frPostBox': // I-D4a: courier offer for goods waiting in my box at a far village
      return frPostBox(state, env, cmd as never) === 'ok';
    case 'frAccept':
      return frAccept(state, env, cmd as never) === 'ok';
    case 'frDeliver':
      return frDeliver(state, env, cmd as never) === 'ok';
    case 'frCancel':
      return frCancel(state, env, cmd as never) === 'ok';
    case 'sellUid':
      return sellUid(state, cmd as never, env.events);
    case 'itemRefit':
      return itemRefit(state, cmd as never, env.events);
    case 'farmFertilize':
      return farmFertilize(state, env.events);
    case 'eatCrop':
      return eatCrop(state, cmd.g, env.events);
    case 'useItem':
      if (cmd.itemId !== CROP_ITEM) return undefined;
      return eatCrop(state, cmd.g, env.events);
    case 'repair':
    case 'repairItem':
      return doRepair(state, cmd as RepairTargetRef & { txId?: string }, env.events);
    case 'craft':
    case 'craftQueue': {
      const r = RECIPES.find((x) => x.id === cmd.recipeId);
      if (r && !recipeShown(state, r)) {
        env.events.push({ type: 'toast', key: 'toast.craft_locked' }); // RANGED-1: broadheads exist only in Hardcore
        return false;
      }
      if (stationBroken(state, r)) {
        env.events.push({ type: 'toast', key: 'toast.station_broken' });
        return false;
      }
      return cmd.type === 'craftQueue' ? craftEnqueue(state, cmd, env.events) : undefined; // IQ1 scalable queue + reservation
    }
    case 'spendSkill':
      return cmd.branch === 'marksman' ? spendMarksman(state, (key) => env.events.push({ type: 'toast', key })) : undefined; // RANGED-1 R-I2
    case 'craftCancel':
      return craftCancel(state, cmd.index, env.events); // IQ1 exact refund, finished units kept
    case 'craftMove':
      return craftMove(state, cmd.index, cmd.to); // IQ1 reorder
    case 'horseFeed':
      return horseFeedItems(state, cmd.item, env.events); // IQ1b plant fodder only, own nourishment each
    case 'horseBagPut':
      return horseBagPutItems(state, cmd.item, cmd.qty, env.events); // IQ1b saddlebag in the player's kg
    case 'horseBagTake':
      return horseBagTakeItems(state, cmd.item, cmd.qty, env.events);
    case 'horseTackOn':
      return tackOn(state, cmd.item, cmd.uid, env.events); // IQ3 horse tack (stage 2: the selected graded row)
    case 'horseTackOff':
      return tackOff(state, cmd.slot, env.events);
    case 'upgradeTool':
      return upgradeTool(state, cmd.tool, env.events, benchInReach); // IQ2 stage 2: atomic, workbench from level 3
    case 'equip': {
      const id = cmd.itemId as ItemId;
      const slot = (ITEMS[id] as { gear?: GearSlot } | undefined)?.gear;
      if (!slot) return undefined;
      explode(state, state.inventory);
      const rows = state.inventory.filter((r) => r.id === id && r.uid !== undefined);
      // Best grade first, then a working one, then the most durable.
      rows.sort((a, b) => (b.g ?? 0) - (a.g ?? 0) || Number((b.dur ?? 0) > 0) - Number((a.dur ?? 0) > 0) || (b.dur ?? 0) - (a.dur ?? 0));
      return rows[0] ? equipRow(state, env, rows[0]) : false;
    }
    case 'equipUid': {
      const row = findUid(state.inventory, String(cmd.uid));
      return row ? equipRow(state, env, row) : false;
    }
    case 'unequip': {
      const slot = cmd.slot as GearSlot;
      const id = state.equipment[slot];
      if (!id) return false;
      if (state.inventory.length >= env.bagCap()) {
        env.events.push({ type: 'toast', key: 'toast.bag_full' });
        return false;
      }
      const q = state.equipQ?.[slot] ?? { g: 0 as Grade, dur: itemMax(id) };
      delete state.equipment[slot];
      if (state.equipQ) delete state.equipQ[slot];
      state.inventory.push(wornRow(id, q, state));
      env.events.push({ type: 'toast', key: 'toast.unequipped' });
      return true;
    }
    case 'equipTool': {
      const row = findUid(state.inventory, String(cmd.uid));
      if (!row || !isHoldable(row.id)) return false; // I-D3b: graded bow too
      for (const r of state.inventory) if (r.id === row.id && r.eq) delete r.eq;
      if (!cmd.off) {
        row.eq = 1;
        if (!state.hotbar.includes(row.id)) state.hotbar[state.hotbarIndex] = row.id;
        state.hotbarIndex = Math.max(0, state.hotbar.indexOf(row.id));
        state.activeSlot = state.hotbarIndex;
      }
      env.events.push({ type: 'toast', key: cmd.off ? 'toast.unequipped' : 'toast.equipped' });
      return true;
    }
    case 'dropItem': {
      if (txSeen(state, cmd.txId as string | undefined)) return false;
      const row = findUid(state.inventory, String(cmd.uid));
      if (!row) return false;
      claimTx(state, cmd.txId as string | undefined);
      takeUid(state.inventory, row.uid!);
      delete row.eq;
      const p = state.player.position;
      const fx = Math.sin(state.player.yaw);
      const fz = Math.cos(state.player.yaw);
      const x = p.x + fx * 2.2;
      const z = p.z + fz * 2.2;
      (state.drops ??= []).push({ id: `du${row.uid}`, item: row.id, qty: 1, x, y: p.y + 0.15, z, fx: p.x, fy: p.y + 1, fz: p.z, t: 0, row });
      env.events.push({ type: 'toast', key: 'toast.dropped', args: { item: row.id } });
      return true;
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------------------------------------------- tick

type Ride = { x: number; z: number; m: number; t: number; load?: Load; nb?: number };
/** I-H5: one record per room member (state.activeId), not per world: in a room every member's tick runs on the same state
 *  object with that member's slice swapped in, so a shared record mixed the one-second timer (the upkeep always fell on the
 *  same member) and the last position (distance "ridden" between two players). */
const riding = new WeakMap<GameState, Map<string, Ride>>();
/**
 * Per-player tick: saddle wear by distance ridden (1 point per 25 m) and its comfort bonus (stamina while riding, by grade);
 * plain durable rows that arrived through old code paths become unique instances (once a second).
 */
export function itemsTick(state: GameState, dt: number, events: GameEvent[]): void {
  const p = state.player;
  let members = riding.get(state);
  if (!members) {
    migrateItems(state); // first tick of this state: uid counter above every existing uid
    normalizeTack(state); // IQ3 stage 2: stage-1 tack on a horse becomes a Standard instance
    migrateSaddlebags(state); // IQ1b: saddlebags weighed in the player's kg (old saves: once, nothing removed)
    riding.set(state, (members = new Map()));
  }
  const who = state.activeId ?? '';
  let r = members.get(who);
  if (!r) {
    members.set(who, (r = { x: p.position.x, z: p.position.z, m: 0, t: 0, load: playerLoad(state).load }));
    unlockFromBuilds(state); // I6: a loaded world re-derives its opened recipes silently (for each member)
    r.nb = state.builds?.length ?? 0;
  }
  // I6: a new station (workbench, furnace) opens its recipes at once
  const nb = state.builds?.length ?? 0;
  if (nb !== r.nb) {
    r.nb = nb;
    const opened = unlockFromBuilds(state);
    if (opened.length) events.push({ type: 'toast', key: 'toast.recipes_unlocked', args: { n: opened.length } });
  }
  r.t += dt;
  if (r.t >= 1) {
    r.t = 0;
    if (needsExplode(state.inventory)) explode(state, state.inventory);
    // B3: one toast when the load gets heavier ('heavy' > 80 %, 'over' > 100 %); none on load or when it gets lighter.
    const ld = playerLoad(state).load;
    const rank = { light: 0, heavy: 1, over: 2 } as const;
    if (rank[ld] > rank[r.load ?? 'light']) events.push({ type: 'toast', key: ld === 'over' ? 'toast.load_over' : 'toast.load_heavy' });
    r.load = ld;
  }
  tackTick(state, dt); // IQ3: horse blanket (slower hunger, faster stamina)
  const d = Math.hypot(p.position.x - r.x, p.position.z - r.z);
  r.x = p.position.x;
  r.z = p.position.z;
  if (!p.mounted || d > 20) return;
  tackWear(state, d, events, wear); // IQ3 stage 2: tack wears by distance ridden
  const saddle = state.inventory.find((x) => x.id === ('saddle' as ItemId) && x.uid !== undefined && (x.dur ?? 0) > 0);
  if (!saddle) return;
  state.vitals.stamina = Math.min(state.vitals.maxStamina, state.vitals.stamina + dt * 1.5 * GRADE_EFFECT[(saddle.g ?? 0) as Grade]!);
  r.m += d;
  if (r.m >= 25) {
    const n = Math.floor(r.m / 25);
    r.m -= n * 25;
    wear(saddle as WearHolder, itemMax('saddle', (saddle.g ?? 0) as Grade), n, 'saddle', events);
  }
}

