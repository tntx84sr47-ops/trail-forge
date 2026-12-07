/**
 * ITEMS I-A3 — PC / mouse layer over the item panels (touch unchanged: every handler checks pointerType === 'mouse').
 * - Hover tooltip with full stats on bag cells (data-inv), gear slots (data-gear) and crate tiles (data-w1-*): kind, weight
 *   each / total, grade and condition, gear armour / warmth / bag slots, food effect, and what a right click does.
 * - Right click on a bag cell: quick use — eat / drink / heal, wear, or put a tool on the first free hotbar slot.
 * - Crate (crate-ui.ts): Shift + click moves the whole stack; drag a tile to the other column to move the whole stack.
 * - I-C4 Saddlebag (horse-bag-sheet.ts): the same, both ways; putting in moves as much of the stack as the horse can carry.
 * - I-C4 the bag / craft / market buttons show their bound key in the hover title ("Backpack (Tab / I)"), read from the
 *   current bindings at hover time, so a rebind shows at once.
 * Reads only the replicated state and sends the same commands the buttons send. Mounted from items-ui.ts (no hot-file lines).
 */
import type { Game, InvStack } from '@shared/types.ts';
import { itemTip, type ItemTip } from '@shared/item-tip.ts';
import { gearSheet, toolSheet, type GearKey } from '@shared/tool-sheet.ts';
import type { GameState } from '@shared/types.ts';
import { contentsOf } from '@shared/container.ts';
import { tamedHorse } from '@shared/horse-aa.ts';
import { saddlebagFits } from '@shared/horse-feed.ts';
import { itemQty } from '@shared/inventory.ts';
import { codeLabel, loadBindings, type ActionId } from '../../input/bindings.ts';
import { gradeName } from './items-art.ts';
import { L, esc, localToast, nameOf } from './text.ts';

const CSS = `
#tf-tip { position: fixed; z-index: 60; pointer-events: none; max-width: 260px; padding: 8px 10px; border-radius: 10px;
  background: rgba(10,14,20,.96); border: 1px solid rgba(255,255,255,.22); color: #eef3ea; font: 500 13px/1.35 Outfit, system-ui, sans-serif;
  box-shadow: 0 6px 20px rgba(0,0,0,.55); }
#tf-tip b.n { display: block; font-size: 14px; color: #ffe2a0; margin-bottom: 2px; }
#tf-tip .k { color: #a8b4c4; }
#tf-tip .warn { color: #ffb070; } #tf-tip .bad { color: #ff8a80; }
#tf-tip .q { margin-top: 4px; color: #9ec2ff; font-size: 12px; }
.tf-drag-ghost { position: fixed; z-index: 61; pointer-events: none; opacity: .85; transform: translate(-50%, -50%) scale(.9); }
`;

function ensureCss(): void {
  if (document.getElementById('tf-pc-css')) return;
  const st = document.createElement('style');
  st.id = 'tf-pc-css';
  st.textContent = CSS;
  document.head.append(st);
}

const KIND: Record<ItemTip['kind'], [string, string]> = {
  gear: ['Снаряжение', 'Gear'],
  tool: ['Инструмент', 'Tool'],
  food: ['Еда и лечение', 'Food & healing'],
  res: ['Ресурс', 'Resource'],
};

/** Tooltip context from the state: tool levels (upgrades) and whether this world fights (Hardcore). */
export type TipCtx = { level?: number; hardcore?: boolean };

const GEAR_LBL: Record<GearKey, [string, string, string]> = {
  armor: ['🛡', 'Броня', 'Armor'],
  warmth: ['🔥', 'Тепло', 'Warmth'],
  mobility: ['🥾', 'Ходьба', 'Mobility'],
  bagSlots: ['🎒', 'Места', 'Slots'],
};

/** I-B2c: what a wearable gives now and at every grade (broken gear gives nothing until repaired). */
export function gearSheetLines(row: { id: string; g?: number; dur?: number; sg?: string }): string[] {
  const sh = gearSheet(row.id, { g: row.g, dur: row.dur, sg: row.sg });
  if (!sh || !sh.stats.length) return [];
  const n = (v: number) => L(String(v).replace('.', ','), String(v));
  const out = sh.stats.map((s) => {
    const [ic, ru, en] = GEAR_LBL[s.key];
    const pct = s.key === 'armor' ? '%' : '';
    return `${ic} ${L(ru, en)} ${s.key === 'armor' ? '' : '+'}${n(s.now)}${pct} <span class="k">(${L('по качеству', 'by quality')}: ${s.byGrade.map(n).join(' / ')})</span>`;
  });
  if (sh.broken) out.push(`<span class="k">${L('Сломано — не даёт бонусов, пока не починишь', 'Broken — gives nothing until repaired')}</span>`);
  return out;
}

