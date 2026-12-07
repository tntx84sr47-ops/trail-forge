/**
 * LEAD — TOOL / WEAPON LOADOUT (owner directive 2026-12-07, QUEUE-ITEMS "TOOL / WEAPON LOADOUT" T1–T4).
 *
 * Viktor crafted a sling and could not take it as a weapon: "tools and weapons need their own slots, like clothes and
 * armour; auto-pick the best one from the inventory". This module is that system.
 *
 * Model (no double bookkeeping — the hotbar stays the one store of "what is in hand"):
 *  - Six typed slots: main hand, ranged, tool 1, tool 2, off hand, ammo. An item belongs to a slot by its id (`slotOf`).
 *  - The 6-cell hotbar IS the quick-swap view: a typed slot shows the hotbar cell that holds an item of its class
 *    (the active cell first). Equipping into a slot writes that cell — so every old command, test and save that reads
 *    `state.hotbar` keeps working unchanged, and an old hotbar needs no migration (nothing can be lost).
 *  - Candidates of a slot = the starting tools of the class (always owned, never deleted) + every tool row in the bag
 *    (crafted instances with uid / grade / durability, or plain rows). A broken item is listed, never offered, never lost.
 *  - `state.loadout` keeps only preferences (locked slots, presets, switch-on-interact, dismissed offers); it is a member
 *    slice and is saved.
 *  - Non-violence is untouched: this module only chooses WHAT is held; Family/Classic rules live in COMBAT.
 *
 * Pure functions + one command handler (`loadoutCommand`); the client reads `loadoutView` and `betterOffer`.
 */
import { ITEMS, HOTBAR_TOOLS, TOOL_FOR, type ItemId } from './data.ts';
import { nearResources } from './world/resource-index.ts';
import { GRADE_EFFECT, sgSpec, type Grade } from './quality.ts';
import { isDurable, itemMax } from './repair.ts';
import type { GameEvent, GameState, InvStack } from './types.ts';
import { offeredHere } from './combat/crossbow.ts'; // ==== COMBAT ==== K15

export type LoadoutSlot = 'main' | 'ranged' | 'tool1' | 'tool2' | 'off' | 'ammo';
/** Display order (also the order of the typed slots in the panel). */
export const LOADOUT_SLOTS: readonly LoadoutSlot[] = ['main', 'ranged', 'tool1', 'tool2', 'off', 'ammo'];
/** Slots that can be held in the hand (ammo is a quiver, not a hand item). */
export const HAND_SLOTS: readonly LoadoutSlot[] = ['main', 'ranged', 'tool1', 'tool2', 'off'];

export type PresetId = 'hunt' | 'build' | 'gather' | 'travel';
export const PRESETS: readonly PresetId[] = ['hunt', 'build', 'gather', 'travel'];

/** Which slot an item belongs to. Data may override with `loadout: 'main' | …` on an item; otherwise by id. */
const CLASS_BY_ID: Readonly<Record<string, LoadoutSlot>> = {
  sling: 'ranged', bow: 'ranged', crossbow: 'ranged', dart_rifle: 'ranged',
  axe: 'tool1', pick: 'tool1', sickle: 'tool1', hammer: 'tool1',
  lasso: 'tool2', net_gun: 'tool2', fishing_rod: 'tool2', fishing_net: 'tool2',
  lantern: 'off', torch: 'off', shield: 'off',
  club: 'main', spear: 'main', knife: 'main', walking_staff: 'main',
  stone: 'ammo', arrow: 'ammo', blunt_arrow: 'ammo', bolt: 'ammo',
};
export function slotOf(id: string | null | undefined): LoadoutSlot | null {
  if (!id) return null;
  const def = ITEMS[id as ItemId] as { loadout?: string } | undefined;
  const o = def?.loadout;
  if (o && (LOADOUT_SLOTS as readonly string[]).includes(o)) return o as LoadoutSlot;
  return CLASS_BY_ID[id] ?? null;
}

