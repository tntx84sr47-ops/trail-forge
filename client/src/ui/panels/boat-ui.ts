/**
 * WQ3 B1 — boat chips: at a lake shore with planks "Build a boat · 8 planks"; next to a boat "Row" (yours) or "Sit in";
 * in a boat "Get out". Rowing itself uses the normal move stick (shared/world/boats.ts). The build chip only checks the
 * lake here (the client has no river model); the server decides and explains with a toast when there is no water.
 * WQ3 B2: on a pier "⛴ Ferry · 1 coin" while the ferry waits there, otherwise "⛴ Ferry in N s" (taps explain the wait).
 * W6a: riding up on your horse the chip reads "⛴ Ferry + horse · 2 coins" (the horse crosses with you).
 * W6b: horses on your rope come too: "⛴ Ferry + 3 horses · 4 coins".
 * W86 (S-40a6759): in the last FERRY_CALL_S seconds before it casts off the chip calls "⛴ All aboard! Ferry · 1 coin" and pulses.
 */

/** W86: seconds before the ferry casts off when its chip starts calling «All aboard!». */
export const FERRY_CALL_S = 5;

/** The pier you stand on (from the piers the ferry carries), with the seconds until the ferry waits there and, while it
 *  waits, the seconds until it casts off (W86). */
function atPier(game: Game): { eta: number; leave: number } | null {
  const st = game.state;
  const f = st.boats?.find((b) => b.id === FERRY_ID);
  const p = st.player.position;
  const q = f?.piers?.find((r) => Math.hypot(r.moor.x - p.x, r.moor.z - p.z) <= FERRY.boardM || Math.hypot(r.shore.x - p.x, r.shore.z - p.z) <= 4);
  if (!q || !f?.piers) return null;
  const eta = Math.ceil(ferryEta(f.piers, st.simTime, q.id));
  return { eta, leave: eta === 0 ? Math.ceil(ferryAt(f.piers, st.simTime).next) : 0 };
}
import type { Game } from '@shared/types.ts';
import { plainTotal } from '@shared/inventory.ts';
import { BOAT, boardable, boatOf } from '@shared/world/boats.ts';
import { FERRY, FERRY_ID, ferryAt, ferryEta, ferryTicket } from '@shared/world/docks.ts';
import { L } from './text.ts';


/** W6a/W6b: the ferry chip's name for you and the horses that come along. */
function ferryLabel(horses: number, cart = false): string {
  if (cart) return L('Паром с лошадью и телегой', 'Ferry + horse + cart'); // W59 (S-94ec81a)
  if (horses <= 0) return L('Паром', 'Ferry');
  if (horses === 1) return L('Паром с лошадью', 'Ferry + horse');
  return L(`Паром с лошадьми (${horses})`, `Ferry + ${horses} horses`);
}

function coins(n: number): string {
  const ru = n % 10 === 1 && n % 100 !== 11 ? 'монета' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'монеты' : 'монет';
  return `${n} ${L(ru, n === 1 ? 'coin' : 'coins')}`;
}

function nearLake(game: Game): boolean {
  const p = game.state.player.position;
  if (game.heightAt(p.x, p.z) < game.waterLevel - 0.3) return false; // you are in the water already
  for (let r = 2; r <= 8; r += 2) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      if (game.heightAt(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r) < game.waterLevel - BOAT.buildDepth) return true;
    }
  }
  return false;
}

/** The Lakeside exchange chip (.tf-book-chip, right +148) shares this edge: while it shows, sit just left of it. */
/** W8: a window covers the right / left chip spots (any game panel, the craft sheet, storage, a workshop sheet). */
export function windowOpen(game: Game): boolean {
  if (game.state.panel != null) return true;
  // these sheets stay in the DOM when closed: only a shown one counts
  return Array.from(document.querySelectorAll<HTMLElement>('.craft-sheet, #tf-storage, .tf-ws-sheet')).some((el) => el.getClientRects().length > 0);
}

export function liftOverBook(box: HTMLElement): void {
  const book = document.querySelector('.tf-book-chip') as HTMLElement | null;
  const r = book && !book.hidden ? book.getBoundingClientRect() : null;
  const want = r && r.width > 0 ? `${Math.round(window.innerWidth - r.left + 8)}px` : '';
  if (box.style.right !== want) box.style.right = want;
}

