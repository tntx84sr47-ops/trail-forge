/**
 * LEAD — equipment screen UI (shared/loadout.ts + shared/gear-compare.ts). GEAR-UX-1.
 *  1. The paper doll inside the Backpack: clothing slots on the left (the existing `.gear-slot[data-gear]` buttons, tap = take off),
 *     the hero in the middle, the six HAND slots on the right (main, ranged, tool 1, tool 2, off hand, ammo). One mental model:
 *     "what is on me". Every slot shows a ▲ badge when the bag holds something better for it.
 *  2. "Better" is always visible, never a popup: ▲ badge + green frame on bag cells, ▲ on the slots, a green dot on the HUD bag
 *     button, a "▲ N better" filter, and a "vs worn" line with numbers on the item card (colour is never the only signal).
 *  3. Tap a hand slot = quick-swap menu (3 best with the delta, Best, Lock, Repair); presets row; long-press a hotbar cell = same menu.
 *  4. A "Low on stones" chip beside the hotbar. Nothing here ever swaps an item by itself.
 */
import { artIcon } from '../render/gfx/ui-art-icons.ts'; // ==== LEAD ==== ChatGPT UI icons
import type { Game, InvStack } from '@shared/types.ts';
import {
  loadoutView, candidates, ammoView, current, prefsOf, slotOf, PRESETS,
  type Cand, type LoadoutSlot, type PresetId, type SlotView,
} from '@shared/loadout.ts';
import { compareRow, upgrades, upgradesBySlot, STAT_KEYS, type Compare } from '@shared/gear-compare.ts';
import { t } from '../i18n';
import { esc } from './panels/text.ts';
import { itemIcon, gradeName, ensureItemsCss } from './panels/items-art.ts';
import { itemIco } from './gicon';
import { uiHoldsInput } from './input-hold.ts';
import { itemMax } from '@shared/repair.ts';

const nm = (id: string): string => { const k = 'item.' + id; const v = t(k); return v && v !== k ? v : id; };

/** Module UI state (not game state). */
const ui = { menu: null as LoadoutSlot | null, save: false, only: false, tab: 'items' as 'items' | 'gear' };