/** Ammo each ranged tool throws (sling: stones; bow: arrows — the bow does not spend them yet, COMBAT). */
export const AMMO_OF: Readonly<Record<string, readonly string[]>> = { sling: ['stone'], bow: ['blunt_arrow', 'arrow'], crossbow: ['crossbow_bolt'] }; // LEAD: ITEMS I-E5 ask, 'bolt' is the lightning HUD icon id
/** Stones / arrows left that raise the "low ammo" chip (Family: free stones, never low). */
export const LOW_AMMO = 5;

export interface LoadoutPrefs {
  /** Slots the player locked: never changed by an offer, a preset or "best for the job". */
  lock?: LoadoutSlot[];
  /** Saved presets: slot → item key (see `Cand.key`). */
  presets?: Partial<Record<PresetId, Partial<Record<LoadoutSlot, string>>>>;
  /** Switch to the best tool when you start working on a tree / rock. Off by default (always off in Family). */
  autoJob?: boolean;
  /** Offers the player said "no" to (item key) — not shown again until the item changes. */
  dismissed?: string[];
  /** Last preset used (shown highlighted). */
  preset?: PresetId;
}

export const prefsOf = (state: GameState): LoadoutPrefs => (state.loadout ??= {});

export interface Cand {
  slot: LoadoutSlot;
  id: string;
  /** Stable key: the instance uid, `bag:<id>` for a plain bag row, `starter:<id>` for a starting tool. */
  key: string;
  uid?: string;
  g: Grade;
  sg?: string;
  /** 0..1 of max durability (1 for items that do not wear). */
  dur: number;
  broken: boolean;
  /** Comparable strength: grade effect × sidegrade effect × a small condition term. 0 when broken. */
  score: number;
  source: 'starter' | 'bag';
}

const isHandTool = (id: string): boolean => !!(ITEMS[id as ItemId] as { tool?: boolean } | undefined)?.tool;

function candOf(state: GameState, slot: LoadoutSlot, r: InvStack | null, id: string): Cand {
  const g = ((r?.g ?? 0) as Grade);
  let dur = 1;
  if (r && typeof r.dur === 'number' && isDurable(id)) dur = Math.max(0, Math.min(1, r.dur / itemMax(id, g, r.sg)));
  else if (!r && isDurable(id) && state.toolDurability && id in state.toolDurability) dur = Math.max(0, Math.min(1, (state.toolDurability[id as ItemId] ?? 100) / 100));
  const broken = dur <= 0;
  const fx = r ? sgSpec(id, r.sg).effect : 1;
  const score = broken ? 0 : GRADE_EFFECT[g]! * fx * (0.9 + 0.1 * dur);
  return {
    slot, id, g, dur, broken, score, source: r ? 'bag' : 'starter',
    key: r?.uid ?? (r ? `bag:${id}` : `starter:${id}`),
    ...(r?.uid ? { uid: r.uid } : {}), ...(r?.sg ? { sg: r.sg } : {}),
  };
}

/** Everything the member could put in `slot`, best first (broken last). Starting tools are always there. */
export function candidates(state: GameState, slot: LoadoutSlot): Cand[] {
  const out: Cand[] = [];
  if (slot === 'ammo') return out;
  const seenPlain = new Set<string>();
  for (const id of HOTBAR_TOOLS) if (slotOf(id) === slot) out.push(candOf(state, slot, null, id));
  for (const r of state.inventory) {
    if (slotOf(r.id) !== slot || !isHandTool(r.id) || r.qty <= 0) continue;
    if (!offeredHere(state, r.id)) continue; // ==== COMBAT ==== K15 a gentle world never offers a crossbow (LEAD asked: every weapon list)
    if (r.uid === undefined) {
      if (seenPlain.has(r.id)) continue; // a plain row is one candidate however many units it holds
      seenPlain.add(r.id);
      // a plain bag row of a starting tool adds nothing (the starter is already listed)
      if ((HOTBAR_TOOLS as readonly string[]).includes(r.id)) continue;
    }
    out.push(candOf(state, slot, r, r.id));
  }
  out.sort((a, b) => Number(a.broken) - Number(b.broken) || b.score - a.score || a.key.localeCompare(b.key));
  return out;
}

