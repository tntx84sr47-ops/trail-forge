/**
 * LEAD G-4 — the "Needs" tab of the village board (shared/village-needs.ts): the goods this village wishes for this period, how
 * much it pays (and the usual price), progress, what I carry, and one-tap delivery (1 / all I have, up to what is left).
 */
import type { Game } from '@shared/types.ts';
import { needsView } from '@shared/village-needs.ts';
import { gi } from '../gicon';
import { ensureItemsCss } from './items-art.ts';
import { L, esc, nameOf, txId } from './text.ts';
import { t } from '../../i18n';

const CSS = `
.tf-needs { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 6px; }
.tf-need { display: grid; grid-template-columns: 36px 1fr auto; gap: 2px 8px; align-items: center; padding: 6px 8px; border-radius: 10px; background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.18); }
.tf-need.done { opacity: .6; }
.tf-need .gi { width: 32px; height: 32px; grid-row: span 3; }
.tf-need b { font-size: 15px; }
.tf-need small { font-size: 12px; opacity: .85; }
.tf-need .nd-bar { height: 6px; border-radius: 999px; background: rgba(255,255,255,.12); overflow: hidden; }
.tf-need .nd-bar i { display: block; height: 100%; background: #7dba6a; }
.tf-need .nd-act { grid-column: 3; grid-row: 1 / span 3; display: flex; flex-direction: column; gap: 4px; }
.tf-need button { min-width: 72px; min-height: 44px; border-radius: 10px; border: 1px solid #c4a15a; background: rgba(196,161,90,.3); color: #fff1c9; font: 700 14px Outfit, system-ui, sans-serif; }
.tf-need button:disabled { opacity: .45; border-color: rgba(255,255,255,.2); background: var(--btn, #2b3a2e); }
.tf-needs-note { margin: 4px 0 0; font-size: 13px; opacity: .8; }
.tf-stand { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 0 0 6px; padding: 6px 10px; border-radius: 10px; background: rgba(196,161,90,.16); border: 1px solid rgba(196,161,90,.45); font-size: 13px; }
.tf-stand b { color: #fff1c9; font-size: 15px; }
.tf-stand .st-bar { flex: 1 1 80px; height: 6px; border-radius: 999px; background: rgba(255,255,255,.12); overflow: hidden; }
.tf-stand .st-bar i { display: block; height: 100%; background: #e8bd68; }
.tf-council { margin-top: 8px; padding: 6px 8px; border-radius: 10px; border: 1px dashed rgba(196,161,90,.6); }
.tf-council h5 { margin: 0 0 4px; font-size: 13px; }
.tf-council .tf-cl { display: flex; flex-wrap: wrap; gap: 6px; }
.tf-council button { min-height: 44px; border-radius: 10px; border: 1px solid rgba(255,255,255,.25); background: var(--btn, #2b3a2e); color: var(--ink, #eef3ea); font: 600 13px Outfit, system-ui, sans-serif; padding: 0 10px; }
.tf-council button.on { background: rgba(196,161,90,.4); border-color: #c4a15a; }
.tf-council button:disabled { opacity: .5; }
`;

export function needsSig(g: Game, villageId: string): string {
  return JSON.stringify(needsView(g.state, g.state.activeId, villageId));
}

