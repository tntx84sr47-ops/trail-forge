/**
 * ITEMS I-B2e — the HUD shows at most 2 toasts at a time (hud.ts pushToast), so when one action emits an ITEMS toast that
 * already says everything (the crafted item WITH its grade, the harvest WITH the vegetable grade) and a generic toast for the
 * same thing ("Made: X", "Harvested ×4"), the generic one used to push the grade out of view. This drops the generic duplicate
 * from the same batch (and folds the harvest's fiber count into the vegetable toast), so the grade is what the player sees.
 */
import type { GameEvent } from './types.ts';

type Toast = Extract<GameEvent, { type: 'toast' }>;
const isToast = (e: GameEvent): e is Toast => e.type === 'toast';

/** Look at events from index `from` (this action's batch) and drop the generic toast an ITEMS toast already covers. */
export function preferItemsToast(events: GameEvent[], from: number): void {
  const batch = events.slice(from);
  const grade = batch.some((e) => isToast(e) && e.key === 'toast.crafted_grade');
  const crop = batch.find((e) => isToast(e) && e.key.startsWith('toast.crop_')) as Toast | undefined;
  for (let i = events.length - 1; i >= from; i--) {
    const e = events[i]!;
    if (!isToast(e)) continue;
    if (grade && e.key === 'toast.crafted') events.splice(i, 1);
    else if (crop && e.key === 'toast.farm_harvest') {
      crop.args = { ...(crop.args ?? {}), fiber: (e.args as { qty?: number } | undefined)?.qty ?? 0 };
      events.splice(i, 1);
    }
  }
}