/** The hotbar cell that shows `slot`: the active cell if it is of this class, else the first one, else -1. */
export function cellOf(state: GameState, slot: LoadoutSlot): number {
  if (slot === 'ammo') return -1;
  if (slotOf(state.hotbar[state.hotbarIndex]) === slot) return state.hotbarIndex;
  return state.hotbar.findIndex((id) => slotOf(id) === slot);
}

/** The candidate that is in the typed slot right now (the crafted instance flagged `eq`, else the starter / plain row). */
export function current(state: GameState, slot: LoadoutSlot): Cand | null {
  const cell = cellOf(state, slot);
  const id = cell >= 0 ? state.hotbar[cell] : null;
  if (!id) return null;
  const inst = state.inventory.find((r) => r.id === id && r.eq === 1 && r.uid !== undefined);
  if (inst) return candOf(state, slot, inst, id);
  const all = candidates(state, slot).filter((c) => c.id === id);
  return all.find((c) => c.source === 'starter') ?? all[0] ?? candOf(state, slot, null, id);
}

export interface SlotView {
  slot: LoadoutSlot;
  cell: number;
  now: Cand | null;
  locked: boolean;
  /** Up to three best other candidates (long-press quick-swap menu). */
  top: Cand[];
  /** Ammo slot only. */
  ammo?: { id: string; qty: number; free: boolean; low: boolean } | null;
}

/** Stones / arrows the member carries for the ranged item in hand (or the first ranged item). */
export function ammoView(state: GameState): SlotView['ammo'] {
  const r = current(state, 'ranged');
  const id = (r && AMMO_OF[r.id]?.[0]) ?? 'stone';
  const qty = state.inventory.reduce((n, row) => (row.id === id && row.uid === undefined ? n + row.qty : n), 0);
  const free = !!state.familyMode && id === 'stone';
  return { id, qty, free, low: !free && qty <= LOW_AMMO };
}

export function loadoutView(state: GameState): SlotView[] {
  const lock = new Set(prefsOf(state).lock ?? []);
  return LOADOUT_SLOTS.map((slot) => {
    if (slot === 'ammo') return { slot, cell: -1, now: null, locked: lock.has(slot), top: [], ammo: ammoView(state) };
    const now = current(state, slot);
    return {
      slot, cell: cellOf(state, slot), now, locked: lock.has(slot),
      top: candidates(state, slot).filter((c) => !c.broken && c.key !== now?.key).slice(0, 3),
    };
  });
}

// ------------------------------------------------------------------------------------------------ auto-pick best

export interface Offer { slot: LoadoutSlot; cand: Cand; now: Cand | null; deltaPct: number; deltaGrade: number }

/**
 * "Equip better?": the best usable candidate of each unlocked hand slot that beats what is held by ≥ 3 %. The client shows a
 * one-tap chip and never while aiming / fighting (`offerBlocked`); this function never changes anything.
 */
export function betterOffers(state: GameState): Offer[] {
  const prefs = prefsOf(state);
  const lock = new Set(prefs.lock ?? []);
  const no = new Set(prefs.dismissed ?? []);
  const out: Offer[] = [];
  for (const slot of HAND_SLOTS) {
    if (lock.has(slot)) continue;
    const best = candidates(state, slot).find((c) => !c.broken);
    if (!best || no.has(best.key)) continue;
    const now = current(state, slot);
    if (now && now.key === best.key) continue;
    if (now && !now.broken && best.score < now.score * 1.03) continue;
    // a slot that holds nothing only offers crafted / bought items, not the starting tools it never had
    if (!now && best.source === 'starter') continue;
    out.push({
      slot, cand: best, now,
      deltaPct: now && now.score > 0 ? Math.round((best.score / now.score - 1) * 100) : 100,
      deltaGrade: best.g - (now?.g ?? 0),
    });
  }
  return out.sort((a, b) => b.deltaPct - a.deltaPct);
}
export const betterOffer = (state: GameState): Offer | null => betterOffers(state)[0] ?? null;

