/**
 * ITEMS I-D9 (S-124bfe4) — the last 5 gifts (coins; since I-D11 also items handed over in a one-sided exchange) under «Give coins» in the family sheet (who gave how much to whom, and when).
 * Hosted by LEAD's coin-gift-ui.ts through 3 marked lines. Logic: shared/gift-log.ts. Read-only.
 */
import type { GameState } from '@shared/types.ts';
import { recentGifts } from '@shared/gift-log.ts';
import { L, esc, memberName, nameOf } from './text.ts';

const ago = (s: GameState, t: number): string => {
  const m = Math.max(0, Math.floor((s.simTime - t) / 60));
  return m < 1 ? L('только что', 'just now') : m < 60 ? `${m} ${L('мин назад', 'min ago')}` : `${Math.floor(m / 60)} ${L('ч назад', 'h ago')}`;
};

/** Changes when a new gift is logged (family-ui compares it before re-rendering). */
export function giftLogSig(s: GameState): string {
  return recentGifts(s).map((x) => `${x.t}${x.from}${x.to}${x.coins}${x.item ? x.item.id + x.item.qty + x.item.more : ''}`).join(',');
}

export function giftLogHtml(s: GameState): string {
  const rows = recentGifts(s);
  if (!rows.length) return '';
  return `<div class="tf-gift-log" data-gift-log="1"><h4>${L('Последние подарки', 'Last gifts')}</h4>${rows
    .map((x) => `<p data-gift-line="1">🎁 <b>${esc(memberName(s, x.from))}</b> → <b>${esc(memberName(s, x.to))}</b> · ${x.item ? `${esc(nameOf(x.item.id))} ×${x.item.qty}${x.item.more ? ` +${x.item.more}` : ''}` : `🪙 ${x.coins}`} · <i>${ago(s, x.t)}</i></p>`)
    .join('')}</div>`;
}
