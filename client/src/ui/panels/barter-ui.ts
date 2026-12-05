/**
 * G47 barter panel helpers (dialog trade tab). Hide non-transferable uid/graded rows,
 * map refuse reasons to distinct toast keys, show an overpay hint when give ≫ take.
 * Pure UI — shared/economy applyTrade stays the authority.
 */
import { applyTrade, unitPrice, sellableAmount } from '@shared/economy.ts';
import type { VillageState } from '@shared/villages/types.ts';
import type { InvStack } from '@shared/types.ts';

/** Same rule as shared/economy plainRow (not exported there). */
export function isBarterPlain(r: { uid?: string; g?: number; dur?: number }): boolean {
  return r.uid === undefined && r.g === undefined && r.dur === undefined;
}

/** Toast key for a refused barter — never collapse unfair/empty/reserve into toast.need. */
export function barterRefuseToast(reason: string | undefined): string {
  switch (reason) {
    case 'unfair':
      return 'toast.barter_unfair';
    case 'empty':
      return 'toast.barter_empty';
    case 'reserve':
      return 'toast.barter_reserve';
    case 'stock':
      return 'toast.barter_stock';
    case 'need':
      return 'toast.need';
    default:
      return 'toast.need';
  }
}

/** Give side clearly outweighs take (player overpays). */
export function barterOverpay(valueGive: number, valueTake: number): boolean {
  if (valueGive <= 0 || valueTake <= 0) return false;
  return valueGive > valueTake * 1.25 + 1e-9;
}

/** Aggregate plain bag qty per item id (uid/graded rows excluded). */
export function barterGiveQty(inv: InvStack[]): { id: string; qty: number }[] {
  const map = new Map<string, number>();
  for (const s of inv) {
    if (!isBarterPlain(s) || s.qty <= 0) continue;
    map.set(s.id, (map.get(s.id) ?? 0) + s.qty);
  }
  return [...map.entries()].map(([id, qty]) => ({ id, qty }));
}

export interface TradeBodyOpts {
  village: VillageState;
  inventory: InvStack[];
  offer: { give: Partial<Record<string, number>>; take: Partial<Record<string, number>> };
  relation: number;
  ico: (icon: string) => string;
  itemIcon: (id: string) => string;
  t: (key: string) => string;
}

/** HTML for the dialog trade tab body (cols + bar). No Back button — hud footer owns nav. */
export function tradeBodyHtml(o: TradeBodyOpts): string {
  const { village: v, inventory, offer: off, relation: rel, ico, itemIcon, t } = o;
  const row = (side: 'give' | 'take', id: string, icon: string, have: number, price: number) => {
    const cur = off[side][id] ?? 0;
    return `<div class="tr-row${cur > 0 ? ' on' : ''}" data-barter-row="${side}:${id}">
      <span class="tr-ic">${icon}</span>
      <span class="tr-nm">${t('item.' + id)}<small>×${have} · ${price.toFixed(1)}</small></span>
      <button type="button" class="tr-b" data-tp="${side}:${id}:-1" aria-label="−" ${cur <= 0 ? 'disabled' : ''}>−</button>
      <b class="tr-n">${cur}</b>
      <button type="button" class="tr-b" data-tp="${side}:${id}:1" aria-label="+" ${cur >= have ? 'disabled' : ''}>+</button>
    </div>`;
  };
  const inv = barterGiveQty(inventory)
    .map((s) => row('give', s.id, ico(itemIcon(s.id)), s.qty, unitPrice(v, s.id, rel, 'sell')))
    .join('');
  const stockKeys = ['wood', 'stone', 'fiber', 'food', 'hide', 'tools', 'goods'] as const;
  const stock = stockKeys
    .map((k) => {
      const sell = sellableAmount(v, k);
      return sell <= 0 ? '' : row('take', k, ico(itemIcon(k)), sell, unitPrice(v, k, rel, 'buy'));
    })
    .join('');
  const check = applyTrade(v, inventory, off, rel);
  const fair = check.ok && check.valueGive >= check.valueTake * 0.8;
  const any = Object.keys(off.give).length + Object.keys(off.take).length > 0;
  const over = barterOverpay(check.valueGive, check.valueTake);
  const why =
    !check.ok && any
      ? `<p class="tr-why bad" data-barter-why="${check.reason ?? 'need'}">${t(barterRefuseToast(check.reason))}</p>`
      : over
        ? `<p class="tr-why muted" data-barter-overpay="1">${t('dialog.overpay')}</p>`
        : '';
  return `<div class="trade-cols" data-barter="1">
      <div><h4>${t('dialog.bag')}</h4>${inv || '—'}</div>
      <div><h4>${t('dialog.stock')}</h4>${stock || '—'}</div>
    </div>
    <div class="trade-bar">
      <span class="${fair ? 'ok' : 'bad'}" data-barter-values="${check.valueGive.toFixed(1)}:${check.valueTake.toFixed(1)}" data-barter-footer="1">${barterFooterLabel(t, check.valueGive, check.valueTake)}</span>
      <button type="button" class="tr-go" data-tc="1" ${check.ok && any ? '' : 'disabled'}>${t('dialog.exchange')}</button>
    </div>${why}`;
}

/** WORLD G47 ask: «51.2 ↔ 2.7» → «you give 51 · ask 3» (whole coins). */
export function barterFooterLabel(t: (key: string) => string, give: number, take: number): string {
  const g = Math.round(give);
  const a = Math.round(take);
  const raw = t('dialog.give_ask');
  if (raw === 'dialog.give_ask') return `${g} ↔ ${a}`;
  return raw.replace('{g}', String(g)).replace('{a}', String(a));
}