/** I-E2: melee role names and what each does (COMBAT weapon-roles.ts), RU / EN. */
const ROLE_LBL: Record<'plain' | 'cleave' | 'pierce' | 'stun' | 'quick', [string, string, string, string]> = {
  plain: ['обычный', 'plain', 'Простой удар без особенностей', 'A plain swing, no special effect'],
  cleave: ['рубящий', 'cleave', 'Задевает второе существо в дуге (половина урона)', 'Also hits a second creature in the arc (half damage)'],
  pierce: ['колющий', 'pierce', 'Узкий дальний удар; ×1,5 по камню и панцирю', 'Narrow, long reach; ×1.5 against stone and shell'],
  stun: ['оглушающий', 'stun', 'Сбивает замах врага; серия ударов валит босса', 'Knocks out a wind-up; a run of blows staggers a boss'],
  quick: ['быстрый', 'quick', 'Быстрый широкий удар, но слабее', 'Fast and wide, but lighter hits'],
};

/**
 * I-B2 stat sheet lines (shared by the PC tooltip and the touch item card): gathering by tool level and what the next level
 * gives, condition at every grade, fight stats in this mode (gentle worlds: calm tools only, no damage).
 */
export function toolSheetLines(row: { id: string; g?: number; sg?: string }, ctx: TipCtx = {}): string[] {
  const sh = toolSheet(row.id, { level: ctx.level, g: row.g, sg: row.sg, hardcore: ctx.hardcore });
  const n = (v: number) => L(String(v).replace('.', ','), String(v));
  const out: string[] = [];
  if (sh.gather) {
    out.push(`${L('Уровень', 'Level')} ${sh.level}: ${L('скорость', 'speed')} ×${n(sh.gather.speed)}${sh.gather.yieldBonus ? ` · ${L('добыча', 'yield')} +${Math.round(sh.gather.yieldBonus * 100)}%` : ''}`);
    if (sh.next) out.push(`<span class="k">${L('Следующий уровень', 'Next level')}: ×${n(sh.next.speed)} · +${Math.round(sh.next.yieldBonus * 100)}%</span>`);
  }
  if (sh.durability) out.push(`<span class="k">${L('Прочность по качеству', 'Condition by quality')}: ${sh.durability.byGrade.join(' / ')}</span>`);
  if (sh.fight) {
    const f = sh.fight;
    out.push(`${f.kind === 'ranged' ? '🏹' : '⚔'} ${ctx.hardcore ? L('урон', 'damage') : L('успокоение', 'calm')} ${f.hit} · ${L('дальность', 'reach')} ${n(f.reach)} ${L('м', 'm')} · ${n(f.pace)}${L(' с', ' s')}`);
  }
  if (sh.role) {
    const [ru, en, dru, den] = ROLE_LBL[sh.role.role];
    out.push(`${L('Удар', 'Swing')}: <b>${L(ru, en)}</b> · ${L('дуга', 'arc')} ${sh.role.arc}°`);
    out.push(`<span class="k">${L(dru, den)}</span>`);
  }
  return out;
}

/** Tooltip context of the current state: the tool's level (upgrades) and whether this world fights (Hardcore). */
export function tipCtx(st: GameState, id: string): TipCtx {
  return { level: (st.toolLevels as Record<string, number | undefined> | undefined)?.[id], hardcore: !!st.parental?.hardcoreUnlocked && !st.familyMode };
}

