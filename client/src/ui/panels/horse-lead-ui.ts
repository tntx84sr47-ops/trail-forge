/**
 * WQ3 H5a — rope chips: next to one of your own horses a chip ties it to your rope ("Lead · 1/3"); while you lead a
 * string a second chip unties them all, and they wait where they are. The string itself walks in
 * shared/world/horse-lead.ts; the rope is drawn by client/src/render/world2/horse-rope.ts.
 * WQ3 H7: at a hitching rail the same spot offers "Tie at the rail" (the ridden horse, the rope or the nearest own horse)
 * and "Untie from the rail (n)" for your horses tied there (shared/world/horse-hitch.ts).
 * WQ3 H8: on foot next to the family cart: "Hitch <horse>" (a tamed horse near the cart; the existing 'hitchCart') and,
 * once hitched, "Unhitch the cart" (shared/world/cart-tow.ts tows it).
 */
import type { Game } from '@shared/types.ts';
import { horseIdentity, horseName } from '@shared/world/horse-life.ts';
import { LEAD, leadOf, leadPick } from '@shared/world/horse-lead.ts';
import { boatOf } from '@shared/world/boats.ts';
import { HITCH, hitchCandidates, railAt, railHorses } from '@shared/world/horse-hitch.ts';
import { HCARE, HORSESHOE } from '@shared/world/horse-care.ts';
import { plainTotal } from '@shared/inventory.ts';
import { CART_TOW } from '@shared/world/cart-tow.ts';
import { liftOverBook, windowOpen } from './boat-ui.ts';
import { L, esc, loc } from './text.ts';

export function mountHorseLeadUi(root: HTMLElement, getGame: () => Game): { update(game: Game): void } {
  const style = document.createElement('style');
  style.textContent = `
    #tf-lead-chips[hidden] { display: none !important; }
    #tf-lead-chips { position: fixed; z-index: 23; right: max(10px, env(safe-area-inset-right)); bottom: calc(max(10px, env(safe-area-inset-bottom)) + 166px); display: flex; flex-direction: row-reverse; gap: 6px; pointer-events: none; } /* right, above the action buttons: the chat dock owns the left at +148 */
    #tf-lead-chips button { pointer-events: auto; min-height: 44px; padding: 4px 14px; border-radius: 999px; border: 1px solid #e0b87a; background: #6b4f2e; color: #fff4e2;
      font: 700 15px Outfit, system-ui, sans-serif; box-shadow: 0 4px 16px rgba(0,0,0,.5); touch-action: manipulation; }
    #tf-lead-chips button[data-lead="off"], #tf-lead-chips button[data-lead="unhitch"], #tf-lead-chips button[data-lead="cart-off"] { background: #3a2f22; }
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
    if (el.dataset.lead === 'shoe' && el.dataset.id) g.command({ type: 'horseCare', horse: el.dataset.id, op: 'shoe' });
    else if (el.dataset.lead === 'cart-on') g.command({ type: 'hitchCart' });
    else if (el.dataset.lead === 'cart-off') g.command({ type: 'cartUnhitch' });
    else if (el.dataset.lead === 'hitch') g.command({ type: 'horseHitch', on: true });
    else if (el.dataset.lead === 'unhitch') g.command({ type: 'horseHitch', on: false });
    else if (el.dataset.lead === 'on') g.command({ type: 'horseLead', horse: el.dataset.id, on: true });
    else g.command({ type: 'horseLead', on: false });
    sig = '';
  });
  let sig = '';
  return {
    update(game) {
      const st = game.state;
      liftOverBook(box);
      const covered = windowOpen(game); // W8: never over an open window (ITEMS request: the craft sheet's needs list)
      const inBoat = covered || !!boatOf(st) || document.getElementById('tf-boat-chips')?.hidden === false; // B1/B2: the boat / ferry chips take this spot
      const p = st.player.position;
      const rail = inBoat ? null : railAt(st, p.x, p.z);
      const tieable = rail ? hitchCandidates(st, rail).slice(0, Math.max(0, HITCH.slots - railHorses(st, rail).length)) : [];
      const tied = rail ? railHorses(st, rail).filter((h) => horseIdentity(st, h).owner === st.activeId) : [];
      const atRail = tieable.length > 0 || tied.length > 0;
      // H8: on foot at the cart (a ridden horse is not hitched from the saddle)
      const cart = st.cart;
      const atCart = !inBoat && !atRail && !st.player.mounted && !!cart && Math.hypot(cart.x - p.x, cart.z - p.z) <= CART_TOW.reach;
      const team = atCart && !cart!.hitchedHorseId ? st.horses.find((h) => h.tamed && Math.hypot(h.x - cart!.x, h.z - cart!.z) < CART_TOW.reach) : undefined;
      const cartChip = atCart && (!!cart!.hitchedHorseId || !!team);
      const rope = inBoat || atRail || cartChip ? [] : leadOf(st);
      const pick = !inBoat && !atRail && !cartChip && rope.length < LEAD.max ? leadPick(st) : null;
      const shoes = plainTotal(st.inventory, HORSESHOE) >= HCARE.shoes;
      const next = `${covered}|${pick?.id ?? ''}|${rope.join(',')}|${tieable.map((h) => h.id).join(',')}|${tied.length}|${shoes}|${cartChip ? `${cart!.hitchedHorseId ?? ''}:${team?.id ?? ''}` : ''}|${loc()}`;
      if (next === sig) return;
      sig = next;
      box.hidden = !pick && !rope.length && !atRail && !cartChip;
      if (box.hidden) {
        box.innerHTML = '';
        return;
      }
      if (atRail) {
        const first = tieable[0] ? esc(horseName(horseIdentity(st, tieable[0]), loc())) : '';
        box.innerHTML =
          (tieable.length ? `<button type="button" data-lead="hitch">🐴 ${L('Привязать', 'Tie up')} ${first}${tieable.length > 1 ? ` +${tieable.length - 1}` : ''}</button>` : '') +
          (tied.length ? `<button type="button" data-lead="unhitch">${L('Отвязать от коновязи', 'Untie from the rail')} (${tied.length})</button>` : '') +
          (tied.length && shoes ? `<button type="button" data-lead="shoe" data-id="${esc(tied[0]!.id)}">🧲 ${L('Подковать', 'Shoe')} ${esc(horseName(horseIdentity(st, tied[0]!), loc()))}</button>` : ''); // H6c
        return;
      }
      if (cartChip) {
        box.innerHTML = cart!.hitchedHorseId
          ? `<button type="button" data-lead="cart-off">${L('Отцепить телегу', 'Unhitch the cart')}</button>`
          : `<button type="button" data-lead="cart-on">🛒 ${L('Запрячь', 'Hitch')} ${esc(horseName(horseIdentity(st, team!), loc()))}</button>`;
        return;
      }
      const name = pick ? esc(horseName(horseIdentity(st, pick), loc())) : '';
      box.innerHTML =
        (pick ? `<button type="button" data-lead="on" data-id="${esc(pick.id)}">🪢 ${L('Повести', 'Lead')} ${name} · ${rope.length + 1}/${LEAD.max}</button>` : '') +
        (rope.length ? `<button type="button" data-lead="off">${L('Отвязать', 'Untie')} (${rope.length})</button>` : '');
    },
  };
}
