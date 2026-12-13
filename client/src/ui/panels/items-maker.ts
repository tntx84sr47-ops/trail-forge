/** ITEMS C2-8: «Made by Jacqueline · Expert · Tailor» for the item card. Logic: shared/maker-mark.ts. Read-only. */
import type { GameState, InvStack } from '@shared/types.ts';
import { makerMark } from '@shared/maker-mark.ts';
import { getLocale, t } from '../../i18n';
import { esc, memberName } from './text.ts';

export function makerHtml(st: GameState, row: InvStack): string {
  const m = makerMark(st, row);
  if (!m) return '';
  if (m.village) { // I-H14: «Bought in Meadow»
    const v = st.villages?.find((x) => x.id === m.village);
    const name = v?.name ? (getLocale() === 'ru' ? v.name.ru : v.name.en) : m.village;
    return `<small data-maker="${esc(m.by)}" data-bought="${esc(m.village)}">${esc(t('items.bought_in'))}: ${esc(name)}</small>`;
  }
  const who = m.member ? memberName(st, m.by) : m.by;
  const rank = m.title && m.prof ? ` · ${t('prof.title.' + m.title)} · ${t('prof.' + m.prof)}` : '';
  return `<small data-maker="${esc(m.by)}">${esc(t('items.made_by'))}: ${esc(who)}${esc(rank)}</small>`;
}