const CSS = `
.panel .eq-doll { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)) minmax(70px, .8fr) repeat(2, minmax(0, 1fr)); grid-auto-rows: minmax(54px, auto); gap: 5px; margin: 4px 0 4px; align-items: stretch; }
.panel .eq-doll .gear-slot, .eq-doll .ld-cell { position: relative; min-height: 54px; padding: 3px 2px 2px; font-size: 18px; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 1px; }
.panel .eq-doll .gear-slot small { font-size: 9px; line-height: 1.05; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.panel .eq-doll > [data-gear="head"] { grid-column: 1; grid-row: 1; } .panel .eq-doll > [data-gear="chest"] { grid-column: 1; grid-row: 2; } .panel .eq-doll > [data-gear="legs"] { grid-column: 1; grid-row: 3; }
.panel .eq-doll > [data-gear="hands"] { grid-column: 2; grid-row: 1; } .panel .eq-doll > [data-gear="feet"] { grid-column: 2; grid-row: 2; } .panel .eq-doll > [data-gear="bag"] { grid-column: 2; grid-row: 3; }
.panel .eq-doll > .eq-hero { grid-column: 3; grid-row: 1 / span 3; }
.panel .eq-doll > [data-ld="main"] { grid-column: 4; grid-row: 1; } .panel .eq-doll > [data-ld="off"] { grid-column: 5; grid-row: 1; }
.panel .eq-doll > [data-ld="ranged"] { grid-column: 4; grid-row: 2; } .panel .eq-doll > [data-ld="tool1"] { grid-column: 5; grid-row: 2; }
.panel .eq-doll > [data-ld="tool2"] { grid-column: 4; grid-row: 3; } .panel .eq-doll > [data-ld="ammo"] { grid-column: 5; grid-row: 3; }
.inv-tabs { display: flex; gap: 6px; margin: 2px 0 6px; align-items: stretch; }
.inv-tabs button { flex: 1 1 0; min-height: 44px; padding: 0 10px; border-radius: 12px; border: 1px solid rgba(255,255,255,.18); background: rgba(255,255,255,.06); color: #eef3ea; font: 700 14px Outfit, system-ui, sans-serif; touch-action: manipulation; position: relative; }
.inv-tabs button[aria-selected="true"] { background: #3d6b4a; border-color: #9fe08a; color: #fff; }
.inv-tabs button.only { flex: 0 0 auto; background: rgba(46,139,62,.25); border-color: #6fd36f; }
.inv-tabs button.only.on { background: #2e8b3e; }
.inv-tabs .ld-up { top: -5px; right: -3px; }
body:has(.panel .inv-tabs) .tf-gear, body:has(.panel .inv-tabs) .tf-gear-sheet { display: none !important; }
.panel:has(.inv-tabs) .pn-foot { display: none; }
@media (max-height: 520px) {
  #hud:has(#tf-gear:not([hidden])) #panel.panel:has(.inv-sum):has(.inv-tabs), #hud:has(#tf-gear) #panel.panel:has(.inv-tabs), .panel:has(.inv-tabs) { top: 6px !important; bottom: auto !important; max-height: calc(100vh - 12px) !important; max-height: calc(100dvh - 12px) !important; } /* the clothing strip is hidden here: no 80 px gap for it */
  .panel:has(.inv-tabs) .eq-doll { grid-auto-rows: minmax(44px, auto); gap: 4px; margin: 2px 0; }
  .panel:has(.inv-tabs) .eq-doll .gear-slot, .panel:has(.inv-tabs) .eq-doll .ld-cell { min-height: 44px; }
  .panel:has(.inv-tabs) .inv-sum { margin: 0 0 4px; font-size: 12px; }
  .panel:has(.inv-tabs) .inv-tabs { margin: 0 0 4px; }
  .panel:has(.inv-tabs) .eq-hero svg { height: 70px; }
}
.eq-hero { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; border-radius: 12px; background: rgba(255,255,255,.04); border: 1px dashed rgba(255,255,255,.14); font: 600 10px Outfit, system-ui, sans-serif; text-align: center; padding: 2px; }
.eq-hero svg { width: 46px; height: 92px; opacity: .8; }
.ld-vs svg, .ld-cell .ld-lock svg { vertical-align: -3px; }
.ld-vs.better svg { color: #6fd36a; } .ld-vs.different svg { color: #e0b45a; } .ld-vs svg[viewBox] { flex: none; }
.eq-hero button { min-height: 44px; padding: 0 8px; border-radius: 10px; font-weight: 800; background: #2e5a2a; color: #fff; border: 1px solid #6fb35a; touch-action: manipulation; }
.eq-hero button.on { background: #3d6b4a; outline: 2px solid #9fe08a; }
.eq-hero small { opacity: .8; }
.ld-cell { border-radius: 10px; border: 1px solid rgba(255,255,255,.16); background: rgba(255,255,255,.06); color: #eef3ea; font: 600 9px Outfit, system-ui, sans-serif; touch-action: manipulation; }
.ld-cell .ld-ico { height: 28px; display: grid; place-items: center; font-size: 22px; }
.ld-cell .ld-ico .it-ico, .ld-cell .ld-ico img, .ld-cell .ld-ico svg { transform: scale(.85); }
.ld-cell small { line-height: 1.05; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; opacity: .85; }
/* ==== L1 begin ==== RU slot/item names ("Основная рука", "Духовая трубка") were cut to "Основная …": wrap to two lines instead of one clipped line */
.eq-doll .ld-cell small { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: break-word; hyphens: auto; font-size: 10.5px; text-align: center; }
/* ==== L1 end ==== */
.ld-cell.has { border-color: rgba(125,186,106,.65); }
.ld-cell.hand { border-color: #c4a15a; background: rgba(196,161,90,.18); }
.ld-cell.open { border-color: #e6c46e; background: rgba(230,196,110,.22); }
.ld-cell.warn { border-color: #e0a63a; } .ld-cell.bad { border-color: #d9544d; } .ld-cell.low { border-color: #e0a63a; }
.ld-cell .ld-lock { position: absolute; top: 1px; left: 3px; font-size: 10px; }
.ld-cell .ld-key { position: absolute; bottom: 2px; left: 4px; font-size: 8px; opacity: .7; }
.ld-cell .ld-dur { position: absolute; left: 4px; right: 4px; bottom: 2px; height: 3px; border-radius: 2px; background: rgba(0,0,0,.45); overflow: hidden; }
.ld-cell .ld-dur i { display: block; height: 100%; background: #6fb35a; }
.ld-cell.warn .ld-dur i { background: #e0a63a; } .ld-cell.bad .ld-dur i { background: #d9544d; }
.ld-cell .ld-n { font-size: 11px; font-weight: 800; }
.ld-up { position: absolute; top: 1px; right: 2px; min-width: 16px; height: 16px; padding: 0 3px; border-radius: 8px; background: #2e8b3e; color: #fff; font: 800 10px/16px Outfit, system-ui, sans-serif; text-align: center; box-shadow: 0 0 0 2px rgba(10,14,12,.8); }
.ld-cell.up, .gear-slot.up { border-color: #6fd36f !important; box-shadow: 0 0 0 1px #6fd36f, 0 0 10px rgba(111,211,111,.45); }
.panel .grid .cell.better { border-color: #6fd36f; box-shadow: 0 0 0 1px #6fd36f, 0 0 10px rgba(111,211,111,.45); position: relative; }
.panel .grid .cell .ld-up { top: 2px; right: 3px; }
.ld-vs { margin: 4px 0 0; padding: 4px 8px; border-radius: 10px; font: 600 12px Outfit, system-ui, sans-serif; display: flex; flex-wrap: wrap; gap: 3px 8px; align-items: center; background: rgba(255,255,255,.06); }
.ld-vs.better { background: rgba(46,139,62,.25); } .ld-vs.worse { background: rgba(217,84,77,.2); } .ld-vs.different { background: rgba(224,166,58,.2); }
.ld-vs b { font-weight: 800; } .ld-vs .u { color: #9fe08a; } .ld-vs .d { color: #e88a7a; }
.ld-menu { margin-top: 6px; padding: 6px; border-radius: 12px; border: 1px solid rgba(196,161,90,.55); background: rgba(0,0,0,.35); display: grid; gap: 4px; }
.ld-menu h4 { margin: 0 0 2px; font-size: 13px; display: flex; justify-content: space-between; align-items: center; gap: 6px; }
.ld-opt { display: grid; grid-template-columns: 34px 1fr auto; gap: 8px; align-items: center; min-height: 44px; padding: 2px 8px; border-radius: 10px; border: 1px solid rgba(255,255,255,.14); background: rgba(255,255,255,.05); color: #eef3ea; text-align: left; font: 600 12px Outfit, system-ui, sans-serif; touch-action: manipulation; }
.ld-opt.now { border-color: #c4a15a; background: rgba(196,161,90,.16); } .ld-opt.broken { opacity: .6; }
.ld-opt small { display: block; opacity: .8; font-weight: 500; }
.ld-opt .ld-d { font-weight: 800; } .ld-opt .ld-d.up { color: #9fe08a; } .ld-opt .ld-d.down { color: #e88a7a; }
.ld-acts { display: flex; flex-wrap: wrap; gap: 5px; }
.ld-acts button, .ld-presets button { min-height: 44px; padding: 0 10px; border-radius: 10px; font-weight: 700; touch-action: manipulation; }
.ld-presets { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 5px; align-items: center; }
.ld-presets button.on { background: #3d6b4a; color: #fff; } .ld-presets button.save.on { background: #7a5a1e; }
.ld-chip { position: fixed; z-index: 62; pointer-events: auto; display: flex; gap: 3px; align-items: stretch; bottom: max(8px, env(safe-area-inset-bottom)); left: calc(50% + 150px); max-width: 168px; }
.ld-chip[hidden] { display: none !important; }
@media (max-width: 920px) { .ld-chip { left: 50%; transform: translateX(-50%); bottom: calc(max(8px, env(safe-area-inset-bottom)) + 54px); max-width: 190px; } }
.ld-chip button { min-height: 44px; border-radius: 12px; border: 1px solid #e0a63a; background: rgba(10,14,12,.92); color: #fff; font: 700 11px Outfit, system-ui, sans-serif; touch-action: manipulation; display: flex; align-items: center; gap: 4px; padding: 0 6px; }
.ld-chip .ld-ico { display: grid; place-items: center; width: 24px; height: 24px; font-size: 18px; }
.ld-chip button.main span.tx { display: grid; line-height: 1.1; text-align: left; } .ld-chip button.main span.tx small { font-weight: 600; opacity: .85; font-size: 10px; }
.ld-pop { position: fixed; z-index: 63; left: 50%; transform: translateX(-50%); bottom: calc(max(8px, env(safe-area-inset-bottom)) + 52px); width: min(300px, calc(100vw - 16px)); }
.ld-pop[hidden] { display: none !important; }
[data-act="bag"].ld-dot { position: relative; }
[data-act="bag"].ld-dot::after { content: '▲'; position: absolute; top: -3px; right: -3px; min-width: 18px; height: 18px; border-radius: 9px; background: #2e8b3e; color: #fff; font: 800 10px/18px Outfit, system-ui, sans-serif; text-align: center; box-shadow: 0 0 0 2px rgba(10,14,12,.85); }
`;

