/**
 * LEAD S-e8a914e — «Подарить монеты» rows inside the family store sheet (family-ui.ts hosts them through 4 LEAD hook lines).
 * One row per other member of the world: their name, their piggy bank / wallet, and 1 / 5 / 10 buttons that give that many
 * of YOUR coins (shared/coin-gift.ts: idempotent txId, total conserved, works when they are offline).
 */
import type { Game, GameState } from '@shared/types.ts';
import { giftRefusal, purseKind } from '@shared/coin-gift.ts';
import { acct } from '@shared/market.ts';
import { L, esc, localToast, memberName, txId } from './text.ts';
import { giftLogHtml, giftLogSig } from './items-gift-log.ts'; // ==== ITEMS ==== I-D9

const AMOUNTS = [1, 5, 10] as const;

const purseWord = (s: GameState, pid: string): string => (purseKind(s, pid) === 'piggy' ? L('🐷 копилка', '🐷 piggy bank') : L('👛 кошелёк', '👛 wallet'));

/** The label of the active member's own coins in the coins row («копилка» for a child, «кошелёк» for a grown-up). */
export function myPurseLabel(s: GameState): string {
  return purseWord(s, s.activeId);
}

const others = (s: GameState): string[] => Object.keys(s.players).filter((id) => id !== s.activeId && acct(s, id)).sort();

/** Changes when any number on the gift rows changes (family-ui compares it before re-rendering). */
export function giftSig(s: GameState): string {
  return others(s).map((id) => `${id}:${acct(s, id)!.coins}`).join(',') + '|' + giftLogSig(s); // ==== ITEMS ==== I-D9
}

export function giftRowsHtml(s: GameState): string {
  const ids = others(s);
  if (!ids.length) return '';
  const rows = ids
    .map((id) => {
      const btns = AMOUNTS.map((n) => {
        const ok = !giftRefusal(s, s.activeId, { to: id, coins: n });
        return `<button type="button" data-fm="gift" data-to="${esc(id)}" data-n="${n}" ${ok ? '' : 'disabled'}>🎁 ${n}</button>`;
      }).join('');
      return `<div class="tf-family-row tf-gift-row" data-gift-to="${esc(id)}">
        <span><b>${esc(memberName(s, id))}</b> · ${purseWord(s, id)} ${acct(s, id)!.coins}</span>${btns}</div>`;
    })
    .join('');
  return `<h4>${L('Подарить монеты', 'Give coins')}</h4>${rows}${giftLogHtml(s)}`; // ==== ITEMS ==== I-D9
}

/** Click on a 🎁 button: gives the coins; a refusal already shows its own toast from the game. */
export function giftClick(el: HTMLElement, g: Game): void {
  const to = el.dataset.to ?? '';
  const n = Number(el.dataset.n) || 0;
  if (!g.command({ type: 'coinGift', to, coins: n, txId: txId(g.state.activeId) })) localToast(L('Монеты не подарены', 'Coins not given'));
}