export function mountBoatUi(root: HTMLElement, getGame: () => Game): { update(game: Game): void } {
  const style = document.createElement('style');
  style.textContent = `
    #tf-boat-chips[hidden] { display: none !important; }
    #tf-boat-chips { position: fixed; z-index: 23; right: max(10px, env(safe-area-inset-right)); bottom: calc(max(10px, env(safe-area-inset-bottom)) + 166px); display: flex; flex-direction: row-reverse; gap: 6px; pointer-events: none; } /* right edge, outside story dialogs (same spot as the rope chips, which hide in a boat) */
    #tf-boat-chips button { pointer-events: auto; min-height: 44px; padding: 4px 14px; border-radius: 999px; border: 1px solid #9cc7d9; background: #2f5a6b; color: #eef8fb;
      font: 700 15px Outfit, system-ui, sans-serif; box-shadow: 0 4px 16px rgba(0,0,0,.5); touch-action: manipulation; }
    @media (max-width: 420px) { #tf-boat-chips button { min-height: 40px; font-size: 13px; padding: 4px 10px; } }
    #tf-boat-chips button.tf-ferry-call { background: #b8742a; border-color: #ffd58a; animation: tf-ferry-call 0.8s ease-in-out infinite alternate; } /* W86 */
    @keyframes tf-ferry-call { from { transform: scale(1); } to { transform: scale(1.07); } }
    @media (prefers-reduced-motion: reduce) { #tf-boat-chips button.tf-ferry-call { animation: none; } }
  `;
  const box = document.createElement('div');
  box.id = 'tf-boat-chips';
  box.hidden = true;
  root.append(style, box);
  box.addEventListener('click', (ev) => {
    const el = (ev.target as HTMLElement).closest('[data-boat]') as HTMLElement | null;
    if (!el) return;
    const g = getGame();
    const a = el.dataset.boat;
    if (a === 'build') g.command({ type: 'boatBuild' });
    if (a === 'board') g.command({ type: 'boatBoard', boat: el.dataset.id });
    if (a === 'leave') g.command({ type: 'boatLeave' });
    if (a === 'ferry') g.command({ type: 'ferryBoard' });
    sig = '';
  });
  let sig = '';
  let tick = 0;
  return {
    update(game) {
      if (++tick % 6 !== 0 && sig) return; // ~10 Hz is plenty for chips
      liftOverBook(box);
      const st = game.state;
      const covered = windowOpen(game); // W8: never over an open window
      const inBoat = covered ? undefined : boatOf(st);
      const pier = inBoat || covered ? null : atPier(game);
      const ticket = ferryTicket(st); // W59: horses, the cart, the fare — what ferryBoard charges
      const horses = ticket.horses;
      const b = inBoat || pier || covered ? null : boardable(st);
      const build = !covered && !inBoat && !b && !pier && !st.player.mounted && plainTotal(st.inventory, 'plank') >= BOAT.planks && nearLake(game);
      const call = !!pier && pier.eta === 0 && pier.leave <= FERRY_CALL_S; // W86
      const next = `${inBoat?.id ?? ''}|${inBoat?.rower === st.activeId}|${b?.id ?? ''}|${build}|${pier?.eta ?? ''}|${horses}|${ticket.fare}|${call}`;
      if (next === sig) return;
      sig = next;
      box.innerHTML = inBoat
        ? inBoat.id === FERRY_ID
          ? '' // the ferryman rows; riders step off at the other pier
          : `<button type="button" data-boat="leave">${L('Выйти из лодки', 'Get out')}</button>`
        : pier
          ? `<button type="button" data-boat="ferry" data-eta="${pier.eta}"${call ? ' data-call="1" class="tf-ferry-call"' : ''}>⛴ ${call ? `${L('Отплываем!', 'All aboard!')} ` : ''}${pier.eta === 0 ? `${ferryLabel(horses, ticket.cart)} · ${coins(ticket.fare)}` : `${L('Паром через', 'Ferry in')} ${pier.eta} ${L('с', 's')}`}</button>`
          : b
          ? `<button type="button" data-boat="board" data-id="${b.id}">🚣 ${b.owner === st.activeId ? L('Сесть на вёсла', 'Row') : L('Сесть в лодку', 'Sit in')}</button>`
          : build
            ? `<button type="button" data-boat="build">🛶 ${L('Построить лодку', 'Build a boat')} · ${BOAT.planks} ${L('досок', 'planks')}</button>`
            : '';
      box.hidden = !box.innerHTML;
    },
  };
}