const rowOf = (c: Cand) => ({ id: c.id, g: c.g, ...(c.source === 'bag' && c.uid ? { dur: Math.round(c.dur * itemMax(c.id, c.g, c.sg)) } : {}) });
const iconOf = (c: Cand | null, slot: LoadoutSlot): string => {
  if (c) return itemIcon(rowOf(c) as never, 32);
  const ph = ({ main: '✊', ranged: '🏹', tool1: '🪓', tool2: '➰', off: '🏮', ammo: '🪨' } as const)[slot];
  return `<span style="opacity:.45">${ph}</span>`;
};
const durCls = (c: Cand | null): string => (!c ? '' : c.broken ? 'bad' : c.dur <= 0.25 ? 'warn' : '');
const slotLabel = (s: LoadoutSlot): string => t('ld.slot.' + s);
const betterN = (n: number): string => t('ld.better_n').replace('{n}', String(n));
const upBadge = (n: number): string => (n > 0 ? `<i class="ld-up" aria-label="${esc(betterN(n))}">▲${n > 1 ? n : ''}</i>` : '');

const deltaOf = (c: Cand, now: Cand | null): { txt: string; cls: string } => {
  if (!now || now.score <= 0) return { txt: '', cls: '' };
  const pct = Math.round((c.score / now.score - 1) * 100);
  const dg = c.g - now.g;
  const parts = [pct ? `${pct > 0 ? '+' : ''}${pct}%` : '', dg ? `${dg > 0 ? '+' : ''}${dg} ${t('ld.grade')}` : ''].filter(Boolean);
  return { txt: parts.join(' · '), cls: pct > 0 ? 'up' : pct < 0 ? 'down' : '' };
};

