/**
 * ITEMS I-D8 (S-5806a62) — «🔎 find an item» box above the family table in My storage → 👪 Family.
 * Type a few letters; every matching item lists who holds it and where (bag / saddlebag / village box with the
 * distance / on sale). Read-only. Logic: shared/item-find.ts. Hosted by items-storage.ts through ITEMS hook lines.
 */
import type { Game } from '@shared/types.ts';
import { findItems, FIND_MIN_CHARS, type FindHit } from '@shared/item-find.ts';
import { villageMarket } from '@shared/market.ts';
import ruJson from '../../i18n/ru.json';
import enJson from '../../i18n/en.json';
import { gi } from '../gicon';
import { L, esc, memberName, nameOf } from './text.ts';

const vName = (g: Game, v: string): string => {
  const n = villageMarket(g.state, v)?.name as { ru: string; en: string } | undefined;
  return n ? L(n.ru, n.en) : v;
};

/** Both language names of an item so «топор» and «axe» find the same thing in either UI language. */
type Dict = { [k: string]: string };
const DICTS: Dict[] = [ruJson as Dict, enJson as Dict];
function namesOf(id: string): string[] {
  const out: string[] = [];
  for (const d of DICTS) for (const k of ['item.' + id, 'bld.' + id]) if (d[k]) out.push(d[k]!);
  return out;
}

function hitHtml(g: Game, h: FindHit): string {
  const who = `${g.state.players?.[h.pid]?.profile === 'child' ? '🧒' : '🧑'} ${esc(memberName(g.state, h.pid))}`;
  const grade = h.g !== undefined ? ` <i>G${h.g}${h.dur !== undefined ? ` · ${Math.round(h.dur)}` : ''}</i>` : '';
  const dist = h.dist === null || h.dist === undefined ? '' : ` · ${Math.round(h.dist)} ${L('м', 'm')}`;
  const where =
    h.where === 'bag' ? `🎒 ${L('в сумке', 'in the bag')}`
    : h.where === 'saddlebag' ? `🐴 ${L('в сумке лошади', 'in the saddlebag')}`
    : h.where === 'box' ? `📦 ${esc(vName(g, h.village ?? ''))}${dist}`
    : `🏷 ${L('на продаже', 'on sale')}: ${esc(vName(g, h.village ?? ''))}${dist}`;
  return `<p class="st-l" data-find-hit="${h.where}" data-st="who" data-pid="${esc(h.pid)}">${who} · ${where} · ×${h.qty}${grade}</p>`;
}

/** The result list for `q` ('' = a hint). */
export function findResultsHtml(g: Game, q: string): string {
  if (q.trim().length < FIND_MIN_CHARS) return `<p class="tf-site-muted" data-find-hint="1">${L('Введите хотя бы 2 буквы: например «топор».', 'Type at least 2 letters, e.g. “axe”.')}</p>`;
  const groups = findItems(g.state, q, namesOf);
  if (!groups.length) return `<p class="tf-site-muted" data-find-none="1">${L('Такого предмета нет.', 'No such item.')}</p>`;
  return groups
    .map((grp) => {
      const body = grp.hits.length ? grp.hits.map((h) => hitHtml(g, h)).join('') : `<p class="tf-site-muted">${L('Ни у кого нет.', 'Nobody has it.')}</p>`;
      return `<div class="st-find-g" data-find-item="${esc(grp.item)}"><div class="st-vh"><b>${gi(grp.item)} ${esc(nameOf(grp.item))}</b><small>${L('всего', 'total')} ${grp.total}</small></div>${body}</div>`;
    })
    .join('');
}

export function findBoxHtml(g: Game, q: string): string {
  return `<div class="st-find" data-st-findbox="1"><label>🔎 <input type="search" data-st-find="1" value="${esc(q)}" maxlength="24" autocomplete="off" placeholder="${esc(L('Найти предмет: у кого он и где', 'Find an item: who has it and where'))}"></label><div data-st-find-out="1">${findResultsHtml(g, q)}</div></div>`;
}

export const ITEMS_FIND_CSS = `
#tf-storage .st-find{margin:0 0 8px}
#tf-storage .st-find input{width:min(360px,70%);min-height:40px;padding:4px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.25);color:inherit;font:600 14px/1.2 system-ui,sans-serif}
#tf-storage .st-find-g{padding:4px 0;border-bottom:1px solid rgba(255,255,255,.08)}
#tf-storage .st-find-g .st-l{margin:2px 0 2px 8px;cursor:pointer;min-height:32px;display:flex;align-items:center}`;
