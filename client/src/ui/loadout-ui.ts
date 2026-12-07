/**
 * LEAD — loadout UI (shared/loadout.ts). Three pieces, one file, hook lines only in the hot files:
 *  1. `loadoutHtml` / `bindLoadout`: the typed-slot row inside the Backpack panel (main, ranged, tool 1, tool 2, off, ammo),
 *     durability bar on each slot, lock mark, tap = quick-swap menu (3 best, stat delta, Best / Lock / Repair), presets row.
 *  2. `mountLoadoutChip`: the one-tap "Equip better?" chip beside the hotbar (never while aiming / holding Fire / a panel is
 *     open) and the "low ammo" chip. A chip never swaps by itself.
 *  3. Long-press on a hotbar cell opens the same quick-swap menu above the hotbar.
 * Everything is text + icon (not colour only), 44 px targets, RU/EN.
 */
import type { Game } from '@shared/types.ts';
import {
  loadoutView, candidates, betterOffers, offerBlocked, ammoView, current, prefsOf, slotOf, PRESETS,
  type Cand, type LoadoutSlot, type PresetId, type SlotView,
} from '@shared/loadout.ts';
import { t } from '../i18n';
import { esc } from './panels/text.ts';
import { itemIcon, gradeName, ensureItemsCss } from './panels/items-art.ts';
import { itemIco } from './gicon';
import { uiHoldsInput } from './input-hold.ts';
import { itemMax } from '@shared/repair.ts';

const nm = (id: string): string => { const k = 'item.' + id; const v = t(k); return v && v !== k ? v : id; };

/** Module UI state (not game state): which slot's menu is open, and the "save into preset" mode. */
const ui = { menu: null as LoadoutSlot | null, save: false };