export function needsBody(g: Game, villageId: string): { scroll: string; foot: string } {
  ensureItemsCss('lead-needs-css', CSS);
  const v = needsView(g.state, g.state.activeId, villageId);
  const mins = Math.max(1, Math.round(v.resetIn / 60));
  const cards = v.needs
    .map((w) => {
      const left = w.qty - w.got;
      const can = Math.min(left, w.have);
      const pct = Math.round((w.got / w.qty) * 100);
      const act = w.done
        ? `<span class="nd-act"><small>✅ ${L('Готово', 'Done')}</small></span>`
        : `<span class="nd-act"><button type="button" data-nd="give" data-item="${esc(w.item)}" data-n="1" ${can >= 1 ? '' : 'disabled'}>${L('Сдать', 'Give')} 1</button>${can > 1 ? `<button type="button" data-nd="give" data-item="${esc(w.item)}" data-n="${can}">${L('Сдать', 'Give')} ${can}</button>` : ''}</span>`;
      return `<div class="tf-need${w.done ? ' done' : ''}" data-need="${esc(w.item)}">${gi(w.item)}<b>${esc(nameOf(w.item))} · ${w.got}/${w.qty}</b><small>${L('Платят', 'Pays')} <b>${w.pay} 🪙</b> ${L('(обычно', '(usually')} ${w.fair}) · ${L('у вас', 'you have')} ${w.have}</small><div class="nd-bar"><i style="width:${pct}%"></i></div>${act}</div>`;
    })
    .join('');
  const st = v.standing;
  const perks = [L('цена желаний +10 %', 'wishes pay +10 %'), L('+20 % и ещё одно желание', '+20 % and one more wish'), L('место в совете', 'a council seat')];
  const perk = st.level >= 4 ? perks[2] : st.level >= 3 ? perks[1] : st.level >= 2 ? perks[0] : '';
  const nextPerk = st.level < 2 ? perks[0] : st.level < 3 ? perks[1] : st.level < 4 ? perks[2] : '';
  const stand = `<div class="tf-stand" data-standing="${st.level}"><span>${L('Положение в деревне', 'Standing')}: <b>${esc(t('standing.' + st.key))}</b></span><span class="st-bar"><i style="width:${st.next ? Math.round((st.rel / st.next) * 100) : 100}%"></i></span><span>${st.rel}${st.next ? '/' + st.next : ''}${perk ? ' · ' + esc(perk) : ''}${st.next && nextPerk ? ` · ${L('дальше', 'next')}: ${esc(nextPerk)}` : ''}</span></div>`;
  const council = v.council.length
    ? `<div class="tf-council" data-council><h5>🪑 ${L('Совет деревни: выбери первое желание на этот час', 'Village council: choose the first wish for this hour')}</h5><div class="tf-cl">${v.council.map((c) => `<button type="button" data-nd="council" data-item="${esc(c.item)}" class="${v.chosen === c.item ? 'on' : ''}" ${v.chosen ? 'disabled' : ''}>${gi(c.item)} ${esc(nameOf(c.item))}</button>`).join('')}</div></div>`
    : '';
  const scroll = `${stand}<div class="tf-needs">${cards || `<p class="tf-needs-note">${L('Деревне сейчас ничего не нужно', 'The village needs nothing right now')}</p>`}</div>
    ${council}<p class="tf-needs-note">${L('Деревня платит больше за то, чего не делает сама. Товар можно сдать здесь или продать жителям из своей лавки рядом.', 'The village pays more for what it cannot make. Give goods here, or sell them to villagers from your stall nearby.')}</p>`;
  const foot = `<div class="tf-board-foot"><span>${L('Казна деревни', 'Village treasury')}: <b>${v.treasury} 🪙</b> · ${L('новые нужды через', 'new wishes in')} ${mins} ${L('мин', 'min')}</span></div>`;
  return { scroll, foot };
}

/** " (2)" — open wishes of the village, for the tab label. */
export function openNeeds(g: Game, villageId: string | null): string {
  if (!villageId) return '';
  const n = needsView(g.state, g.state.activeId, villageId).needs.filter((w) => !w.done).length;
  return n ? ` (${n})` : '';
}

/** A tap inside the Needs tab. */
export function needsClick(g: Game, el: HTMLElement, villageId: string): void {
  if (el.dataset.nd === 'council') {
    const ci = el.dataset.item;
    if (ci) g.command({ type: 'needCouncil', villageId, item: ci, txId: txId(g.state.activeId) } as never);
    return;
  }
  if (el.dataset.nd !== 'give') return;
  const item = el.dataset.item;
  const n = Number(el.dataset.n);
  if (!item || !(n >= 1)) return;
  g.command({ type: 'needDeliver', villageId, item, qty: n, txId: txId(g.state.activeId) } as never);
}