function cellHtml(v: SlotView, game: Game, ups: Partial<Record<string, number>>): string {
  const st = game.state;
  const open = ui.menu === v.slot ? ' open' : '';
  const lock = v.locked ? `<span class="ld-lock" aria-hidden="true">${artIcon('locked', 14)}</span>` : ''; // ==== LEAD ==== ChatGPT lock icon
  const n = ups[v.slot] ?? 0;
  const up = n > 0 ? ' up' : '';
  const badge = upBadge(n);
  if (v.slot === 'ammo') {
    const a = v.ammo ?? ammoView(st);
    const cnt = a?.free ? '∞' : String(a?.qty ?? 0);
    const id = a?.id ?? 'stone';
    return `<button type="button" class="ld-cell ammo has${a?.low ? ' low' : ''}${open}" data-ld="ammo" aria-label="${esc(slotLabel('ammo'))}: ${esc(nm(id))} ${esc(cnt)}">${lock}<span class="ld-ico">${itemIco(id)}</span><span class="ld-n">${esc(cnt)}</span><small>${esc(slotLabel('ammo'))}</small></button>`;
  }
  const c = v.now;
  const hand = c && st.hotbar[st.hotbarIndex] === c.id ? ' hand' : '';
  const dur = c && c.dur < 1 ? `<span class="ld-dur"><i style="width:${Math.round(c.dur * 100)}%"></i></span>` : '';
  const hb = c ? st.hotbar.indexOf(c.id as never) : -1;
  const key = hb >= 0 ? `<span class="ld-key" aria-hidden="true">${hb + 1}</span>` : '';
  return `<button type="button" class="ld-cell${c ? ' has' : ''}${hand}${open}${up} ${durCls(c)}" data-ld="${v.slot}" aria-label="${esc(slotLabel(v.slot))}: ${esc(c ? nm(c.id) : t('ld.empty'))}${n ? ', ' + esc(betterN(n)) : ''}">${lock}${badge}<span class="ld-ico">${iconOf(c, v.slot)}</span><small>${esc(c ? nm(c.id) : slotLabel(v.slot))}</small>${key}${dur}</button>`;
}

