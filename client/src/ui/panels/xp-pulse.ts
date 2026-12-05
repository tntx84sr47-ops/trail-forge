/**
 * G139: flash the XP bar when character XP moves so gather/craft gains are visible
 * before a level-up toast (owner: "опыт не идёт").
 */
import type { Game } from '@shared/types.ts';

export interface XpPulseUi {
  update(game: Game): void;
}

export function mountXpPulse(root: HTMLElement): XpPulseUi {
  const bar = () => root.querySelector('.bar.xp') as HTMLElement | null;
  let last = -1;
  let clearT = 0;

  return {
    update(g) {
      const v = g.state.vitals;
      const key = v.level * 1e9 + v.xp;
      const el = bar();
      if (!el) return;
      if (last >= 0 && key !== last) {
        el.classList.add('xp-pulse');
        window.clearTimeout(clearT);
        clearT = window.setTimeout(() => el.classList.remove('xp-pulse'), 520);
      }
      last = key;
    },
  };
}
