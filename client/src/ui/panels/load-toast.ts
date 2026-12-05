/**
 * G22: carry-load toast — fires once when load crosses into heavy / over (shared/weight playerLoad).
 * Complements the B3 weight bar; no hot-file edits.
 */
import type { Game } from '@shared/types.ts';
import { playerLoad, type Load } from '@shared/weight.ts';
import { L, localToast } from './text.ts';

export interface LoadToast {
  update(game: Game): void;
}

export function mountLoadToast(): LoadToast {
  let prev: Load | '' = '';
  return {
    update(g) {
      const ld = playerLoad(g.state);
      if (ld.load === prev) return;
      if (ld.load === 'heavy' && prev !== 'heavy' && prev !== 'over') {
        localToast(L(`Тяжело · ${Math.round(ld.kg)}/${Math.round(ld.cap)} кг`, `Heavy · ${Math.round(ld.kg)}/${Math.round(ld.cap)} kg`), 3200);
      } else if (ld.load === 'over' && prev !== 'over') {
        localToast(L(`Перегруз · шаг медленнее`, `Overloaded · walk slower`), 3600);
      }
      prev = ld.load;
    },
  };
}