const HERO_SVG = artIcon('hero', 92); // ==== LEAD ==== ChatGPT ui-art-icons: the paper-doll silhouette (was a hand-drawn stick figure)

/** The six hand cells + the hero column, to place INSIDE the `.eq-doll` grid after the clothing buttons. */
export function dollExtrasHtml(game: Game): string {
  ensureItemsCss('ld-css', CSS);
  const ups = upgradesBySlot(game.state) as Partial<Record<string, number>>;
  const total = upgrades(game.state).length;
  const hero = `<div class="eq-hero">${HERO_SVG}${total > 0 ? `<button type="button" class="${ui.only ? 'on' : ''}" data-ld-only="1" aria-pressed="${ui.only}">▲ ${esc(betterN(total))}</button>` : `<small>${esc(t('ld.all_best'))}</small>`}</div>`;
  return loadoutView(game.state).map((v) => cellHtml(v, game, ups)).join('') + hero;
}

/** Under the doll: the open quick-swap menu and the presets row. */
export function dollToolbarHtml(game: Game): string {
  const st = game.state;
  const pr = prefsOf(st);
  const presets = PRESETS.map((p) => `<button type="button" class="${pr.preset === p ? 'on' : ''}" data-ld-preset="${p}">${esc(t('ld.preset.' + p))}</button>`).join('');
  return `<div data-ld-wrap="1">
    ${ui.menu ? swapMenuHtml(game, ui.menu) : ''}
    <div class="ld-presets"><button type="button" data-ld-best="all">${esc(t('ld.best_all'))}</button>${presets}<button type="button" class="save${ui.save ? ' on' : ''}" data-ld-save="1" aria-pressed="${ui.save}">${esc(ui.save ? t('ld.save_tap') : t('ld.save'))}</button></div>
  </div>`;
}

/** The quick-swap menu for one hand slot: up to the 3 best other candidates + the current one, Best / Lock / Repair. */
export function swapMenuHtml(game: Game, slot: LoadoutSlot): string {
  const st = game.state;
  const lock = (prefsOf(st).lock ?? []).includes(slot);
  const head = `<h4><span>${esc(slotLabel(slot))}</span><span class="ld-acts"><button type="button" data-ld-lock="${slot}" aria-pressed="${lock}">${lock ? '🔓 ' + esc(t('ld.unlock')) : '🔒 ' + esc(t('ld.lock'))}</button></span></h4>`;
  if (slot === 'ammo') {
    const a = ammoView(st)!;
    return `<div class="ld-menu" data-ld-menu="ammo">${head}<p class="muted" style="margin:0">${esc(nm(a.id))}: ${a.free ? '∞' : a.qty}${a.low ? ' — ' + esc(t('ld.low_ammo')) : ''}</p><p class="muted" style="margin:0;font-size:11px">${esc(t('ld.ammo_hint'))}</p></div>`;
  }
  const now = current(st, slot);
  const list = candidates(st, slot);
  const shown = [...list.filter((c) => c.key === now?.key), ...list.filter((c) => c.key !== now?.key).slice(0, 3)];
  const opts = shown.length
    ? shown
        .map((c) => {
          const isNow = c.key === now?.key;
          const d = isNow ? { txt: '', cls: '' } : deltaOf(c, now);
          const sub = c.broken ? t('ld.broken') : `${gradeName(c.g)}${c.dur < 1 ? ` · ${Math.round(c.dur * 100)}%` : ''}`;
          return `<button type="button" class="ld-opt${isNow ? ' now' : ''}${c.broken ? ' broken' : ''}" data-ld-eq="${slot}" data-key="${esc(c.key)}"${c.broken ? ' aria-disabled="true"' : ''}><span>${itemIcon(rowOf(c) as never, 32)}</span><span><b>${esc(nm(c.id))}</b><small>${esc(sub)}</small></span><span class="ld-d ${d.cls}">${isNow ? '✓ ' + esc(t('ld.in_hand')) : d.cls === 'up' ? '▲ ' + esc(d.txt) : esc(d.txt)}</span></button>`;
        })
        .join('')
    : `<p class="muted" style="margin:0">${esc(t('ld.none'))}</p>`;
  const needRepair = !!now && now.dur < 0.9;
  return `<div class="ld-menu" data-ld-menu="${slot}">${head}${opts}<div class="ld-acts"><button type="button" data-ld-best="${slot}">${esc(t('ld.best'))}</button>${needRepair ? `<button type="button" data-ld-repair="${slot}">🔧 ${esc(t('ld.repair'))}</button>` : ''}</div></div>`;
}

