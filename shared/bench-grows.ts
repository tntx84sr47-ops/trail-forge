/**
 * ITEMS C2-4 (docs/design/CRAFT-2.md 6.1 item 4 + 6.2 comfort) — the workbench grows. Pure read of the builds, no save change.
 * Each attachment only speeds the recipe categories it fits (ATTACH_CATS).
 * Attachments (vice, grindstone, tanning rack) standing within ATTACH_R of a WORKING bench that is in reach each add a craft-speed
 * bonus, once per kind. Camp comfort (a campfire, a roof overhead, a family member close by) adds a little more. The total is capped.
 */
import type { BuildId } from './data.ts';
import type { GameState } from './types.ts';
import { acct } from './market.ts';

export const ATTACH_IDS = ['vice', 'grindstone', 'tanning_rack'] as const satisfies readonly BuildId[];
export type AttachId = (typeof ATTACH_IDS)[number];

/** Speed bonus per attachment kind (fraction of craft speed). */
export const ATTACH_BONUS: Record<AttachId, number> = { vice: 0.05, grindstone: 0.05, tanning_rack: 0.05 };
/** Which recipe categories (recipes.json meta.cat) each attachment helps. Comfort helps every craft. */
export const ATTACH_CATS: Record<AttachId, readonly string[]> = {
  vice: ['tools', 'weapons', 'build', 'horse'],
  grindstone: ['tools', 'weapons'],
  tanning_rack: ['clothes', 'horse', 'materials'],
};
export const COMFORT_BONUS = { fire: 0.03, roof: 0.03, family: 0.03 } as const;
export const BENCH_REACH = 10; // same reach as nearStation / the craft queue
export const ATTACH_R = 4;
export const COMFORT_R = 6;
export const GROWS_CAP = 0.3;

const BENCH_IDS = new Set<string>(['workbench', 'workbench_2', 'workbench_3']);
const isWorking = (b: { sdur?: number }): boolean => b.sdur !== 0;

export interface BenchGrows {
  /** kinds that count right now */
  attach: AttachId[];
  comfort: Array<'fire' | 'roof' | 'family'>;
  /** total craft-speed bonus, 0..GROWS_CAP */
  bonus: number;
}

const NONE: BenchGrows = { attach: [], comfort: [], bonus: 0 };

/** The bonus the active player gets right now. Zero without a working bench in reach: attachments do nothing alone. */
/** `cat` = category of the recipe being crafted: only attachments that help it count; omit it to list every attachment in place. */
export function benchGrows(state: GameState, pid: string = state.activeId, cat?: string): BenchGrows {
  const a = acct(state, pid);
  const p = a?.player.position ?? state.player.position;
  const builds = state.builds ?? [];
  const benches = builds.filter((b) => BENCH_IDS.has(b.id) && isWorking(b) && Math.hypot(b.x - p.x, b.z - p.z) <= BENCH_REACH);
  if (!benches.length) return NONE;
  const attach = new Set<AttachId>();
  for (const b of builds) {
    if (!(ATTACH_IDS as readonly string[]).includes(b.id) || !isWorking(b)) continue;
    if (cat !== undefined && !ATTACH_CATS[b.id as AttachId].includes(cat)) continue;
    if (benches.some((w) => Math.hypot(b.x - w.x, b.z - w.z) <= ATTACH_R)) attach.add(b.id as AttachId);
  }
  const comfort: BenchGrows['comfort'] = [];
  if (builds.some((b) => b.id === 'campfire' && Math.hypot(b.x - p.x, b.z - p.z) <= COMFORT_R)) comfort.push('fire');
  if (builds.some((b) => b.id === 'roof' && b.y > p.y + 1 && Math.hypot(b.x - p.x, b.z - p.z) <= 3)) comfort.push('roof');
  for (const [id, pl] of Object.entries(state.players ?? {})) {
    if (id === pid || !pl.online) continue;
    const o = acct(state, id)?.player.position;
    if (o && Math.hypot(o.x - p.x, o.z - p.z) <= COMFORT_R) {
      comfort.push('family');
      break;
    }
  }
  const raw = [...attach].reduce((s, k) => s + ATTACH_BONUS[k], 0) + comfort.reduce((s, k) => s + COMFORT_BONUS[k], 0);
  return { attach: [...attach], comfort, bonus: Math.min(GROWS_CAP, Math.round(raw * 1000) / 1000) };
}

/** Craft progress multiplier (≥ 1). */
export function benchGrowsMul(state: GameState, pid: string = state.activeId, cat?: string): number {
  return 1 + benchGrows(state, pid, cat).bonus;
}
