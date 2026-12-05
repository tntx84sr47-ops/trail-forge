/**
 * G136: village panel wages from `market.prod.earn` (ITEMS E08b ask).
 * Coins already sit in the village treasury; earn is the per-worker statistic.
 */
import type { GameState } from '@shared/types.ts';
import { ensureProd } from '@shared/production.ts';
import { getLocale, has, t } from '../../i18n';
import { esc } from './text.ts';

const profName = (p: string): string => (has(`vprof.${p}`) ? t(`vprof.${p}`) : p);

/** HTML block for the open village panel, or empty string when nobody has earned yet. */
export function villageWagesHtml(state: GameState, villageId: string): string {
  const earn = ensureProd(state).earn ?? {};
  const rows = state.npcs
    .filter((n) => n.villageId === villageId && (earn[n.id] ?? 0) > 0)
    .map((n) => ({ id: n.id, profession: n.profession, coins: Math.round(earn[n.id]!) }))
    .sort((a, b) => b.coins - a.coins || (a.id < b.id ? -1 : 1));
  if (!rows.length) {
    return `<h4 class="v-wages-h" data-vwages="0">${esc(t('village.wages'))}</h4><p class="muted v-wages-empty" data-vwages-empty="1">${esc(t('village.wages_none'))}</p>`;
  }
  const locale = getLocale();
  const coin = locale === 'ru' ? 'монет' : 'coins';
  const lis = rows
    .slice(0, 8)
    .map(
      (r) =>
        `<li class="v-wages-row" data-wid="${esc(r.id)}" data-wprof="${esc(r.profession)}" data-wcoins="${r.coins}"><span class="v-wages-prof">${esc(profName(r.profession))}</span> · <b>${r.coins}</b> ${esc(coin)}</li>`,
    )
    .join('');
  const more = rows.length > 8 ? `<li class="muted">+${rows.length - 8}</li>` : '';
  return `<h4 class="v-wages-h" data-vwages="${rows.length}">${esc(t('village.wages'))}</h4><ul class="v-wages">${lis}${more}</ul>`;
}
