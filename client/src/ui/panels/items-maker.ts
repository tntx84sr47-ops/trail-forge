/** ITEMS C2-8: «Made by Jacqueline · Expert · Tailor» for the item card. Logic: shared/maker-mark.ts. Read-only. */
import type { GameState, InvStack } from '@shared/types.ts';
import { makerMark } from '@shared/maker-mark.ts';
import { t } from '../../i18n';
import { esc, memberName } from './text.ts';

export function makerHtml(st: GameState, row: InvStack): string {
  const m = makerMark(st, row);
  if (!m) return '';
  const who = m.member ? memberName(st, m.by) : m.by;
  const rank = m.title && m.prof ? ` · ${t('prof.title.' + m.title)} · ${t('prof.' + m.prof)}` : '';
  return `<small data-maker="${esc(m.by)}">${esc(t('items.made_by'))}: ${esc(who)}${esc(rank)}</small>`;
}