/** Tooltip HTML for one row (exported for tests of the wording). */
export function tipHtml(row: Pick<InvStack, 'id' | 'qty'> & { g?: number; dur?: number; sg?: string }, ctx: TipCtx = {}): string {
  const t = itemTip(row);
  const lines: string[] = [];
  lines.push(`<b class="n">${esc(nameOf(t.id))}${t.qty > 1 ? ` ×${t.qty}` : ''}</b>`);
  lines.push(`<span class="k">${esc(L(...KIND[t.kind]))}</span>`);
  lines.push(`${L('Вес', 'Weight')}: ${t.unitKg} ${L('кг', 'kg')}${t.qty > 1 ? ` · ${L('всего', 'total')} ${t.totalKg} ${L('кг', 'kg')}` : ''}`);
  if (t.grade !== null) lines.push(`${L('Качество', 'Quality')}: ${esc(gradeName(t.grade))}`);
  if (t.dur !== null && t.max) {
    const cls = t.wear === 'broken' ? 'bad' : t.wear === 'ok' ? '' : 'warn';
    const txt = t.wear === 'broken' ? L('сломано — можно починить', 'broken — can be repaired') : `${Math.round(t.dur)}/${t.max}`;
    lines.push(`<span class="${cls}">${L('Прочность', 'Condition')}: ${txt}</span>`);
  }
  if (t.gear) {
    const g = t.gear;
    const parts = [g.armor ? `🛡 ${g.armor}%` : '', g.warmth ? `🔥 +${g.warmth}` : '', g.bagSlots ? `🎒 +${g.bagSlots}` : '', g.mobility ? `🏃 ${g.mobility > 0 ? '+' : ''}${g.mobility}` : '']
      .filter(Boolean)
      .join(' · ');
    if (parts) lines.push(parts);
  }
  if (t.kind === 'tool') lines.push(...toolSheetLines(row, ctx)); // I-B2 stat sheet
  else lines.push(...gearSheetLines(row)); // I-B2c: wearables by grade (empty for non-gear)
  if (t.use) {
    const u = t.use;
    const parts = [u.hunger ? `🍖 +${u.hunger}` : '', u.thirst ? `💧 +${u.thirst}` : '', u.hp ? `❤ +${u.hp}` : ''].filter(Boolean).join(' · ');
    if (parts) lines.push(parts);
  }
  const quick =
    t.quick === 'use'
      ? L('ПКМ — использовать', 'Right click — use')
      : t.quick === 'equip'
        ? L('ПКМ — надеть', 'Right click — wear')
        : t.quick === 'hotbar'
          ? L('ПКМ — на панель быстрого доступа', 'Right click — to the hotbar')
          : '';
  if (quick) lines.push(`<div class="q">${quick}</div>`);
  return lines.join('<br>').replace(/<br><div/g, '<div');
}

type Row = Pick<InvStack, 'id' | 'qty'> & { g?: number; dur?: number; sg?: string; uid?: string };

/** The row a hovered element stands for, from the replicated state. */
function rowOf(g: Game, el: HTMLElement): Row | null {
  const st = g.state;
  if (el.dataset.inv !== undefined) return st.inventory[Number(el.dataset.inv)] ?? null;
  if (el.dataset.gear !== undefined) {
    const sl = el.dataset.gear as keyof NonNullable<typeof st.equipment>;
    const id = st.equipment?.[sl];
    if (!id) return null;
    const q = (st as { equipQ?: Record<string, { g?: number; dur?: number; sg?: string }> }).equipQ?.[sl as string] ?? {};
    return { id, qty: 1, ...q };
  }
  if (el.dataset.hb === 'put' || el.dataset.hb === 'take') {
    const id = el.dataset.id ?? '';
    const qty = el.dataset.hb === 'take' ? itemQty(tamedHorse(st)?.bag ?? [], id as never) : itemQty(st.inventory, id as never);
    return id ? { id: id as Row['id'], qty: Math.max(1, qty) } : null;
  }
  const putu = el.dataset.w1Putu;
  if (putu) return st.inventory.find((r) => r.uid === putu) ?? null;
  const takeu = el.dataset.w1Takeu;
  if (takeu) {
    for (const b of st.builds) {
      const r = contentsOf(b).find((x) => x.uid === takeu);
      if (r) return r;
    }
    return null;
  }
  const id = el.dataset.w1Put ?? el.dataset.w1Take;
  if (id) return { id: id as Row['id'], qty: Number(el.querySelector('b')?.textContent) || 1 };
  return null;
}

const TIP_SEL = '[data-inv],[data-gear],[data-w1-put],[data-w1-take],[data-w1-putu],[data-w1-takeu],#tf-horse-bag [data-hb="put"],#tf-horse-bag [data-hb="take"]';
const CRATE_TILE = '[data-w1-put],[data-w1-take],[data-w1-putu],[data-w1-takeu]';

