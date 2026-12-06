/**
 * ITEMS I-A1: why a side of the exchange is empty, in words (owner: instead of a bare "No liquidity"). The book itself always
 * has caravan quotes at a hub (shared/orderbook.ts CARAVAN); a side is empty only when a caravan was bought out / filled up,
 * so the text names the item and when the next caravan arrives (exchangeView.restock.inSec).
 */
import type { ExchangeView, Side } from '@shared/orderbook.ts';
import { L, nameOf } from './text.ts';

export function exchangeWhy(view: ExchangeView, side: Side): string {
  const item = nameOf(view.item);
  const sec = view.restock?.inSec;
  if (sec === null || sec === undefined) return L('Здесь нет биржи: торгуют в двух главных деревнях региона', 'No exchange here: trading happens at the two hub villages');
  const min = Math.max(1, Math.ceil(sec / 60));
  return side === 'buy'
    ? L(`Сейчас здесь никто не продаёт: ${item}. Следующий караван через ${min} мин`, `Nobody sells ${item} here right now. Next caravan in ${min} min`)
    : L(`Сейчас здесь никто не покупает: ${item}. Следующий караван через ${min} мин`, `Nobody buys ${item} here right now. Next caravan in ${min} min`);
}