/** True while a chip / auto switch must stay quiet: aiming or holding a draw (the client also waits while Fire is held). */
export function offerBlocked(state: GameState): boolean {
  return !!state.player.aiming;
}

/** Best tool for a job: tree → axe, rock → pick, plant → sickle, build → hammer. Unlocked slot, usable, best score. */
const JOB_ITEM: Readonly<Record<string, string>> = { tree: 'axe', stone: 'pick', fiber: 'sickle', build: 'hammer' };
export function bestForJob(state: GameState, job: string): Cand | null {
  const want = JOB_ITEM[job];
  if (!want) return null;
  return candidates(state, 'tool1').find((c) => c.id === want && !c.broken) ?? null;
}

/** Reach of the work action (create-game gather: 6.5 m). */
const JOB_REACH = 6.5;
/**
 * Switch-on-interact (create-game `action` hook, before the tool is read): when the player starts working next to a tree, rock
 * or plant and the held tool is not the one for it, take the best usable one. OFF by default, never in Family, never while
 * aiming, never into a locked slot, never in the middle of a work cycle. Returns true if it switched.
 */
export function autoJobSwitch(state: GameState, events: GameEvent[]): boolean {
  const pr = state.loadout;
  if (!pr?.autoJob || state.familyMode || offerBlocked(state) || state.player.work || (pr.lock ?? []).includes('tool1')) return false;
  const p = state.player.position;
  let best: { kind: string; d: number } | null = null;
  for (const n of nearResources(state.resources, p.x, p.z, JOB_REACH)) {
    if (n.hp <= 0 || !(JOB_TOOLS as readonly string[]).includes(TOOL_FOR[n.kind])) continue;
    const d = Math.hypot(n.x - p.x, n.z - p.z);
    if (d <= JOB_REACH && (!best || d < best.d)) best = { kind: n.kind, d };
  }
  if (!best) return false;
  const want = TOOL_FOR[best.kind as keyof typeof TOOL_FOR];
  if (state.hotbar[state.hotbarIndex] === want) return false;
  const c = candidates(state, 'tool1').find((x) => x.id === want && !x.broken);
  return !!c && equipCand(state, c, events, { quiet: true });
}
const JOB_TOOLS = ['axe', 'pick', 'sickle'] as const;

// --------------------------------------------------------------------------------------------------------- equip

function toast(events: GameEvent[], key: string, args?: Record<string, string>): void {
  events.push({ type: 'toast', key, ...(args ? { args } : {}) } as GameEvent);
}

/** Put the candidate in its slot: flag the instance, write the hotbar cell, take it in hand. Returns false if not possible. */
export function equipCand(state: GameState, c: Cand, events: GameEvent[], opts: { hand?: boolean; quiet?: boolean } = {}): boolean {
  if (!c || slotOf(c.id) !== c.slot || c.slot === 'ammo') return false;
  if (c.uid) {
    const row = state.inventory.find((r) => r.uid === c.uid && r.id === c.id);
    if (!row) return false;
    for (const r of state.inventory) if (r.id === c.id && r.eq) delete r.eq;
    row.eq = 1;
  } else {
    if (c.source === 'bag' && !state.inventory.some((r) => r.id === c.id && r.qty > 0)) return false;
    for (const r of state.inventory) if (r.id === c.id && r.eq) delete r.eq; // the starter / plain row is not an instance
  }
  let cell = cellOf(state, c.slot);
  if (cell < 0) cell = state.hotbar.findIndex((x) => !x);
  if (cell < 0) cell = state.hotbarIndex;
  state.hotbar[cell] = c.id as ItemId;
  if (opts.hand !== false) {
    state.hotbarIndex = cell;
    state.activeSlot = cell;
  }
  if (!opts.quiet) toast(events, 'toast.equipped');
  return true;
}

