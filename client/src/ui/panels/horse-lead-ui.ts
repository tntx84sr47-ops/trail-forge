/**
 * WQ3 H5a — rope chips: next to one of your own horses a chip ties it to your rope ("Lead · 1/3"); while you lead a
 * string a second chip unties them all, and they wait where they are. The string itself walks in
 * shared/world/horse-lead.ts; the rope is drawn by client/src/render/world2/horse-rope.ts.
 */
import type { Game } from '@shared/types.ts';
import { horseIdentity, horseName } from '@shared/world/horse-life.ts';
import { LEAD, leadOf, leadPick } from '@shared/world/horse-lead.ts';
import { boatOf } from '@shared/world/boats.ts';
import { liftOverBook } from './boat-ui.ts';
import { L, esc, loc } from './text.ts';

export function mountHorseLeadUi(root: HTMLElement, getGame: () => Game): { update(game: Game): void } {
  const style = document.createElement('style');
  style.textContent = `
    #tf-lead-chips[hidden] { display: none !important; }
    #tf-lead-chips { position: fixed; z-index: 23; right: max(10px, env(safe-area-inset-right)); bottom: calc(max(10px, env(safe-area-inset-bottom)) + 166px); display: flex; flex-direction: row-reverse; gap: 6px; pointer-events: none; } /* right, above the action buttons: the chat dock owns the left at +148 */
    #tf-lead-chips button { pointer-events: auto; min-height: 44px; padding: 4px 14px; border-radius: 999px; border: 1px solid #e0b87a; background: #6b4f2e; color: #fff4e2;
      font: 700 15px Outfit, system-ui, sans-serif; box-shadow: 0 4px 16px rgba(0,0,0,.5); touch-action: manipulation; }
    #tf-lead-chips button[data-lead="off"] { background: #3a2f22; }
    @media (max-width: 420px) { #tf-lead-chips button { min-height: 40px; font-size: 13px; padding: 4px 10px; } }
  `;
  const box = document.createElement('div');
  box.id = 'tf-lead-chips';
  box.hidden = true;
  root.append(style, box);
  box.addEventListener('click', (ev) => {
    const el = (ev.target as HTMLElement).closest('[data-lead]') as HTMLElement | null;
    if (!el) return;
    const g = getGame();
    if (el.dataset.lead === 'on') g.command({ type: 'horseLead', horse: el.dataset.id, on: true });
    else g.command({ type: 'horseLead', on: false });
    sig = '';
  });
  let sig = '';
  return {
    update(game) {
      const st = game.state;
      liftOverBook(box);
      const inBoat = !!boatOf(st) || document.getElementById('tf-boat-chips')?.hidden === false; // B1/B2: the boat / ferry chips take this spot
      const rope = inBoat ? [] : leadOf(st);
      const pick = !inBoat && rope.length < LEAD.max ? leadPick(st) : null;
      const next = `${pick?.id ?? ''}|${rope.join(',')}|${loc()}`;
      if (next === sig) return;
      sig = next;
      box.hidden = !pick && !rope.length;
      if (box.hidden) {
        box.innerHTML = '';
        return;
      }
      const name = pick ? esc(horseName(horseIdentity(st, pick), loc())) : '';
      box.innerHTML =
        (pick ? `<button type="button" data-lead="on" data-id="${esc(pick.id)}">🪢 ${L('Повести', 'Lead')} ${name} · ${rope.length + 1}/${LEAD.max}</button>` : '') +
        (rope.length ? `<button type="button" data-lead="off">${L('Отвязать', 'Untie')} (${rope.length})</button>` : '');
    },
  };
}
