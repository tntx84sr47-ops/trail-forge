/**
 * ITEMS IQ1: craft queue UI bits used by the craft sheet in hud.ts — the "used / slots" counter next to the queue label
 * and a ▲ button on every waiting job that moves it one place up (the `craftMove` command, shared/craft-queue.ts).
 */
import { craftQueueCap } from '@shared/craft-queue.ts';
import { benchGrows } from '@shared/bench-grows.ts';
import { RECIPES } from '@shared/data.ts';
import { L } from './text.ts';
import type { GameState } from '@shared/types.ts';
import { t } from '../../i18n';

export { craftQueueCap };

const CSS = `
.craft-sheet .cs-qslots { margin-left: 6px; font-size: 12px; opacity: .8; font-variant-numeric: tabular-nums; }
.craft-sheet .cs-grows { margin-left: 6px; font-size: 12px; opacity: .9; color: #b9e08a; white-space: nowrap; }
.craft-sheet .cs-jup { min-width: 34px; min-height: 34px; border-radius: 8px; font-size: 13px; margin-left: auto; }
.craft-sheet .cs-jup + .cs-jx { margin-left: 4px; }
@media (max-height: 460px) { .craft-sheet .cs-jup { min-width: 32px; min-height: 32px; } }
`;
function ensureCss(): void {
  if (typeof document === 'undefined' || document.getElementById('items-craft-queue-css')) return;
  const st = document.createElement('style');
  st.id = 'items-craft-queue-css';
  st.textContent = CSS;
  document.head.append(st);
}

/** "3/8" after the queue label. */
export function queueSlotsHtml(st: GameState): string {
  ensureCss();
  return `<span class="cs-qslots">${t('craft.queue_slots').replace('{n}', String(st.craftQueue.length)).replace('{max}', String(craftQueueCap(st)))}</span>`;
}

/** ▲ for every job but the first. */
export function queueUpHtml(i: number): string {
  return i > 0 ? `<button type="button" class="cs-jup" data-cqu="${i}" aria-label="${t('craft.queue_up')}">▲</button>` : '';
}

export function wireQueueUp(panel: HTMLElement, command: (c: { type: 'craftMove'; index: number; to: number }) => unknown, rerender: () => void): void {
  panel.querySelectorAll<HTMLElement>('[data-cqu]').forEach((b) =>
    b.addEventListener('click', () => {
      const i = Number(b.dataset.cqu);
      command({ type: 'craftMove', index: i, to: i - 1 });
      rerender();
    }),
  );
}

const GROW_NAME: Record<string, [string, string]> = {
  vice: ['тиски', 'vice'],
  grindstone: ['точило', 'grindstone'],
  tanning_rack: ['стойка для кож', 'tanning rack'],
  fire: ['костёр', 'campfire'],
  roof: ['крыша', 'roof'],
  family: ['семья рядом', 'family near'],
};

/** Category of the job being worked on (the first in the queue). */
const jobCat = (st: GameState): string | undefined => RECIPES.find((r) => r.id === st.craftQueue[0]?.recipeId)?.meta?.cat;

/** C2-4: «⚙ +11 %» after the queue label when attachments / comfort speed the craft up; empty otherwise. Sig part for the dirty check. */
export function growsSig(st: GameState): string {
  const g = benchGrows(st, st.activeId, jobCat(st));
  return `${g.attach.length}${g.comfort.length}${Math.round(g.bonus * 100)}`;
}
export function growsHtml(st: GameState): string {
  const g = benchGrows(st, st.activeId, jobCat(st));
  if (g.bonus <= 0) return '';
  ensureCss();
  const why = [...g.attach, ...g.comfort].map((k) => L(GROW_NAME[k]![0], GROW_NAME[k]![1])).join(', ');
  return `<span class="cs-grows" data-grows="1" title="${why}">⚙ +${Math.round(g.bonus * 100)} %</span>`;
}