// ------------------------------------------------------------------------------- bag cells and the item card

/** Bag row index → comparison, for the rows that beat what is worn / held. */
export function betterIdx(game: Game): Map<number, Compare> {
  return new Map(upgrades(game.state).map((u) => [u.idx, u.cmp]));
}
/** Whether the "▲ better" filter is on. */
export const onlyBetter = (): boolean => ui.only;
export const bagTab = (): 'items' | 'gear' => ui.tab;

/** The two tabs of the Backpack window: Items (the bag grid, default) and Worn (paper doll + hand slots). One ✕, no strip, no footer Close. */
export function bagTabsHtml(game: Game, used: number, cap: number): string {
  ensureItemsCss('ld-css', CSS);
  const total = upgrades(game.state).length;
  const tab = (id: 'items' | 'gear', label: string, extra = ''): string =>
    `<button type="button" role="tab" data-inv-tab="${id}" aria-selected="${ui.tab === id}">${esc(label)}${extra}</button>`;
  const only = ui.tab === 'items' && total > 0 ? `<button type="button" class="only${ui.only ? ' on' : ''}" data-ld-only="1" aria-pressed="${ui.only}">▲ ${esc(betterN(total))}</button>` : '';
  return `<div class="inv-tabs" role="tablist">${tab('items', `${t('inv.tab.items')} ${used}/${cap}`)}${tab('gear', t('inv.tab.gear'), ui.tab === 'items' ? upBadge(total) : '')}${only}</div>`;
}
/** Badge for a bag cell that is better than what is worn. */
export const cellBadge = (better: boolean): string => (better ? upBadge(1) : '');

const STAT_LABEL: Record<string, string> = { armor: 'ld.stat.armor', warmth: 'ld.stat.warmth', bagSlots: 'ld.stat.bag', mobility: 'ld.stat.mobility' };

/** "vs worn / in hand" line for the item card: words and numbers, never colour alone. */
export function compareHtml(game: Game, sel: InvStack): string {
  const c = compareRow(game.state, sel);
  if (!c || c.verdict === 'same') return '';
  const headIcon = c.verdict === 'better' ? artIcon('better', 16) : c.verdict === 'worse' ? '▼' : artIcon('different', 16); // ==== LEAD ==== ChatGPT badges
  const head = c.verdict === 'better' ? t('ld.vs.better') : c.verdict === 'worse' ? t('ld.vs.worse') : t('ld.vs.different');
  const where = c.kind === 'wear' ? t('slot.' + c.slot) : t('ld.slot.' + c.slot);
  const parts: string[] = [];
  if (c.fills) parts.push(`<span class="u">${esc(t('ld.vs.empty'))}</span>`);
  if (c.kind === 'wear') {
    for (const k of STAT_KEYS) {
      const d = c.stats[k];
      if (d) parts.push(`<span class="${d > 0 ? 'u' : 'd'}">${esc(t(STAT_LABEL[k]!))} ${d > 0 ? '+' : ''}${d}${d > 0 ? ' ▲' : ' ▼'}</span>`);
    }
  } else {
    if (c.pct) parts.push(`<span class="${c.pct > 0 ? 'u' : 'd'}">${c.pct > 0 ? '+' : ''}${c.pct}%${c.pct > 0 ? ' ▲' : ' ▼'}</span>`);
    if (c.grade) parts.push(`<span class="${c.grade > 0 ? 'u' : 'd'}">${c.grade > 0 ? '+' : ''}${c.grade} ${esc(t('ld.grade'))}</span>`);
  }
  if (c.broken) parts.push(`<span class="d">${artIcon('broken', 14)} ${esc(t('ld.broken'))}</span>`); // ==== LEAD ====
  return `<div class="ld-vs ${c.verdict}" role="note"><b>${headIcon} ${esc(head)}</b><span>${esc(where)}</span>${parts.join('')}</div>`;
}

