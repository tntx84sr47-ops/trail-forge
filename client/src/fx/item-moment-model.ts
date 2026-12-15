/**
 * GFX-22 (ITEMS/GFX): item moments in the world. A repair and a break used to show only as a toast; now the hero's hands
 * show them. Pure model, without three: which toast is which moment, what the item is made of, and what to throw
 * (particle kinds of the game's own GpuParticles) plus the timing of the polish glint and the break flash.
 * Family-friendly: sparks, chips and dust only. No new sound: the existing toast sounds stay as they are.
 */
export type MomentKind = 'repair' | 'break';
export type Stuff = 'metal' | 'wood' | 'cloth';
export type Burst = { k: 'spark' | 'star' | 'dust' | 'wood' | 'stone'; n: number };
export type Moment = { kind: MomentKind; item: string; stuff: Stuff; bursts: Burst[]; glint: number; flash: number };

const REPAIR = new Set(['toast.repaired']);
const BREAK = new Set(['toast.item_broke', 'toast.tool_broken', 'toast.tool_broken_family']);

/** Tools whose working part is wood or cord; everything else held is metal-headed. */
const WOOD_TOOLS = new Set(['bow', 'sling', 'lasso', 'crossbow', 'fishing_rod', 'rod', 'spear', 'club', 'staff']);
/** Gear slots: worn things are cloth / leather. */
const GEAR = new Set(['cloth_hat', 'hide_vest', 'hide_pants', 'leather_gloves', 'trail_boots', 'ranger_bag', 'waxed_boots', 'canvas_coat', 'field_hat', 'work_gloves', 'canvas_pack']);

export function stuffOf(item: string): Stuff {
  if (GEAR.has(item) || /_(hat|vest|pants|gloves|boots|coat|bag|pack|cloak|shirt)$/.test(item)) return 'cloth';
  if (WOOD_TOOLS.has(item)) return 'wood';
  return 'metal';
}

/** Glint sweep length (s) for a repair; flash length (s) for a break. */
export const GLINT_TIME = 0.75;
export const FLASH_TIME = 0.3;

export function bursts(kind: MomentKind, stuff: Stuff): Burst[] {
  if (kind === 'repair')
    return stuff === 'metal' ? [{ k: 'spark', n: 12 }, { k: 'star', n: 4 }] : stuff === 'wood' ? [{ k: 'wood', n: 5 }, { k: 'star', n: 6 }] : [{ k: 'dust', n: 4 }, { k: 'star', n: 6 }];
  return stuff === 'metal' ? [{ k: 'stone', n: 9 }, { k: 'spark', n: 6 }, { k: 'dust', n: 6 }] : stuff === 'wood' ? [{ k: 'wood', n: 14 }, { k: 'dust', n: 6 }] : [{ k: 'dust', n: 12 }];
}

/** A toast event → a moment for the local hero, or null (other toasts, other members' events, no item). */
export function momentOf(ev: { type: string; key?: string; args?: Record<string, unknown>; pid?: string }, activeId: string): Moment | null {
  if (ev.type !== 'toast' || !ev.key) return null;
  if (ev.pid && ev.pid !== activeId) return null;
  const kind: MomentKind | null = REPAIR.has(ev.key) ? 'repair' : BREAK.has(ev.key) ? 'break' : null;
  const item = typeof ev.args?.item === 'string' ? ev.args.item : '';
  if (!kind || !item) return null;
  const stuff = stuffOf(item);
  return { kind, item, stuff, bursts: bursts(kind, stuff), glint: kind === 'repair' ? GLINT_TIME : 0, flash: kind === 'break' ? FLASH_TIME : 0 };
}

/** Glint at time t of a sweep: where along the item (0 grip … 1 tip) and how bright (0 … 1, bell-shaped). */
export function glintAt(t: number, dur = GLINT_TIME): { u: number; a: number } {
  if (!(t >= 0) || t >= dur) return { u: 1, a: 0 };
  const x = t / dur;
  return { u: x, a: Math.sin(Math.PI * x) };
}

/** Break flash at time t: scale grows, opacity falls (a dull puff, not a blast). */
export function flashAt(t: number, dur = FLASH_TIME): { s: number; a: number } {
  if (!(t >= 0) || t >= dur) return { s: 1, a: 0 };
  const x = t / dur;
  return { s: 0.4 + 0.6 * x, a: 0.75 * (1 - x) * (1 - x) };
}