const CSS = `
.ld-wrap { margin: 4px 0 6px; }
.panel .ld-wrap ~ .inv-gear { gap: 4px; margin: 2px 0 4px; } .panel .ld-wrap ~ .inv-gear .gear-slot { min-height: 40px; padding: 2px; font-size: 16px; } .panel .ld-wrap ~ .inv-gear .gear-slot small { font-size: 9px; }
.ld-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; opacity: .85; margin-bottom: 3px; }
.ld-row { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 5px; }
.ld-cell { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 1px; min-height: 58px; padding: 3px 2px 2px; border-radius: 10px; border: 1px solid rgba(255,255,255,.16); background: rgba(255,255,255,.06); color: #eef3ea; font: 600 9px Outfit, system-ui, sans-serif; touch-action: manipulation; }
.ld-cell .ld-ico { height: 28px; display: grid; place-items: center; font-size: 22px; }
.ld-cell .ld-ico .it-ico, .ld-cell .ld-ico img, .ld-cell .ld-ico svg { transform: scale(.85); }
.ld-cell small { line-height: 1.05; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; opacity: .85; }
.ld-cell.has { border-color: rgba(125,186,106,.65); }
.ld-cell.hand { border-color: #c4a15a; background: rgba(196,161,90,.18); }
.ld-cell.open { border-color: #e6c46e; background: rgba(230,196,110,.22); }
.ld-cell.warn { border-color: #e0a63a; }
.ld-cell.bad { border-color: #d9544d; }
.ld-cell .ld-lock { position: absolute; top: 1px; right: 3px; font-size: 10px; }
.ld-cell .ld-dur { position: absolute; left: 4px; right: 4px; bottom: 2px; height: 3px; border-radius: 2px; background: rgba(0,0,0,.45); overflow: hidden; }
.ld-cell .ld-dur i { display: block; height: 100%; background: #6fb35a; }
.ld-cell.warn .ld-dur i { background: #e0a63a; } .ld-cell.bad .ld-dur i { background: #d9544d; }
.ld-cell .ld-n { font-size: 11px; font-weight: 800; }
.ld-cell.low { border-color: #e0a63a; }
.ld-menu { margin-top: 6px; padding: 6px; border-radius: 12px; border: 1px solid rgba(196,161,90,.55); background: rgba(0,0,0,.35); display: grid; gap: 4px; }
.ld-menu h4 { margin: 0 0 2px; font-size: 13px; display: flex; justify-content: space-between; align-items: center; gap: 6px; }
.ld-opt { display: grid; grid-template-columns: 34px 1fr auto; gap: 8px; align-items: center; min-height: 44px; padding: 2px 8px; border-radius: 10px; border: 1px solid rgba(255,255,255,.14); background: rgba(255,255,255,.05); color: #eef3ea; text-align: left; font: 600 12px Outfit, system-ui, sans-serif; touch-action: manipulation; }
.ld-opt.now { border-color: #c4a15a; background: rgba(196,161,90,.16); }
.ld-opt.broken { opacity: .6; }
.ld-opt small { display: block; opacity: .8; font-weight: 500; }
.ld-opt .ld-d { font-weight: 800; }
.ld-opt .ld-d.up { color: #9fe08a; } .ld-opt .ld-d.down { color: #e88a7a; }
.ld-acts { display: flex; flex-wrap: wrap; gap: 5px; }
.ld-acts button, .ld-presets button { min-height: 44px; padding: 0 10px; border-radius: 10px; font-weight: 700; touch-action: manipulation; }
.ld-presets { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 5px; align-items: center; }
.ld-presets button.on { background: #3d6b4a; color: #fff; }
.ld-presets button.save.on { background: #7a5a1e; }
.ld-auto { display: flex; align-items: center; gap: 6px; font-size: 12px; margin-top: 4px; min-height: 36px; }
.ld-chip { position: fixed; z-index: 62; pointer-events: auto; display: flex; gap: 3px; align-items: stretch; bottom: max(8px, env(safe-area-inset-bottom)); left: calc(50% + 150px); max-width: 168px; }
.ld-chip[hidden] { display: none !important; }
@media (max-width: 920px) { .ld-chip { left: 50%; transform: translateX(-50%); bottom: calc(max(8px, env(safe-area-inset-bottom)) + 54px); max-width: 190px; } }
.ld-chip button { min-height: 44px; border-radius: 12px; border: 1px solid #e6c46e; background: rgba(10,14,12,.92); color: #fff; font: 700 11px Outfit, system-ui, sans-serif; touch-action: manipulation; display: flex; align-items: center; gap: 4px; padding: 0 6px; }
.ld-chip button.x { min-width: 36px; justify-content: center; border-color: rgba(255,255,255,.3); }
.ld-chip .ld-ico { display: grid; place-items: center; width: 24px; height: 24px; font-size: 18px; } .ld-chip .ld-ico .it-ico { transform: scale(.7); }
.ld-chip button.main span.tx { display: grid; line-height: 1.1; text-align: left; } .ld-chip button.main span.tx small { font-weight: 600; opacity: .85; font-size: 10px; }
.ld-chip.low button.main { border-color: #e0a63a; }
.ld-pop { position: fixed; z-index: 63; left: 50%; transform: translateX(-50%); bottom: calc(max(8px, env(safe-area-inset-bottom)) + 52px); width: min(300px, calc(100vw - 16px)); }
.ld-pop[hidden] { display: none !important; }
`;

const rowOf = (c: Cand) => ({ id: c.id, g: c.g, ...(c.source === 'bag' && c.uid ? { dur: Math.round(c.dur * itemMax(c.id, c.g, c.sg)) } : {}) });
const iconOf = (c: Cand | null, slot: LoadoutSlot): string => {
  if (c) return itemIcon(rowOf(c) as never, 32);
  const ph = ({ main: '✊', ranged: '🏹', tool1: '🪓', tool2: '➰', off: '🏮', ammo: '🪨' } as const)[slot];
  return `<span style="opacity:.45">${ph}</span>`;
};
const durCls = (c: Cand | null): string => (!c ? '' : c.broken ? 'bad' : c.dur <= 0.25 ? 'warn' : '');
const slotLabel = (s: LoadoutSlot): string => t('ld.slot.' + s);
const deltaOf = (c: Cand, now: Cand | null): { txt: string; cls: string } => {
  if (!now || now.score <= 0) return { txt: '', cls: '' };
  const pct = Math.round((c.score / now.score - 1) * 100);
  const dg = c.g - now.g;
  const parts = [pct ? `${pct > 0 ? '+' : ''}${pct}%` : '', dg ? `${dg > 0 ? '+' : ''}${dg} ${t('ld.grade')}` : ''].filter(Boolean);
  return { txt: parts.join(' · '), cls: pct > 0 ? 'up' : pct < 0 ? 'down' : '' };
};

