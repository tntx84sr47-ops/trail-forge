/**
 * G191: readable Dash / stamina chrome copy for the mount bar.
 */
import { AA_HORSE } from './horse-aa.ts';

export type DashHudReason = 'dismounted' | 'cd' | 'pack' | 'no_horse' | 'stamina' | 'downed' | undefined;

export function dashButtonLabel(
  opts: { dashT: number; cdSec: number; ok: boolean; reason?: DashHudReason },
  locale: 'ru' | 'en',
): string {
  const ru = locale === 'ru';
  if (opts.dashT > 0) return ru ? 'Рывок!' : 'Dash!';
  if (opts.cdSec > 0) return ru ? `Рывок ${opts.cdSec}с` : `Dash ${opts.cdSec}s`;
  if (!opts.ok) {
    if (opts.reason === 'stamina') return ru ? `Вын −${AA_HORSE.staminaDashCost}` : `Sta −${AA_HORSE.staminaDashCost}`;
    if (opts.reason === 'pack') return ru ? 'Груз' : 'Pack';
    if (opts.reason === 'downed') return ru ? 'Ранен' : 'Hurt';
    if (opts.reason === 'dismounted') return ru ? 'Рывок' : 'Dash'; // LEAD: was 'Mount', a second Mount button next to the real one; the greyed Dash is enough
  }
  return ru ? 'Рывок' : 'Dash';
}

/** True when the next Dash would fail on stamina (bar should warn). */
export function stamWarnForDash(stamina: number): boolean {
  return stamina < AA_HORSE.staminaDashCost;
}