/** Number of upgrades in the bag (for the filter and the HUD dot). */
export const upgradeCount = (game: Game): number => upgrades(game.state).length;

/** Wear-slot badge: number of better pieces in the bag for a clothing slot. */
export function wearBadge(game: Game, slot: string): string {
  return upBadge((upgradesBySlot(game.state) as Partial<Record<string, number>>)[slot] ?? 0);
}
export const wearUpClass = (game: Game, slot: string): string => (((upgradesBySlot(game.state) as Partial<Record<string, number>>)[slot] ?? 0) > 0 ? ' up' : '');

/** Wire the loadout parts inside `host` (the Backpack panel). `rerender` redraws the panel. */
export function bindLoadout(host: HTMLElement, game: Game, rerender: () => void): void {
  const cmd = (c: Record<string, unknown>) => game.command({ type: 'loadout', ...c } as never);
  host.querySelectorAll<HTMLElement>('[data-ld]').forEach((el) =>
    el.addEventListener('click', () => {
      const s = el.dataset.ld as LoadoutSlot;
      ui.menu = ui.menu === s ? null : s;
      rerender();
      if (ui.menu) requestAnimationFrame(() => document.querySelector('[data-ld-menu]')?.scrollIntoView({ block: 'nearest' }));
    }),
  );
  host.querySelectorAll<HTMLElement>('[data-ld-eq]').forEach((el) =>
    el.addEventListener('click', () => {
      if (el.getAttribute('aria-disabled') === 'true') return;
      cmd({ op: 'equip', slot: el.dataset.ldEq, key: el.dataset.key });
      ui.menu = null;
      rerender();
    }),
  );
  host.querySelectorAll<HTMLElement>('[data-ld-lock]').forEach((el) => el.addEventListener('click', () => { cmd({ op: 'lock', slot: el.dataset.ldLock }); rerender(); }));
  host.querySelectorAll<HTMLElement>('[data-ld-best]').forEach((el) =>
    el.addEventListener('click', () => {
      const s = el.dataset.ldBest!;
      cmd(s === 'all' ? { op: 'best' } : { op: 'best', slot: s });
      ui.menu = null;
      rerender();
    }),
  );
  host.querySelectorAll<HTMLElement>('[data-ld-repair]').forEach((el) =>
    el.addEventListener('click', () => {
      const c = current(game.state, el.dataset.ldRepair as LoadoutSlot);
      if (c) game.command(c.uid ? ({ type: 'repairItem', uid: c.uid } as never) : ({ type: 'repairItem', tool: c.id } as never));
      rerender();
    }),
  );
  host.querySelectorAll<HTMLElement>('[data-ld-preset]').forEach((el) =>
    el.addEventListener('click', () => {
      const p = el.dataset.ldPreset as PresetId;
      cmd({ op: ui.save ? 'save' : 'preset', name: p });
      if (ui.save) { ui.save = false; prefsOf(game.state).preset = p; }
      rerender();
    }),
  );
  host.querySelectorAll<HTMLElement>('[data-inv-tab]').forEach((el) => el.addEventListener('click', () => { ui.tab = el.dataset.invTab === 'gear' ? 'gear' : 'items'; ui.menu = null; rerender(); }));
  host.querySelector<HTMLElement>('[data-ld-save]')?.addEventListener('click', () => { ui.save = !ui.save; rerender(); });
  host.querySelector<HTMLElement>('[data-ld-only]')?.addEventListener('click', () => { ui.only = !ui.only; rerender(); });
}

