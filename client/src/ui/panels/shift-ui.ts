/** LEAD G-5c: the "stand in the crew" card of a workshop panel (shared by the sawmill and the other workshops). */
import type { Game } from '@shared/types.ts';
import { SHIFT_RANK_CAP, shiftInfo } from '@shared/shop-work.ts';
import { L } from './text.ts';
import { ensureItemsCss } from './items-art.ts';

const CSS = `.tf-site-shift { display: grid; gap: 4px; justify-items: start; margin: 4px 0; } .tf-site-shift button { width: auto; padding-inline: 14px; }`;

const TRADE: Record<string, [string, string]> = { smith: ['Кузнец', 'Smith'], tailor: ['Портной', 'Tailor'], woodcutter: ['Лесоруб', 'Woodcutter'], miner: ['Шахтёр', 'Miner'], forager: ['Собиратель', 'Forager'] };
export const tradeName = (p?: string): string => (p && TRADE[p] ? L(TRADE[p]![0], TRADE[p]![1]) : '');
/** Signature part: re-render when the post changes. */
export const shiftSig = (g: Game, site: string): string => {
  const i = shiftInfo(g.state, g.state.activeId, site);
  return `${i.on}:${i.rank}:${i.mentor}`;
};
/** `attr` is the panel's own data attribute (`data-ws` / `data-sm`); the click handler turns attr="shift" into a jobShift command. */
export function shiftHtml(g: Game, site: string, attr: string): string {
  ensureItemsCss('lead-shift-css', CSS);
  const i = shiftInfo(g.state, g.state.activeId, site);
  const learn = i.prof ? `${L('учит', 'teaches')}: ${tradeName(i.prof)} · ${L('ранг', 'rank')} ${i.rank}${i.capped ? ` (${L('азы пройдены, дальше — своими руками', 'basics done, mastery comes from making things')})` : ` ${L('из', 'of')} ${SHIFT_RANK_CAP}`}` : '';
  return `<div class="tf-site-shift" data-shift-card><button type="button" class="tf-site-go${i.on ? '' : ' claim'}" ${attr}="shift">🧑‍🔧 ${i.on ? L('Выйти из бригады', 'Leave the crew') : L('Встать в бригаду', 'Join the crew')}</button><small class="tf-site-muted">${L('Вы работаете вместе с бригадой и быстрее делаете заказ', 'You work with the crew and the job goes faster')}${learn ? ` · ${learn}` : ''}${i.mentor ? ` · 🎓 ${L('наставник рядом: опыт ×2', 'mentor beside you: XP x2')}` : ''}</small></div>`;
}