export const findCand = (state: GameState, slot: LoadoutSlot, key: string): Cand | undefined => candidates(state, slot).find((c) => c.key === key);

// ---------------------------------------------------------------------------------------------------------- presets

/** Item a preset wants in `slot` when the player never saved it: the best by these ids, in order. */
const PRESET_DEFAULT: Readonly<Record<PresetId, Partial<Record<LoadoutSlot, readonly string[] | 'best'>>>> = {
  hunt: { ranged: 'best', tool2: ['lasso', 'net_gun'] },
  build: { tool1: ['hammer', 'axe'] },
  gather: { tool1: ['sickle', 'axe', 'pick'] },
  travel: { tool2: ['lasso'], ranged: 'best' },
};
/** The slot a preset takes in hand. */
const PRESET_HAND: Readonly<Record<PresetId, LoadoutSlot>> = { hunt: 'ranged', build: 'tool1', gather: 'tool1', travel: 'tool2' };

/** Remember what is in the typed slots as preset `p` (one tap on "save"). */
export function presetSave(state: GameState, p: PresetId): void {
  const cells: Partial<Record<LoadoutSlot, string>> = {};
  for (const slot of HAND_SLOTS) {
    const c = current(state, slot);
    if (c) cells[slot] = c.key;
  }
  const pr = prefsOf(state);
  (pr.presets ??= {})[p] = cells;
}

export function presetApply(state: GameState, p: PresetId, events: GameEvent[]): boolean {
  const pr = prefsOf(state);
  const lock = new Set(pr.lock ?? []);
  const saved = pr.presets?.[p];
  let did = 0;
  const want: Array<[LoadoutSlot, Cand]> = [];
  for (const slot of HAND_SLOTS) {
    if (lock.has(slot)) continue;
    let c: Cand | undefined;
    if (saved) {
      const k = saved[slot];
      if (k) c = findCand(state, slot, k);
    } else {
      const rule = PRESET_DEFAULT[p][slot];
      const list = candidates(state, slot).filter((x) => !x.broken);
      if (rule === 'best') c = list[0];
      else if (rule) for (const id of rule) { c = list.find((x) => x.id === id); if (c) break; }
    }
    if (c && !c.broken) want.push([slot, c]);
  }
  for (const [, c] of want) if (equipCand(state, c, events, { hand: false, quiet: true })) did++;
  const hand = PRESET_HAND[p];
  const hc = want.find(([s]) => s === hand)?.[1] ?? want[0]?.[1];
  if (hc) {
    const cell = cellOf(state, hc.slot);
    if (cell >= 0) { state.hotbarIndex = cell; state.activeSlot = cell; }
  }
  pr.preset = p;
  if (did) toast(events, `toast.loadout_preset_${p}`);
  return did > 0;
}

// -------------------------------------------------------------------------------------------------------- command

export type LoadoutCommand =
  | { type: 'loadout'; op: 'equip'; slot: LoadoutSlot; key: string }
  | { type: 'loadout'; op: 'best'; slot?: LoadoutSlot }
  | { type: 'loadout'; op: 'lock'; slot: LoadoutSlot; on?: boolean }
  | { type: 'loadout'; op: 'preset'; name: PresetId }
  | { type: 'loadout'; op: 'save'; name: PresetId }
  | { type: 'loadout'; op: 'job'; job: string }
  | { type: 'loadout'; op: 'auto'; on: boolean }
  | { type: 'loadout'; op: 'dismiss'; key: string };

const isSlot = (s: unknown): s is LoadoutSlot => typeof s === 'string' && (LOADOUT_SLOTS as readonly string[]).includes(s);
const isPreset = (s: unknown): s is PresetId => typeof s === 'string' && (PRESETS as readonly string[]).includes(s);