// ------------------------------------------------------------------------------- HUD: low-ammo chip, bag dot, long-press

export interface LoadoutUi { update(g: Game): void }

export function mountLoadoutChip(root: HTMLElement, getGame: () => Game): LoadoutUi {
  ensureItemsCss('ld-css', CSS);
  const chip = document.createElement('div');
  chip.className = 'ld-chip';
  chip.id = 'tf-loadout-chip';
  chip.hidden = true;
  const pop = document.createElement('div');
  pop.className = 'ld-pop';
  pop.id = 'tf-loadout-pop';
  pop.hidden = true;
  root.append(chip, pop);
  let sig = '';
  let dotN = -1;

  const closePop = () => { pop.hidden = true; pop.innerHTML = ''; };
  const openPop = (slot: LoadoutSlot) => {
    const g = getGame();
    const draw = () => { pop.innerHTML = swapMenuHtml(g, slot); bindLoadout(pop, g, draw); };
    draw();
    pop.hidden = false;
    pop.querySelectorAll('[data-ld-eq],[data-ld-best]').forEach((el) => el.addEventListener('click', closePop));
  };

  chip.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    e.stopPropagation();
    getGame().command({ type: 'openPanel', panel: 'inventory' } as never);
    sig = '';
  });
  chip.addEventListener('pointerdown', (e) => e.stopPropagation());

  const bar = root.querySelector('#hotbar') as HTMLElement | null;
  if (bar) {
    let timer = 0;
    let sx = 0, sy = 0;
    const cancel = () => { if (timer) { window.clearTimeout(timer); timer = 0; } };
    bar.addEventListener('pointerdown', (e) => {
      const cell = (e.target as HTMLElement).closest('[data-h]') as HTMLElement | null;
      if (!cell) return;
      sx = e.clientX; sy = e.clientY;
      cancel();
      timer = window.setTimeout(() => {
        timer = 0;
        const slot = slotOf(getGame().state.hotbar[Number(cell.dataset.h)]);
        if (slot && slot !== 'ammo') openPop(slot);
      }, 450);
    });
    bar.addEventListener('pointermove', (e) => { if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) bar.addEventListener(ev, cancel);
    root.addEventListener('pointerdown', (e) => { if (!pop.hidden && !(e.target as HTMLElement).closest('#tf-loadout-pop')) closePop(); }, true);
  }

  const bagBtn = root.querySelector('[data-act="bag"]') as HTMLElement | null;
  return {
    update(g) {
      const st = g.state;
      // a green ▲ on the HUD bag button while something in the bag beats what is worn / held (no popup, nothing swaps)
      const n = st.panel === 'inventory' ? 0 : upgradeCount(g);
      if (bagBtn && n !== dotN) { dotN = n; bagBtn.classList.toggle('ld-dot', n > 0); bagBtn.setAttribute('data-ld-better', String(n)); }
      const quiet = !!st.panel || !!st.dialog || !!st.player.aiming || uiHoldsInput(st);
      if (quiet) { if (!chip.hidden) { chip.hidden = true; sig = ''; } if (st.panel && !pop.hidden) closePop(); return; }
      const a = ammoView(st);
      const ranged = current(st, 'ranged');
      const hold = !!ranged && st.hotbar[st.hotbarIndex] === ranged.id;
      const low = hold && !!a && a.low && ranged!.id === 'sling';
      const next = low ? `l:${a!.qty}` : '';
      if (next === sig && (next === '' ? chip.hidden : !chip.hidden)) return;
      sig = next;
      if (!next) { chip.hidden = true; return; }
      chip.innerHTML = `<button type="button" class="main" data-ld-chip="low"><span class="ld-ico">${itemIco('stone')}</span><span class="tx">${esc(t('ld.low_ammo'))}<small>${a!.qty}</small></span></button>`;
      chip.hidden = false;
    },
  };
}
