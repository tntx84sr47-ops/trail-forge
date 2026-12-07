/**
 * ITEMS I-D2 — chain-hint guide chip: after a tap on a workshop in a chain hint ('Flour — Mill: Meadow'), a chip in the
 * near-action dock shows that workshop, the compass direction and the distance (shared/workshop-worth.ts guideTo, the G198
 * haul-compass cards). It clears itself on arrival (a short toast) or on a tap. Client-only: nothing is sent or saved.
 */
import type { Game } from '@shared/types.ts';
import { guideTo } from '@shared/workshop-worth.ts';
import { ensureItemsCss } from './items-art.ts';
import { L, esc, localToast } from './text.ts';

const CARD: Record<string, [string, string]> = {
  N: ['С', 'N'],
  NE: ['СВ', 'NE'],
  E: ['В', 'E'],
  SE: ['ЮВ', 'SE'],
  S: ['Ю', 'S'],
  SW: ['ЮЗ', 'SW'],
  W: ['З', 'W'],
  NW: ['СЗ', 'NW'],
};
const ARROW: Record<string, string> = { N: '↑', NE: '↗', E: '→', SE: '↘', S: '↓', SW: '↙', W: '←', NW: '↖' };

export interface GuideChip {
  set(v: string, label: () => string): void;
  clear(): void;
  update(g: Game): void;
}

export function mountGuide(root: HTMLElement): GuideChip {
  ensureItemsCss('items-guide-css', '#tf-guide-chip[hidden] { display: none !important; } #tf-guide-chip { background: #2f4f6b; border-color: #8fb8dc; }');
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-guide-chip';
  chip.className = 'tf-site-chip';
  chip.hidden = true;
  root.append(chip);
  let target: { v: string; label: () => string } | null = null;
  let tick = 0;
  const clear = () => {
    target = null;
    chip.hidden = true;
  };
  chip.addEventListener('click', clear);
  return {
    set(v, label) {
      target = { v, label };
      tick = 0;
    },
    clear,
    update(g) {
      const dock = document.getElementById('tf-near-dock');
      if (dock && chip.parentElement !== dock) {
        dock.appendChild(chip);
        chip.classList.add('tf-near-dock-chip');
      }
      if (!target) return;
      if (tick++ % 10) return;
      const gd = guideTo(g.state, target.v);
      if (!gd) return clear();
      if (gd.arrived) {
        localToast(`${target.label()} — ${L('вы на месте', 'you are there')}`);
        return clear();
      }
      chip.hidden = false;
      chip.innerHTML = `${ARROW[gd.card] ?? ''} ${esc(target.label())} — ${L(CARD[gd.card]![0], CARD[gd.card]![1])} ${gd.dist} ${L('м', 'm')} <small>✕</small>`;
    },
  };
}
