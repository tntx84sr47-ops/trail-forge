/** LEAD G-2: "Made from / Used for" lines under the selected item in the bag (one read of shared/item-chain.ts). */
import type { GameState, InvStack } from '@shared/types.ts';
import { madeFrom, usedFor } from '@shared/item-chain.ts';
import { esc } from '../gicon';
import { t, getLocale } from '../../i18n';

const nm = (id: string): string => t('item.' + id);
const L = { ru: { from: 'Делается из', at: 'у', used: 'Нужно для' }, en: { from: 'Made from', at: 'at', used: 'Used for' } };

export function chainHtml(sel: InvStack | undefined, st: GameState): string {
  if (!sel) return '';
  const l = L[getLocale() === 'ru' ? 'ru' : 'en'];
  const made = madeFrom(st, sel.id)[0];
  const uses = usedFor(st, sel.id);
  if (!made && !uses.length) return '';
  const a = made ? `<div>${esc(l.from)}: ${Object.entries(made.cost).map(([id, n]) => `${esc(nm(id))} ×${n}`).join(', ')}${made.station ? ` (${esc(l.at)} ${esc(nm(made.station))})` : ''}</div>` : '';
  const b = uses.length ? `<div>${esc(l.used)}: ${uses.map((u) => `${esc(nm(u.output))} ×${u.need}`).join(', ')}</div>` : '';
  return `<div class="ix-chain" data-items-chain><small>${a}${b}</small></div>`;
}