/** One tile of the crate sheet moved as a whole stack: switch "per tap" to All, tap, switch back. */
function moveAll(tile: HTMLElement): void {
  const sheet = tile.closest('#w1-crate');
  if (!sheet) return;
  const prev = (sheet.querySelector('.w1-q.on') as HTMLElement | null)?.dataset.w1Qty ?? '1';
  (sheet.querySelector('[data-w1-qty="all"]') as HTMLElement | null)?.click();
  shiftPass = true;
  tile.click();
  shiftPass = false;
  setTimeout(() => (document.querySelector(`#w1-crate [data-w1-qty="${prev}"]`) as HTMLElement | null)?.click(), 0);
}
let shiftPass = false;

/** I-C4: hover titles with the bound key. Selector → [action, RU, EN]. */
const KEY_TITLES: [string, ActionId, string, string][] = [
  ['[data-act="bag"]', 'inventory', 'Рюкзак', 'Backpack'],
  ['[data-act="craft"]', 'craft', 'Крафт', 'Craft'],
  ['[data-m="craft"]', 'craft', 'Крафт', 'Craft'],
  ['[data-m="market"]', 'market', 'Рынок', 'Market'],
];
const KEY_TITLE_SEL = KEY_TITLES.map((k) => k[0]).join(',');

/** "Tab / I" for an action from the current bindings ('' when unbound). */
export function boundKeys(a: ActionId, keys: Record<string, [string | null, string | null]> = loadBindings().keys): string {
  return (keys[a] ?? [null, null]).filter((c): c is string => !!c).map((c) => codeLabel(c)).join(' / ');
}

/** The title a key-hinted button gets, e.g. "Backpack (Tab / I)". */
export function keyTitle(el: Element, keys?: Record<string, [string | null, string | null]>): string | null {
  const k = KEY_TITLES.find(([sel]) => el.matches(sel));
  if (!k) return null;
  const key = boundKeys(k[1], keys);
  return key ? `${L(k[2], k[3])} (${key})` : L(k[2], k[3]);
}

/** I-C4 saddlebag: how many of a tile's stack one "whole stack" move carries (taking: the whole row; putting: what fits). */
export function saddlebagStackQty(st: GameState, mode: 'put' | 'take', id: string): number {
  return mode === 'take' ? itemQty(tamedHorse(st)?.bag ?? [], id as never) : saddlebagFits(st, id);
}

const HB_TILE = '#tf-horse-bag [data-hb="put"],#tf-horse-bag [data-hb="take"]';

/** Click a saddlebag tile as a whole-stack move (the sheet's own handler sends the command with data-qty). */
function moveAllSaddlebag(g: Game, tile: HTMLElement): void {
  const mode = tile.dataset.hb as 'put' | 'take';
  const n = saddlebagStackQty(g.state, mode, tile.dataset.id ?? '');
  if (n <= 0) return void localToast(L('Лошадь больше не унесёт', 'The horse cannot carry more'));
  const prev = tile.dataset.qty ?? '1';
  tile.dataset.qty = String(n);
  shiftPass = true;
  tile.click();
  shiftPass = false;
  tile.dataset.qty = prev;
}

