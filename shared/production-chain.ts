/**
 * ITEMS I-F5 — village chains and standing orders for the workshop job engine (shared/production.ts).
 *  - Chain («📦 from my boxes»): a job may take its inputs from the member's own finished goods waiting in the workshops
 *    of the SAME village (the smelter's ingots feed the forge next door) instead of the bag — nothing is carried, nothing
 *    teleports between villages, the start still happens at the workshop.
 *  - Standing order («🔁 repeat N»): when a batch finishes, the job starts the same batch again from those boxes, up to
 *    REPEAT_MAX times. The crew's wage for every repeat is escrowed at start (so an offline owner never goes below zero
 *    and the village is always paid); Cancel refunds the reserved inputs and every unpaid wage. With no inputs in the boxes
 *    the job waits («starved»), holds no worker slot, and restarts by itself when the goods arrive.
 * Pure helpers over `market.prod.box` (pid → site → item → qty); production.ts owns the commands and the tick.
 */
import type { Prod } from './production.ts';

/** Most repeats a standing order may hold (offline cap: 3 jobs × 6 batches per workshop at most). */
export const REPEAT_MAX = 5;

/** Sites of village `v` in a box map, in a fixed order (deterministic takes). */
const villageSites = (sites: Record<string, Record<string, number>> | undefined, v: string): string[] =>
  Object.keys(sites ?? {})
    .filter((s) => s.split(':')[1] === v)
    .sort();

/** How much of `item` the member has waiting in the workshop boxes of village `v`. */
export function villageBoxTotal(p: Prod | undefined, pid: string, v: string, item: string): number {
  const sites = p?.box[pid];
  let n = 0;
  for (const s of villageSites(sites, v)) n += sites![s]![item] ?? 0;
  return n;
}

/** Take exactly `need` (item → qty) from the member's boxes in village `v`; all-or-nothing. */
export function takeVillageBoxes(p: Prod, pid: string, v: string, need: Record<string, number>): boolean {
  for (const [item, n] of Object.entries(need)) if (villageBoxTotal(p, pid, v, item) < n) return false;
  const sites = p.box[pid]!;
  for (const [item, n0] of Object.entries(need)) {
    let n = n0;
    for (const s of villageSites(sites, v)) {
      if (n <= 0) break;
      const have = sites[s]![item] ?? 0;
      const k = Math.min(have, n);
      if (k <= 0) continue;
      sites[s]![item] = have - k;
      if (!sites[s]![item]) delete sites[s]![item];
      if (!Object.keys(sites[s]!).length) delete sites[s];
      n -= k;
    }
  }
  if (!Object.keys(sites).length) delete p.box[pid];
  return true;
}

/** A valid repeat count from a command (undefined → 0); null = invalid. */
export function repeatOf(x: unknown): number | null {
  if (x === undefined) return 0;
  return typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= REPEAT_MAX ? x : null;
}

/** I-G3: the most a «keep stocked» order may aim for (items of its output in my boxes in the village). */
export const UNTIL_MAX = 5000;
/** A valid «until my boxes here hold N» target from a command (undefined → 0 = off); null = invalid. */
export function untilOf(x: unknown): number | null {
  if (x === undefined) return 0;
  return typeof x === 'number' && Number.isInteger(x) && x >= 1 && x <= UNTIL_MAX ? x : null;
}