function cellHtml(v: SlotView, game: Game): string {
  const st = game.state;
  const open = ui.menu === v.slot ? ' open' : '';
  const lock = v.locked ? `<span class="ld-lock" aria-hidden="true">🔒</span>` : '';
  if (v.slot === 'ammo') {
    const a = v.ammo ?? ammoView(st);
    const n = a?.free ? '∞' : String(a?.qty ?? 0);
    const id = a?.id ?? 'stone';
    return `<button type="button" class="ld-cell ammo has${a?.low ? ' low' : ''}${open}" data-ld="ammo" aria-label="${esc(slotLabel('ammo'))}: ${esc(nm(id))} ${esc(n)}">${lock}<span class="ld-ico">${itemIco(id)}</span><span class="ld-n">${esc(n)}</span><small>${esc(slotLabel('ammo'))}</small></button>`;
  }
  const c = v.now;
  const hand = c && st.hotbar[st.hotbarIndex] === c.id ? ' hand' : '';
  const dur = c && c.dur < 1 ? `<span class="ld-dur"><i style="width:${Math.round(c.dur * 100)}%"></i></span>` : '';
  return `<button type="button" class="ld-cell${c ? ' has' : ''}${hand}${open} ${durCls(c)}" data-ld="${v.slot}" aria-label="${esc(slotLabel(v.slot))}: ${esc(c ? nm(c.id) : t('ld.empty'))}">${lock}<span class="ld-ico">${iconOf(c, v.slot)}</span><small>${esc(c ? nm(c.id) : slotLabel(v.slot))}</small>${dur}</button>`;
}

/** The quick-swap menu for one slot: up to the 3 best other candidates + the current one, Best / Lock / Repair. */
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
          return `<button type="button" class="ld-opt${isNow ? ' now' : ''}${c.broken ? ' broken' : ''}" data-ld-eq="${slot}" data-key="${esc(c.key)}"${c.broken ? ' aria-disabled="true"' : ''}><span>${itemIcon(rowOf(c) as never, 32)}</span><span><b>${esc(nm(c.id))}</b><small>${esc(sub)}</small></span><span class="ld-d ${d.cls}">${isNow ? '✓ ' + esc(t('ld.in_hand')) : esc(d.txt)}</span></button>`;
        })
        .join('')
    : `<p class="muted" style="margin:0">${esc(t('ld.none'))}</p>`;
  const needRepair = now && now.dur < 0.9;
  return `<div class="ld-menu" data-ld-menu="${slot}">${head}${opts}<div class="ld-acts"><button type="button" data-ld-best="${slot}">${esc(t('ld.best'))}</button>${needRepair ? `<button type="button" data-ld-repair="${slot}">🔧 ${esc(t('ld.repair'))}</button>` : ''}</div></div>`;
}

/** HTML for the Backpack panel. */
export function loadoutHtml(game: Game): string {
  ensureItemsCss('ld-css', CSS);
  const st = game.state;
  const views = loadoutView(st);
  const pr = prefsOf(st);
  const presets = PRESETS.map((p) => `<button type="button" class="${pr.preset === p ? 'on' : ''}" data-ld-preset="${p}">${esc(t('ld.preset.' + p))}</button>`).join('');
  const family = !!st.familyMode;
  return `<div class="ld-wrap" data-ld-wrap="1">
    <div class="ld-head"><b>${esc(t('ld.title'))}</b></div>
    <div class="ld-row">${views.map((v) => cellHtml(v, game)).join('')}</div>
    ${ui.menu ? swapMenuHtml(game, ui.menu) : ''}
    <div class="ld-presets"><button type="button" data-ld-best="all">${esc(t('ld.best_all'))}</button>${presets}<button type="button" class="save${ui.save ? ' on' : ''}" data-ld-save="1" aria-pressed="${ui.save}">${esc(ui.save ? t('ld.save_tap') : t('ld.save'))}</button></div>
    <label class="ld-auto"><input type="checkbox" data-ld-auto="1" ${pr.autoJob && !family ? 'checked' : ''} ${family ? 'disabled' : ''}/> ${esc(t('ld.auto'))}${family ? ' · ' + esc(t('ld.auto_family')) : ''}</label>
  </div>`;
}