export function mountItemsPc(getGame: () => Game): void {
  if (typeof document === 'undefined' || document.getElementById('tf-tip')) return;
  ensureCss();
  const tip = document.createElement('div');
  tip.id = 'tf-tip';
  tip.hidden = true;
  document.body.append(tip);
  let tipEl: HTMLElement | null = null;

  const hideTip = () => {
    tip.hidden = true;
    tipEl = null;
  };
  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse' || drag) return void (drag ? null : hideTip());
      const el = (e.target as HTMLElement | null)?.closest?.(TIP_SEL) as HTMLElement | null;
      if (!el) return hideTip();
      if (el !== tipEl) {
        const row = rowOf(getGame(), el);
        if (!row) return hideTip();
        tip.innerHTML =
          tipHtml(row, tipCtx(getGame().state, row.id)) +
          (el.matches(CRATE_TILE) || el.matches(HB_TILE) ? `<div class="q">${L('Shift+клик или перетащить — вся стопка', 'Shift+click or drag — whole stack')}</div>` : '');
        tipEl = el;
        tip.hidden = false;
      }
      const w = tip.offsetWidth;
      const h = tip.offsetHeight;
      const x = e.clientX + 16 + w > innerWidth ? e.clientX - 12 - w : e.clientX + 16;
      const y = e.clientY + 16 + h > innerHeight ? e.clientY - 12 - h : e.clientY + 16;
      tip.style.left = `${Math.max(4, x)}px`;
      tip.style.top = `${Math.max(4, y)}px`;
    },
    true,
  );
  document.addEventListener('pointerdown', hideTip, true);
  document.addEventListener('scroll', hideTip, true);

  // I-C4: bound key in the hover title of bag / craft / market (read at hover time: rebinds and language show at once)
  document.addEventListener(
    'pointerover',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      const el = (e.target as HTMLElement | null)?.closest?.(KEY_TITLE_SEL) as HTMLElement | null;
      const t = el && keyTitle(el);
      if (el && t) el.title = t;
    },
    true,
  );

  // right click: quick use from the bag
  document.addEventListener(
    'contextmenu',
    (e) => {
      const el = (e.target as HTMLElement | null)?.closest?.('[data-inv]') as HTMLElement | null;
      if (!el) return;
      e.preventDefault();
      const g = getGame();
      const row = g.state.inventory[Number(el.dataset.inv)];
      if (!row) return;
      const t = itemTip(row);
      if (t.quick === 'use') g.command({ type: 'useItem', itemId: row.id } as never);
      else if (t.quick === 'equip') g.command({ type: 'equip', itemId: row.id } as never);
      else if (t.quick === 'hotbar') {
        const hb = g.state.hotbar;
        if (hb.includes(row.id as never)) return localToast(L('Уже на панели', 'Already on the hotbar'));
        const free = hb.findIndex((x) => !x);
        if (free < 0) return localToast(L('Панель занята: перетащите или выберите слот в карточке', 'Hotbar is full: pick a slot in the card'));
        g.command({ type: 'setHotbarItem', slot: free, itemId: row.id } as never);
      } else return;
      hideTip();
      window.dispatchEvent(new CustomEvent('tf:items-pc', { detail: { op: t.quick, id: row.id } }));
    },
    true,
  );

  // crate: Shift + click = whole stack
  document.addEventListener(
    'click',
    (e) => {
      if (shiftPass || !e.shiftKey || suppressClick) return;
      const hb = (e.target as HTMLElement | null)?.closest?.(HB_TILE) as HTMLElement | null;
      if (hb) {
        e.stopPropagation();
        e.preventDefault();
        return moveAllSaddlebag(getGame(), hb);
      }
      const tile = (e.target as HTMLElement | null)?.closest?.(CRATE_TILE) as HTMLElement | null;
      if (!tile || !tile.closest('#w1-crate')) return;
      e.stopPropagation();
      e.preventDefault();
      moveAll(tile);
    },
    true,
  );

  // crate: drag a tile to the other column = whole stack
  let drag: { tile: HTMLElement; col: Element | null; x: number; y: number; ghost: HTMLElement | null; id: number } | null = null;
  let suppressClick = false;
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      const hb = (e.target as HTMLElement | null)?.closest?.(HB_TILE) as HTMLElement | null;
      if (hb) return void (drag = { tile: hb, col: hb.closest('.tf-horse-bag-col'), x: e.clientX, y: e.clientY, ghost: null, id: e.pointerId });
      const tile = (e.target as HTMLElement | null)?.closest?.(CRATE_TILE) as HTMLElement | null;
      if (!tile || !tile.closest('#w1-crate')) return;
      drag = { tile, col: tile.closest('.w1-col'), x: e.clientX, y: e.clientY, ghost: null, id: e.pointerId };
    },
    true,
  );
  document.addEventListener(
    'pointermove',
    (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      if (!drag.ghost) {
        drag.ghost = drag.tile.cloneNode(true) as HTMLElement;
        drag.ghost.classList.add('tf-drag-ghost');
        drag.ghost.style.width = `${drag.tile.offsetWidth}px`;
        document.body.append(drag.ghost);
      }
      drag.ghost.style.left = `${e.clientX}px`;
      drag.ghost.style.top = `${e.clientY}px`;
    },
    true,
  );
  document.addEventListener(
    'pointerup',
    (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      if (!d.ghost) return;
      d.ghost.remove();
      const saddle = d.tile.matches(HB_TILE);
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest(saddle ? '.tf-horse-bag-col' : '.w1-col');
      if (over && d.col && over !== d.col && d.tile.isConnected) {
        if (saddle) moveAllSaddlebag(getGame(), d.tile);
        else moveAll(d.tile);
      }
      suppressClick = true; // the click that ends the drag is not a tap
      setTimeout(() => (suppressClick = false), 0);
    },
    true,
  );
  // the click that ends a drag is not a tap
  document.addEventListener(
    'click',
    (e) => {
      if (suppressClick && !shiftPass && (e.target as HTMLElement | null)?.closest?.('#w1-crate,#tf-horse-bag')) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
}
