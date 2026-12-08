/**
 * S-f599e7d (owner idea 15) — "tell where the sling is": the first time a creature is near and this player has no sling,
 * the banner says once per device where it comes from, built from the real recipe (data/recipes.json craft_sling), so the
 * line never goes stale: «Нет пращи? Её делают на верстаке: Верёвка + Кожа» / "No sling? Make one at the workbench: Rope +
 * Leather". Pure except localStorage; names come from the caller's i18n `t`.
 */
import { RECIPES } from '../../../shared/data.ts';
import type { GameState } from '../../../shared/types.ts';
import { hintEpoch } from './hint-reset';

const KEY = 'tf.b1.slingWhere';
export const slingWhereStats = { shown: 0, last: '' };

export function slingWhereLine(ru: boolean, t: (k: string) => string): string | null {
  const r = RECIPES.find((x) => x.output === 'sling');
  if (!r) return null;
  const name = (k: string, fb: string) => {
    const v = t(k);
    return v !== k ? v : fb;
  };
  const cost = Object.entries(r.cost)
    .map(([id, n]) => `${name(`item.${id}`, id)}${(n ?? 1) > 1 ? ` ×${n}` : ''}`)
    .join(' + ');
  const station = (r.meta as { station?: string } | undefined)?.station ?? 'workbench';
  const st = name(`station.${station}`, station);
  return ru ? `Нет пращи? Её делают: ${st} — ${cost}` : `No sling? Make one at the ${st}: ${cost}`;
}

export const hasSling = (state: GameState): boolean => state.inventory.some((r) => r.id === 'sling') || state.hotbar.includes('sling' as never);

export class SlingWhere {
  private told: boolean;
  private epoch = hintEpoch.n;

  constructor() {
    let seen = false;
    try {
      seen = typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1';
    } catch {
      /* private mode: once per session */
    }
    this.told = seen;
  }

  /** Called by the weapon chip when a creature is near and the banner is free; returns the line when said. */
  maybe(state: GameState, ru: boolean, t: (k: string) => string, say: (text: string, sec: number) => void): string | null {
    if (this.epoch !== hintEpoch.n) { this.epoch = hintEpoch.n; this.told = false; } // S-bec0ae1 parent reset
    if (this.told || hasSling(state)) return null;
    const line = slingWhereLine(ru, t);
    if (!line) return null;
    this.told = true;
    slingWhereStats.shown++;
    slingWhereStats.last = line;
    say(line, 6);
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* ignore */
    }
    return line;
  }
}
