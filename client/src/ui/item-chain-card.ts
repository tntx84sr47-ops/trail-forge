/**
 * LEAD G-2 chain viewer card (docs/design/GUILD-ECONOMY-1.md §4.4): inside the bag's item card, a closed "⛓ Chain" fold:
 * what makes this item (raw → intermediate, with have/need), where a village workshop makes it, and what it is used for.
 * Pure HTML from shared/item-chain.ts; nothing is sent, saved or spent. RU + EN texts live here.
 */
import { itemChain, chainRows, type ItemChain } from '../../../shared/item-chain.ts';
import { planChain } from '../../../shared/craft-chain.ts';
import type { GameState } from '../../../shared/types.ts';
import { ITEMS } from '../../../shared/data.ts';
import { L, esc, nameOf } from './panels/text.ts';

const STATION: Record<string, [string, string]> = {
  workbench: ['верстак', 'workbench'],
  furnace: ['печь', 'furnace'],
  forge: ['кузница', 'forge'],
  campfire: ['костёр', 'campfire'],
  loom: ['ткацкий станок', 'loom'],
};
const SITE: Record<string, [string, string]> = {
  sawmill: ['лесопилка', 'Sawmill'], tannery: ['кожевня', 'Tannery'], ropewalk: ['канатная', 'Ropewalk'],
  weaver: ['ткацкая', 'Weaver'], kiln: ['печь для угля', 'Kiln'], mill: ['мельница', 'Mill'],
  bakery: ['пекарня', 'Bakery'], smelter: ['плавильня', 'Smelter'], brickworks: ['кирпичный завод', 'Brickworks'], forge: ['кузница', 'Forge'],
};
const pick = (m: Record<string, [string, string]>, k: string): string => { const v = m[k]; return v ? L(v[0], v[1]) : k.replace(/_/g, ' '); };
const ico = (id: string): string => String((ITEMS[id] as { icon?: string } | undefined)?.icon ?? '');

/** True when the card has anything to say (a maker, a workshop or a use). */
export const hasChain = (c: ItemChain): boolean => !!c.makes || c.shops.length > 0 || c.usedIn.length > 0 || c.eat;

/** `usesOnly`: for the craft sheet, which already lists the recipe's inputs: only workshops, uses and price. */
export function chainCardHtml(state: GameState, id: string, usesOnly = false): string {
  const c = itemChain(state, id);
  if (!hasChain(c)) return '';
  const rows = chainRows(c);
  const make = usesOnly ? '' : c.makes
    ? `<div class="ch-sec"><b>${L('Из чего', 'Made from')}</b>${c.makes.station ? ` <small>(${esc(pick(STATION, c.makes.station))})</small>` : ''}` +
      rows.map(({ depth, node }) => {
        const ok = node.have >= node.qty;
        return `<div class="ch-row" style="margin-left:${depth * 14}px">${esc(ico(node.id))} ${esc(nameOf(node.id))} <small class="${ok ? 'ch-ok' : 'ch-no'}">${node.have}/${node.qty}${ok ? ' ✓' : ''}</small>${node.recipeId && depth < 2 ? ` <small>${node.station ? esc(pick(STATION, node.station)) : L('руками', 'by hand')}</small>` : ''}</div>`;
      }).join('') + '</div>'
    : `<div class="ch-sec"><b>${L('Из чего', 'Made from')}</b> <small>${L('добывается или находится', 'gathered or found')}</small></div>`;
  const shops = c.shops.length
    ? `<div class="ch-sec"><b>${L('Делают в деревнях', 'Village workshops')}</b> ${c.shops.map((s) => esc(pick(SITE, s.site))).join(', ')}</div>`
    : '';
  const used = c.usedIn.length
    ? `<div class="ch-sec"><b>${L('Для чего нужно', 'Used for')}</b> ${c.usedIn.map((u) => `${esc(ico(u.output))} ${esc(nameOf(u.output))}`).join(' · ')}</div>`
    : '';
  const eat = c.eat ? `<div class="ch-sec"><small>${L('Можно съесть или выпить', 'Can be eaten or drunk')}</small></div>` : '';
  // one tap: queue the whole chain from what the bag holds (the same craftChain command as the craft sheet)
  let btn = '';
  if (!usesOnly && c.makes?.recipeId && rows.length) {
    const plan = planChain(state, c.makes.recipeId, 1);
    btn = `<div class="ch-sec"><button type="button" class="ok" data-chain-make="${esc(c.makes.recipeId)}" ${plan.ok && !plan.farStations.length ? '' : 'disabled'}>⛓ ${L('Сделать всю цепочку', 'Make the whole chain')}</button>${plan.ok ? (plan.farStations.length ? ` <small>${L('нужна станция рядом: ', 'station needed nearby: ')}${esc(pick(STATION, plan.farStations[0]!))}</small>` : '') : ` <small>${L('не хватает материалов', 'missing materials')}</small>`}</div>`;
  }
  const price = `<div class="ch-sec"><small>${L('Обычная цена', 'Usually')} ≈ ${Math.round(c.price * 10) / 10} ${L('монет', 'coins')}</small></div>`;
  return `<details class="ch-card" data-chain-card="${esc(id)}"><summary>⛓ ${usesOnly ? L('Для чего это', 'What it is for') : L('Цепочка', 'Chain')}</summary>${make}${shops}${used}${eat}${btn}${price}</details>`;
}

let cssDone = false;
/** One small style block, added once; safe to call on every render. */
export function ensureChainCss(): void {
  if (cssDone || typeof document === 'undefined') return;
  cssDone = true;
  const s = document.createElement('style');
  s.id = 'lead-chain-css';
  s.textContent = '.ch-card{margin:6px 0;font-size:12px}.ch-card summary{min-height:32px;display:flex;align-items:center;cursor:pointer}.ch-sec{margin:3px 0}.ch-row{white-space:nowrap}.ch-ok{color:#7fd48a}.ch-no{color:#e6a35a}';
  document.head.append(s);
}