/** Wire the loadout block inside `host` (the Backpack panel). `rerender` redraws the panel. */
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
  host.querySelector<HTMLElement>('[data-ld-save]')?.addEventListener('click', () => { ui.save = !ui.save; rerender(); });
  host.querySelector<HTMLInputElement>('[data-ld-auto]')?.addEventListener('change', (e) => { cmd({ op: 'auto', on: (e.target as HTMLInputElement).checked }); rerender(); });
}

// ------------------------------------------------------------------------------------------- chip + long-press pop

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
  let kind: 'better' | 'low' | '' = '';
  let offerKey = '';

  const closePop = () => { pop.hidden = true; pop.innerHTML = ''; };
  const openPop = (slot: LoadoutSlot) => {
    const g = getGame();
    pop.innerHTML = swapMenuHtml(g, slot);
    pop.hidden = false;
    bindLoadout(pop, g, () => { pop.innerHTML = swapMenuHtml(g, slot); bindLoadout(pop, g, closePop); if (!pop.querySelector('[data-ld-menu]')) closePop(); });
    pop.querySelectorAll('[data-ld-eq],[data-ld-best]').forEach((el) => el.addEventListener('click', closePop));
  };

  chip.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    const g = getGame();
    if (b.classList.contains('x')) { if (offerKey) g.command({ type: 'loadout', op: 'dismiss', key: offerKey } as never); sig = ''; return; }
    if (kind === 'better') { const o = betterOffers(g.state)[0]; if (o) g.command({ type: 'loadout', op: 'equip', slot: o.slot, key: o.cand.key } as never); }
    else if (kind === 'low') g.command({ type: 'openPanel', panel: 'inventory' } as never);
    sig = '';
  });
  chip.addEventListener('pointerdown', (e) => e.stopPropagation());

  // long-press a hotbar cell → quick-swap menu for the class of what it holds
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
        const id = getGame().state.hotbar[Number(cell.dataset.h)];
        const slot = slotOf(id);
        if (slot && slot !== 'ammo') openPop(slot); else if (!id) { /* empty cell: nothing to swap */ }
      }, 450);
    });
    bar.addEventListener('pointermove', (e) => { if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) bar.addEventListener(ev, cancel);
    root.addEventListener('pointerdown', (e) => { if (!pop.hidden && !(e.target as HTMLElement).closest('#tf-loadout-pop')) closePop(); }, true);
  }

  return {
    update(g) {
      const st = g.state;
      const quiet = !!st.panel || !!st.dialog || offerBlocked(st) || uiHoldsInput(st);
      if (quiet) { if (!chip.hidden) { chip.hidden = true; sig = ''; } if (st.panel && !pop.hidden) closePop(); return; }
      const o = betterOffers(st)[0];
      const a = ammoView(st);
      const ranged = current(st, 'ranged');
      const holdRanged = !!ranged && st.hotbar[st.hotbarIndex] === ranged.id;
      const low = !o && holdRanged && !!a && a.low && ranged!.id === 'sling';
      const next = o ? `b:${o.cand.key}:${o.slot}:${o.deltaPct}` : low ? `l:${a!.qty}` : '';
      if (next === sig && (next === '' ? chip.hidden : !chip.hidden)) return;
      sig = next;
      if (!next) { chip.hidden = true; kind = ''; offerKey = ''; return; }
      if (o) {
        kind = 'better'; offerKey = o.cand.key; chip.classList.remove('low');
        const d = `${o.deltaPct > 0 ? '+' : ''}${o.deltaPct}%`;
        chip.innerHTML = `<button type="button" class="main" data-ld-chip="better" aria-label="${esc(t('ld.better'))}: ${esc(nm(o.cand.id))} ${esc(d)}"><span class="ld-ico">${itemIcon(rowOf(o.cand) as never, 24)}</span><span class="tx">${esc(t('ld.better'))}<small>${esc(nm(o.cand.id))} ${esc(d)}</small></span></button><button type="button" class="x" data-ld-chip="x" aria-label="${esc(t('ld.dismiss'))}">✕</button>`;
      } else {
        kind = 'low'; offerKey = ''; chip.classList.add('low');
        chip.innerHTML = `<button type="button" class="main" data-ld-chip="low"><span class="ld-ico">${itemIco('stone')}</span><span class="tx">${esc(t('ld.low_ammo'))}<small>${a!.qty}</small></span></button>`;
      }
      chip.hidden = false;
    },
  };
}

