/**
 * LEAD S-3b396b9 — «where are her things?»: in My storage → 👪 Family, a tap on a member's row opens that member's own list,
 * read-only — bag, coins, saddlebag and what waits for them in each village box (with the village name and distance). A parent
 * helps a child find the axe without asking her to open menus. Nothing here moves anything; only the member takes their own goods.
 * Hosted by items-storage.ts through LEAD hook lines.
 */
import type { Game } from '@shared/types.ts';
import { acct, villageMarket } from '@shared/market.ts';
import { storageView } from '@shared/storage-view.ts';
import { gi } from '../gicon';
import { L, esc, memberName, nameOf } from './text.ts';

const vName = (g: Game, v: string): string => {
  const n = villageMarket(g.state, v)?.name as { ru: string; en: string } | undefined;
  return n ? L(n.ru, n.en) : v;
};

function sum(lines: ReadonlyArray<{ item: string; qty: number }>): Array<[string, number]> {
  const m = new Map<string, number>();
  for (const l of lines) m.set(l.item, (m.get(l.item) ?? 0) + l.qty);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

const chips = (rows: Array<[string, number]>): string =>
  rows.length ? rows.map(([id, q]) => `<span class="ms-it" title="${esc(nameOf(id))}">${gi(id)} ${esc(nameOf(id))} <b>×${q}</b></span>`).join('') : `<span class="ms-none">${L('пусто', 'empty')}</span>`;

/** The read-only list for member `pid`; '' when that member is not in this world. */
export function memberStorageHtml(g: Game, pid: string): string {
  const s = g.state;
  const a = acct(s, pid);
  if (!a || !s.players[pid] && pid !== s.activeId) return '';
  const v = storageView(s, pid);
  const parts: string[] = [];
  parts.push(`<div class="ms-row" data-ms="bag"><i>🎒 ${L('В сумке', 'In the bag')}</i>${chips(sum(a.inventory.map((r) => ({ item: r.id, qty: r.qty }))))}</div>`);
  parts.push(`<div class="ms-row" data-ms="coins"><i>🪙 ${L('Монеты', 'Coins')}</i><b>${a.coins}</b>${v.totals.coins ? ` · 📦🪙 ${v.totals.coins}` : ''}</div>`);
  if (v.saddlebag?.items.length) parts.push(`<div class="ms-row" data-ms="horse"><i>🐴 ${L('Переметная сума', 'Saddlebag')}</i>${chips(sum(v.saddlebag.items))}</div>`);
  for (const r of v.villages) {
    if (!r.waiting.length && !r.coins) continue;
    const where = r.dist === null ? '' : ` · ${Math.round(r.dist)} ${L('м', 'm')}`;
    parts.push(`<div class="ms-row" data-ms-v="${esc(r.v)}"><i>📦 ${esc(vName(g, r.v))}${where}</i>${chips(sum(r.waiting))}${r.coins ? ` · 🪙 ${r.coins}` : ''}</div>`);
  }
  return `<div class="tf-site-scroll" data-ms-who="${esc(pid)}">
    <div class="ms-head"><button type="button" data-st="who" data-pid="">← ${L('Семья', 'Family')}</button><b>${esc(memberName(s, pid))}</b><small>${L('только посмотреть — забирает сам', 'look only — they take their own things')}</small></div>
    ${parts.join('')}</div>`;
}

export const MEMBER_STORAGE_CSS = `
#tf-storage .ms-head{display:flex;align-items:center;gap:10px;margin:2px 0 6px;flex-wrap:wrap}
#tf-storage .ms-head button{min-height:40px;padding:4px 12px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:var(--btn,#2b3a2e);color:inherit;font:600 14px Outfit,system-ui,sans-serif}
#tf-storage .ms-head small{opacity:.7}
#tf-storage .ms-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:6px 2px;border-bottom:1px solid rgba(255,255,255,.08);font-size:14px}
#tf-storage .ms-row>i{font-style:normal;opacity:.85;min-width:150px}
#tf-storage .ms-it{white-space:nowrap}
#tf-storage .ms-none{opacity:.55}
#tf-storage .st-fam tr[data-st="who"]{cursor:pointer}
#tf-storage .st-fam tr[data-st="who"] td:first-child{text-decoration:underline dotted rgba(255,255,255,.4)}`;