/** Handles `{type:'loadout'}`. Returns true if handled (even when refused), undefined for other commands. */
export function loadoutCommand(state: GameState, cmd: { type: string } & Record<string, unknown>, events: GameEvent[]): boolean | undefined {
  if (cmd.type !== 'loadout') return undefined;
  const pr = prefsOf(state);
  switch (cmd.op) {
    case 'equip': {
      if (!isSlot(cmd.slot)) return true;
      const c = findCand(state, cmd.slot, String(cmd.key));
      if (!c) return true;
      if (c.broken) { toast(events, 'toast.loadout_broken'); return true; }
      equipCand(state, c, events);
      return true;
    }
    case 'best': {
      const slots = isSlot(cmd.slot) ? [cmd.slot] : HAND_SLOTS;
      for (const slot of slots) {
        if (slot === 'ammo' || (pr.lock ?? []).includes(slot)) continue;
        const c = candidates(state, slot).find((x) => !x.broken);
        if (c && c.key !== current(state, slot)?.key) equipCand(state, c, events, { hand: slots.length === 1 });
      }
      return true;
    }
    case 'lock': {
      if (!isSlot(cmd.slot)) return true;
      const set = new Set(pr.lock ?? []);
      const on = cmd.on === undefined ? !set.has(cmd.slot) : !!cmd.on;
      if (on) set.add(cmd.slot); else set.delete(cmd.slot);
      pr.lock = [...set];
      return true;
    }
    case 'preset':
      if (isPreset(cmd.name)) presetApply(state, cmd.name, events);
      return true;
    case 'save':
      if (isPreset(cmd.name)) presetSave(state, cmd.name);
      return true;
    case 'job': {
      // switch-on-interact: off by default, never in Family, never while aiming, never into a locked slot
      if (!pr.autoJob || state.familyMode || offerBlocked(state) || (pr.lock ?? []).includes('tool1')) return true;
      const c = bestForJob(state, String(cmd.job));
      const now = current(state, 'tool1');
      if (c && c.id !== now?.id && slotOf(state.hotbar[state.hotbarIndex]) !== 'ranged') equipCand(state, c, events, { quiet: true });
      return true;
    }
    case 'auto':
      pr.autoJob = !!cmd.on;
      return true;
    case 'dismiss': {
      const d = new Set(pr.dismissed ?? []);
      d.add(String(cmd.key));
      pr.dismissed = [...d].slice(-24);
      return true;
    }
  }
  return true;
}

/** Sanitise saved prefs (a corrupt or hand-edited save never breaks the game; unknown things are dropped). */
export function sanitizePrefs(v: unknown): LoadoutPrefs | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  const out: LoadoutPrefs = {};
  if (Array.isArray(o.lock)) out.lock = [...new Set(o.lock.filter(isSlot))];
  if (o.autoJob === true) out.autoJob = true;
  if (Array.isArray(o.dismissed)) out.dismissed = o.dismissed.filter((k): k is string => typeof k === 'string').slice(-24);
  if (isPreset(o.preset)) out.preset = o.preset;
  if (o.presets && typeof o.presets === 'object') {
    const pr: NonNullable<LoadoutPrefs['presets']> = {};
    for (const name of PRESETS) {
      const cells = (o.presets as Record<string, unknown>)[name];
      if (!cells || typeof cells !== 'object') continue;
      const m: Partial<Record<LoadoutSlot, string>> = {};
      for (const slot of HAND_SLOTS) {
        const k = (cells as Record<string, unknown>)[slot];
        if (typeof k === 'string' && k.length < 80) m[slot] = k;
      }
      pr[name] = m;
    }
    if (Object.keys(pr).length) out.presets = pr;
  }
  return out;
}

/** Hotbar sanitiser for saves: six cells, each a known item id or null. Absent / bad → undefined (new-game default stays). */
export function sanitizeHotbar(v: unknown): (ItemId | null)[] | undefined {
  if (!Array.isArray(v) || v.length !== 6) return undefined;
  return v.map((x) => (typeof x === 'string' && ITEMS[x as ItemId] ? (x as ItemId) : null));
}
