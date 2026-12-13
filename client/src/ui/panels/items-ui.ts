/**
 * ITEMS B4: item UI — card extras in the bag (grade frame + text label, durability bar, maker), and three overlays:
 * repair (repair-panel.ts), compare two instances, and the "details" view with exact craft odds and level / XP.
 * Mounted from `// ==== ITEMS ====` hook lines in hud.ts: `mountItemsUi(root, () => game)`, `itemsCard(sel, st)` in the bag card,
 * `itemIcon(row)` for bag cells / worn slots. Click handling is delegated (data-items-*), so hud.ts keeps no extra handlers.
 * RU/EN through i18n. Styling pass: ChatGPT later.
 */
import { makerHtml } from './items-maker.ts'; // ==== ITEMS ==== C2-8
import type { Game, GameState, InvStack, GearSlot } from '@shared/types.ts';
import { GEAR, ITEMS, RECIPES, type Recipe } from '@shared/data.ts';
import { QUALITY_GEAR, GRADE_EFFECT, cumulative, sgOf, sgSpec, sidegradesOf, type Grade, type Sidegrade } from '@shared/quality.ts';
import { benchInReach, bestWorkbench, craftOdds, isDurable, stationDur, stationMax, toolInstance } from '@shared/repair.ts';
import { upgradeQuote } from '@shared/tool-upgrade.ts';
import { horseInReach, isTackItem, tackMax, tackOf, TACK_SLOTS } from '@shared/horse-tack.ts';
import { tamedHorse } from '@shared/horse-aa.ts';
import { levelPower, requiredXp } from '@shared/progression.ts';
import { carryCapacity } from '@shared/weight.ts';
import { canResell, resaleQuote, traderNear } from '@shared/resale.ts';
import { canRefit, refitQuote } from '@shared/sidegrade.ts';
import { HASH0, hashInto, hashRows } from './items-sig.ts';
import { CROP_HP, CROP_HUNGER, CROP_HUNGER_MULT, CROP_ITEM, FERTILIZER, fertTarget } from '@shared/crops.ts';
import { esc } from '../gicon';
import { t } from '../../i18n';
import { durBar, ensureItemsCss, gradeChip, gradeName, GRADE_COLORS, itemIcon, isGraded, rowMax } from './items-art.ts';
import { gearSheetLines, mountItemsPc, toolSheetLines, tipCtx } from './items-pc.ts';
import { mountWorkshops } from './items-workshops.ts'; // IP1
import { mountMarketChip } from './items-market-chip.ts'; // W2-07 s7
import { mountStorage } from './items-storage.ts'; // IP2
import { mountBoard } from './items-board.ts'; // I-F2
import { confirmRepair, renderRepair, REPAIR_CSS } from './repair-panel.ts';

export { itemIcon } from './items-art.ts';

type View = { kind: 'repair'; sel: string | null } | { kind: 'compare'; uid: string } | { kind: 'odds' } | { kind: 'sell'; uid: string } | { kind: 'refit'; uid: string };

const CSS = `
#itemsOv { position: fixed; inset: 0; z-index: 200; pointer-events: auto; display: grid; place-items: center; background: rgba(6,10,8,.55);
  padding: max(8px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(8px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left)); }
#itemsOv[hidden] { display: none; }
.io-box { width: min(760px, 100%); max-height: 100%; overflow: auto; border-radius: 16px; padding: 10px 12px; color: #eef3ea;
  background: rgba(24,30,26,.96); border: 1px solid rgba(255,255,255,.14); box-shadow: 0 10px 30px rgba(0,0,0,.5); font: 500 13px Outfit, sans-serif; }
.io-head { display: flex; align-items: center; gap: 8px; margin: -10px -12px 8px; padding: 10px 12px 6px; position: sticky; top: 0; z-index: 3; background: rgba(24,30,26,.98); border-radius: 16px 16px 0 0; }
.io-head h3 { margin: 0; font-size: 16px; flex: 1; }
.io-x { min-width: 44px; min-height: 36px; border-radius: 10px; }
.ix-card { display: grid; gap: 4px; margin: 4px 0; }
.ix-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.ix-btns { display: flex; flex-wrap: wrap; gap: 6px; }
.ix-btns button { min-height: 36px; }
.ix-up { display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: center; margin-top: 6px; }
.ix-up button { min-height: 44px; padding: 0 14px; border-radius: 10px; font-weight: 700; }
.ix-up button:disabled { opacity: .5; }
/* I-C1: the Bag-mode clothing strip (gear-strip.ts, fixed at the top) covered the Backpack title and close button:
   the backpack window starts below the strip while it is shown. */
#hud:has(#tf-gear:not([hidden])) #panel:has(.inv-sum) {
  top: calc(max(6px, env(safe-area-inset-top)) + 80px) !important; bottom: auto !important; transform: translateX(-50%) !important;
  max-height: calc(100dvh - max(6px, env(safe-area-inset-top)) - 80px - max(8px, env(safe-area-inset-bottom))) !important; }
/* I-C1b: the right-hand craft sheet (z 8) ran under the top action buttons (z 9): its ✕ sat under the language chip, a tap
   on ✕ switched the language. The sheet now starts below the top actions (44 px tall at safe-top + 6). */
#hud .panel[data-craft="1"] { top: calc(max(6px, env(safe-area-inset-top)) + 50px); height: auto; border-radius: 18px 0 0 0; }
/* I-H9: the pack-steal sheet and the crate window open outside the panel system (no #hud.panel-open), so the Ride / Call
   horse button (#tf-mount, z 120) stayed on top of them: «Steal» or «Put» under it summoned the horse instead. Hide it
   while either is open, as it already is under every panel. */
body:has(#tf-steal:not([hidden])) #tf-mount, body:has(#w1-crate:not([hidden])) #tf-mount, body:has(#tf-book:not([hidden])) #tf-mount { display: none !important; } /* I-H15: also the exchange sheet */
/* I-C1b: while the horse bar (horse-aa, bottom safe + 78 px, ~72 px tall) is up, item toasts sat behind it: lift them above it. */
#hud:has(#tf-horse-aa:not([hidden])) .toast-stack { top: auto !important; bottom: calc(max(10px, env(safe-area-inset-bottom)) + 160px) !important; z-index: 61 !important; }
.ix-sheet { margin-top: 6px; font-size: 13px; line-height: 1.35; opacity: .92; }
.ix-sheet .k { opacity: .75; }
.ix-piece { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.ix-piece .it-dur { width: 96px !important; min-width: 0; margin: 0; }
.ix-up .ix-cost { display: inline-flex; gap: 2px; align-items: center; font-size: 12px; }
.ix-up .ix-cost.miss { color: #e88a7a; }
.cmp { display: grid; grid-template-columns: auto 1fr 1fr; gap: 6px 10px; align-items: center; }
.cmp .hd { display: grid; justify-items: center; gap: 4px; }
.cmp .better { color: #9fe08a; font-weight: 700; }
.od-grid { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 12px; }
.od-rec { display: grid; gap: 3px; margin-bottom: 8px; }
.od-bar { display: grid; grid-template-columns: 92px 1fr 52px; gap: 6px; align-items: center; font-size: 12px; }
.od-bar i { display: block; height: 10px; border-radius: 999px; background: var(--gc); min-width: 1px; }
.od-in { font-size: 11px; opacity: .8; }
.od-fix { display: block; min-height: 40px; margin: 4px 0 8px; padding: 6px 12px; border-radius: 10px; border: 1px solid #e8bd68; background: rgba(232,189,104,.14); color: inherit; font-weight: 700; }
.od-fix.worn { border-color: #ff8a7a; background: rgba(255,138,122,.16); }
.lv-tab { display: grid; grid-template-columns: 1fr auto auto; gap: 3px 10px; font-size: 12px; }
.lv-tab b { text-align: right; }
.sl-box { display: grid; gap: 8px; justify-items: center; text-align: center; }
.sl-box .sl-pay { font-size: 22px; font-weight: 700; color: #f2cf6b; }
.sl-box button[data-items-sell-ok] { min-height: 44px; padding: 0 22px; border-radius: 12px; font: 700 15px Outfit, sans-serif; background: #e8bd68; color: #1b1406; border: 0; }
.sl-box small { opacity: .75; max-width: 420px; }
.ix-sg { padding: 1px 8px; border-radius: 999px; background: rgba(140,200,255,.16); border: 1px solid rgba(140,200,255,.4); font-size: 12px; }
.rf-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; }
.rf-opt { display: grid; gap: 4px; align-content: start; padding: 8px; border-radius: 12px; background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.12); }
.rf-opt.cur { border-color: #8cc8ff; }
.rf-opt b { font-size: 14px; }
.rf-opt .up { color: #9fe08a; } .rf-opt .dn { color: #f0a08a; }
.rf-opt button { min-height: 44px; border-radius: 10px; font-weight: 700; }
.rf-top { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 6px; }
`;

const nm = (id: string) => t('item.' + id);

/** Extra lines for the bag's selected-item card: grade frame + name, durability bar, maker, and the three action buttons. */
export function itemsCard(sel: InvStack | undefined, st: GameState): string {
  const general = `<div class="ix-btns" data-items-general><button type="button" data-items-repair="">🔧 ${esc(t('items.repair'))}</button><button type="button" data-items-odds>${esc(t('items.details'))}</button></div>${tackHtml(sel, st)}`;
  // I9: graded vegetables (crop grade + eat that grade), charcoal as fertilizer next to a growing plot
  if (sel?.id === CROP_ITEM) return cropCard(sel);
  if (sel?.id === FERTILIZER && fertTarget(st).plot)
    return `<div class="ix-card" data-items-card><div class="ix-btns"><button type="button" data-items-fert>🌱 ${esc(t('items.fert'))}</button></div><small>${esc(t('items.fert_hint'))}</small></div>${general}`;
  if (!sel || (!isGraded(sel) && !isDurable(sel.id))) return (sel ? sheetHtml(sel, st) : '') + general; // I-B2c: plain wearables still show what they give
  const durable = sel.dur !== undefined;
  const max = rowMax(sel);
  const by = makerHtml(st, sel); // ==== ITEMS ==== C2-8 maker's mark: name · title · craft
  const legacy = !durable && isDurable(sel.id) ? st.toolDurability[sel.id as never] : undefined;
  const bar = durable ? durBar(sel.dur!, max) : legacy !== undefined ? durBar(legacy, 100) : '';
  const cmp = sel.uid ? `<button type="button" data-items-compare="${esc(sel.uid)}">${esc(t('items.compare'))}</button>` : '';
  const rep = durable || legacy !== undefined ? `<button type="button" data-items-repair="${sel.uid ? 'u:' + esc(sel.uid) : ''}">${esc(t('items.repair'))}</button>` : '';
  // I7a: graded / durable items can be sold to a trader nearby (asks again before selling)
  const sell = canResell(sel) && traderNear(st) ? `<button type="button" data-items-sell="${esc(sel.uid!)}">💰 ${esc(t('items.sell'))} · ${resaleQuote(st, sel)}</button>` : '';
  // I5b: authored variants (swift / sturdy / steady), set at a workbench
  const refit = canRefit(sel) ? `<button type="button" data-items-refit="${esc(sel.uid!)}">⚒ ${esc(t('items.refit'))}</button>` : '';
  return `<div class="ix-card" data-items-card>
    <div class="ix-row">${itemIcon(sel, 48)}${itemIcon(sel, 24)}${gradeChip(sel)}${sgChip(sel)} ${by}</div>
    ${bar}${sheetHtml(sel, st)}
    <div class="ix-btns">${rep}${cmp}${refit}${sell}<button type="button" data-items-odds>${esc(t('items.details'))}</button></div>
    ${upgradeHtml(sel, st)}
  </div>${tackHtml(sel, st)}`;
}

/** I-B2b/c: the tool or gear stat sheet on the touch item card (same lines as the PC tooltip). */
function sheetHtml(sel: InvStack, st: GameState): string {
  const lines = (ITEMS[sel.id] as { tool?: boolean } | undefined)?.tool ? toolSheetLines(sel, tipCtx(st, sel.id)) : gearSheetLines(sel); // I-B2c: wearables
  return lines.length ? `<div class="ix-sheet" data-items-sheet>${lines.map((l) => `<div>${l}</div>`).join('')}</div>` : '';
}

/**
 * IQ3 stage 1: horse tack. A selected pack saddle / blanket gets "Put on the horse"; what the horse wears is listed with
 * "Take off". Both need your horse next to you, on foot (disabled with the reason otherwise).
 */
function tackHtml(sel: InvStack | undefined, st: GameState): string {
  const h = tamedHorse(st);
  if (!h) return '';
  const near = !!horseInReach(st);
  const off = near ? '' : 'disabled';
  const worn = Object.entries(tackOf(h)).map(
    ([slot, r]) =>
      `<span class="ix-piece"><span class="ix-cost">${itemIcon(r!, 24)}${gradeChip(r!)}</span>${durBar(r!.dur ?? 0, tackMax(r!.id, (r!.g ?? 0) as Grade))}<button type="button" data-items-tackoff="${slot}" ${off}>${esc(t('items.tack_off'))}</button></span>`,
  );
  const on = sel && isTackItem(sel.id) && !tackOf(h)[TACK_SLOTS[sel.id]] ? `<button type="button" data-items-tackon="${esc(sel.id)}|${esc(sel.uid ?? '')}" ${off}>🐴 ${esc(t('items.tack_on'))}</button>` : '';
  if (!worn.length && !on) return '';
  const why = near ? '' : `<small>${esc(t('toast.tack_near'))}</small>`;
  return `<div class="ix-up" data-items-tack><b>${esc(t('items.tack_title'))}</b>${on}${worn.join('')}${why}</div>`;
}

/** IQ2 stage 2: a gather tool's next level — cost (missing parts in red) and the Upgrade button; levels 3+ at a workbench. */
function upgradeHtml(sel: InvStack, st: GameState): string {
  const q = upgradeQuote(st, sel.id, benchInReach);
  if (!q) return sel.id === 'axe' || sel.id === 'pick' || sel.id === 'sickle' ? `<div class="ix-up"><small>${esc(t('items.upgrade_max'))}</small></div>` : '';
  const cost = Object.entries(q.cost)
    .map(([id, n]) => `<span class="ix-cost${q.missing.includes(id) ? ' miss' : ''}">${itemIcon({ id, qty: n } as InvStack, 24)}${n}</span>`)
    .join('');
  const ok = !q.missing.length && q.benchOk;
  const why = !q.benchOk ? `<small>${esc(t('toast.upgrade_bench'))}</small>` : '';
  return `<div class="ix-up" data-items-upbox><button type="button" data-items-upgrade="${esc(q.tool)}" ${ok ? '' : 'disabled'}>⬆ ${esc(t('items.upgrade').replace('{lv}', String(q.next)))}</button>${cost}${why}</div>`;
}

/** The instance this one is compared against: worn gear of the same slot, the tool in hand, or another instance of the same id. */
export function compareWith(st: GameState, a: InvStack): Pick<InvStack, 'id' | 'g' | 'dur' | 'by' | 'uid'> | null {
  const gearSlot = GEAR[a.id]?.slot as GearSlot | undefined;
  if (gearSlot && st.equipment[gearSlot]) {
    const q = st.equipQ?.[gearSlot];
    return { id: st.equipment[gearSlot]!, g: (q?.g ?? 0) as Grade, dur: q?.dur, by: q?.by, uid: q?.uid };
  }
  const inHand = toolInstance(st, a.id);
  if (inHand && inHand.uid !== a.uid) return inHand;
  return st.inventory.find((r) => r.id === a.id && r.uid && r.uid !== a.uid) ?? null;
}

function sellHtml(st: GameState, uid: string): string {
  const row = st.inventory.find((r) => r.uid === uid);
  if (!canResell(row)) return `<p class="hint">—</p>`;
  const pay = resaleQuote(st, row);
  const ok = pay >= 1 && traderNear(st)
    ? `<span class="sl-pay">${esc(t('items.sell_for'))}: ${pay} 🪙</span><button type="button" data-items-sell-ok="${esc(uid)}">${esc(t('items.sell_confirm').replace('{coins}', String(pay)))}</button>`
    : `<p class="hint">${esc(t('items.sell_none'))}</p>`;
  return `<div class="sl-box" data-items-sellbox><div class="ix-row">${itemIcon(row, 48)}${gradeChip(row)}</div>${row.dur !== undefined ? durBar(row.dur, rowMax(row)) : ''}${ok}<small>${esc(t('items.sell_note'))}</small></div>`;
}

const CROP_COLORS = ['#c9c9c9', '#7fd37a', '#f2cf6b'];
function cropCard(r: InvStack): string {
  const g = Math.max(0, Math.min(2, r.g ?? 0));
  const n = Math.round(CROP_HUNGER * CROP_HUNGER_MULT[g]!);
  const fx = CROP_HP[g] ? t('items.crop_fx_hp').replace('{n}', String(n)).replace('{hp}', String(CROP_HP[g])) : t('items.crop_fx').replace('{n}', String(n));
  return `<div class="ix-card" data-items-card data-crop="${g}"><div class="ix-row"><span class="ix-sg" style="border-color:${CROP_COLORS[g]};color:${CROP_COLORS[g]}">${esc(t('items.crop.' + g))}</span><small>${esc(fx)}</small></div>
    <div class="ix-btns"><button type="button" data-items-eat="${g}">🥕 ${esc(t('items.crop_eat'))}</button></div></div>`;
}

/** I5b: variant name (per-item override, e.g. a swift bag is "Roomy"). */
export function sgName(id: string, sg: Sidegrade | undefined): string {
  const k = `items.sg.${id}.${sg ?? 'plain'}`;
  const v = t(k);
  return v !== k ? v : t(`items.sg.${sg ?? 'plain'}`);
}
/** I5b: variant chip — used on the item card and (via bagStackMarks) bag cells. */
export const sgChip = (r: InvStack) => {
  const sg = sgOf(r.id, r.sg);
  return sg ? ` <span class="ix-sg" data-items-sg="${sg}">${esc(sgName(r.id, sg))}</span>` : '';
};

/** Compact marks for a bag cell (hud.ts can append after itemIcon). Grade name is already in the icon aria; sg is visible. */
export const bagStackMarks = (r: InvStack): string => sgChip(r);
const pct = (f: number, lowerIsBetter = false) => {
  const d = Math.round((f - 1) * 100);
  return d === 0 ? '' : `<span class="${(d > 0) !== lowerIsBetter ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${Math.abs(d)}%</span>`;
};
function refitHtml(st: GameState, uid: string): string {
  const row = st.inventory.find((r) => r.uid === uid);
  if (!canRefit(row)) return `<p class="hint">—</p>`;
  const cur = sgOf(row.id, row.sg);
  const fx = (ITEMS[row.id] as { gear?: string } | undefined)?.gear === 'bag' ? 'carry' : (ITEMS[row.id] as { gear?: string } | undefined)?.gear ? 'move' : 'speed';
  const opts: (Sidegrade | null)[] = [null, ...sidegradesOf(row.id)];
  const cards = opts.map((sg) => {
    const f = sgSpec(row.id, sg);
    const q = refitQuote(st, uid, sg);
    const lines = [
      [t('items.fx.' + fx), pct(f.effect)],
      [t('items.fx.dur'), pct(f.durability)],
      [t('items.fx.stamina'), pct(f.stamina, true)],
    ].filter(([, v]) => v).map(([k, v]) => `<span>${esc(k!)} ${v}</span>`).join('');
    const isCur = (sg ?? undefined) === cur;
    const cost = q ? Object.entries(q.cost).map(([id, n]) => `${n} ${(ITEMS as Record<string, { icon?: string }>)[id]?.icon ?? ''}`).join(' + ') : '';
    const why = q && !q.ok && q.reason === 'bench' ? t('items.refit_need_bench') : q && !q.ok && q.reason === 'need' ? t('items.refit_need') : '';
    const btn = isCur
      ? `<small>✓ ${esc(t('items.refit_now'))}</small>`
      : `<button type="button" data-items-refit-ok="${esc(uid)}|${sg ?? ''}" ${q?.ok ? '' : 'disabled'}>⚒ ${esc(t('items.refit'))} · ${cost}</button>${why ? `<small>${esc(why)}</small>` : ''}`;
    return `<div class="rf-opt${isCur ? ' cur' : ''}" data-rf="${sg ?? 'plain'}"><b>${esc(sgName(row.id, sg ?? undefined))}</b>${lines || '<span>—</span>'}${q && !isCur ? `<small>${esc(t('items.fx.dur'))}: ${q.dur}/${q.max}</small>` : ''}${btn}</div>`;
  }).join('');
  return `<div data-items-refitbox><div class="rf-top">${itemIcon(row, 48)}${gradeChip(row)}${sgChip(row)}${row.dur !== undefined ? durBar(row.dur, rowMax(row)) : ''}</div><div class="rf-grid">${cards}</div><small class="hint">${esc(t('items.refit_note'))}</small></div>`;
}

let sellN = 0;
const sellTx = () => `sl-${Date.now().toString(36)}-${(sellN++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function compareHtml(st: GameState, uid: string): string {
  const a = st.inventory.find((r) => r.uid === uid);
  if (!a) return `<p class="hint">—</p>`;
  const b = compareWith(st, a);
  if (!b) return `<p class="hint">${esc(t('items.compare_none'))}</p>`;
  const col = (r: Pick<InvStack, 'id' | 'g' | 'dur'>) => {
    const max = rowMax(r);
    return { g: (r.g ?? 0) as Grade, eff: Math.round((GRADE_EFFECT[(r.g ?? 0) as Grade]! - 1) * 100), max, dur: r.dur ?? max };
  };
  const ca = col(a);
  const cb = col(b);
  const mark = (x: number, y: number) => (x > y ? ' class="better"' : '');
  const row = (label: string, x: number, y: number, fmt: (n: number) => string) =>
    `<span>${esc(label)}</span><span${mark(x, y)}>${fmt(x)}</span><span${mark(y, x)}>${fmt(y)}</span>`;
  return `<div class="cmp" data-items-cmp>
    <span></span><div class="hd">${itemIcon(a, 48)}${gradeChip(a)}<small>${esc(t('items.this'))}</small></div>
    <div class="hd">${itemIcon(b, 48)}${gradeChip(b)}<small>${esc(t('items.current'))}</small></div>
    ${row(t('items.grade'), ca.g, cb.g, (n) => esc(gradeName(n)))}
    ${row(t('items.effect'), ca.eff, cb.eff, (n) => `+${n}%`)}
    ${row(t('items.max_dur'), ca.max, cb.max, (n) => String(n))}
    <span>${esc(t('items.durability'))}</span>${durBar(ca.dur, ca.max)}${durBar(cb.dur, cb.max)}
  </div>`;
}

/** Recipes whose output gets a quality roll (axe, pick, trail boots, ranger bag). */
export const qualityRecipes = (): Recipe[] => RECIPES.filter((r) => QUALITY_GEAR.has(r.output));

/** I-E4: recipe the odds screen was opened for (from the craft row) — outlined in the list. */
let oddsFocus = '';

function oddsHtml(st: GameState): string {
  const recs = qualityRecipes()
    .map((r) => {
      const o = craftOdds(st, r);
      const cum = cumulative(o.dist);
      const bars = o.dist
        .map(
          (p, gi) =>
            `<div class="od-bar" data-odds-grade="${gi}"><span>${esc(gradeName(gi))}</span><i style="--gc:${GRADE_COLORS[gi]};width:${p}%"></i><b>${p.toFixed(1)}%</b></div>`,
        )
        .join('');
      const atLeast = o.cap >= 2 /* cumulative(d)[g] = P(grade ≥ g) */ ? `${esc(t('items.odds_atleast'))} ${esc(gradeName(2))}: ${(cum[2] ?? 0).toFixed(1)}%` : '';
      return `<div class="od-rec" data-odds="${esc(r.id)}"${r.id === oddsFocus ? ' style="outline:2px solid #f3c969;border-radius:8px"' : ''}><div class="ix-row">${itemIcon({ id: r.output, g: 0 }, 24)}<b>${esc(nm(r.output))}</b>
        <small>${esc(t('items.odds_cap'))}: ${esc(gradeName(o.cap))}</small></div>${bars}<small class="od-in">${atLeast}</small></div>`;
    })
    .join('');
  const o0 = qualityRecipes()[0] ? craftOdds(st, qualityRecipes()[0]!) : null;
  const inputs = o0
    ? `<p class="od-in">${esc(t('items.odds_inputs'))}: ${esc(t('items.odds_station'))} ${o0.tier ? o0.tier : '—'} · ${esc(t('items.odds_condition'))} ${Math.round(o0.condition * 100)}% · ${esc(t('hud.level'))} ${st.vitals.level}</p>`
    : '';
  // I-E6: a worn bench lowers every chance above — repair it from here (opens the repair view with the bench selected)
  const wb = bestWorkbench(st);
  const wbPct = wb ? Math.round((stationDur(wb) / stationMax(wb)) * 100) : 100;
  const fixBench = wb && wbPct < 100
    ? `<button type="button" class="od-fix${wbPct < BENCH_WORN * 100 ? ' worn' : ''}" data-items-repair="b:${esc(wb.uid)}">🔧 ${esc(t('items.cq_repair_bench'))} · 🛠 ${wbPct}%</button>`
    : '';
  const v = st.vitals;
  const a = levelPower(v.level);
  const b = levelPower(v.level + 1);
  const d = (x: number, y: number, k = 1) => `+${((y - x) * k).toFixed(Math.abs((y - x) * k) < 1 ? 2 : 1)}`;
  const lv = `<div class="lv-tab" data-items-level>
    <span>${esc(t('hud.level'))}</span><b>${v.level}</b><span></span>
    <span>${esc(t('hud.xp'))}</span><b>${Math.round(v.xp)}/${requiredXp(v.level)}</b><span></span>
    <span>${esc(t('items.lv_next'))}</span><b>${esc(t('hud.level'))} ${v.level + 1}</b><span></span>
    <span>❤️ ${esc(t('hud.hp'))}</span><b>${Math.round(a.maxHp)}</b><small>${d(a.maxHp, b.maxHp)}</small>
    <span>⚡ ${esc(t('hud.stamina'))}</span><b>${Math.round(a.maxStamina)}</b><small>${d(a.maxStamina, b.maxStamina)}</small>
    <span>⛏ ${esc(t('items.lv_gather'))}</span><b>×${a.gatherSpeed.toFixed(2)}</b><small>${d(a.gatherSpeed, b.gatherSpeed, 100)}%</small>
    <span>🌲 ${esc(t('items.lv_yield'))}</span><b>×${a.gatherYield.toFixed(2)}</b><small>${d(a.gatherYield, b.gatherYield, 100)}%</small>
    <span>🎒 ${esc(t('hud.weight'))}</span><b>${carryCapacity(v.level).toFixed(1)} ${esc(t('hud.kg'))}</b><small>${d(carryCapacity(v.level), carryCapacity(v.level + 1))}</small>
  </div>`;
  return `<div class="od-grid"><div><h4>${esc(t('items.odds_title'))}</h4>${inputs}${fixBench}${recs}</div><div><h4>${esc(t('items.lv_title'))}</h4>${lv}</div></div>`;
}

export function mountItemsUi(root: HTMLElement, getGame: () => Game) {
  ensureItemsCss();
  mountItemsPc(getGame); // I-A3 PC layer: hover tooltips, right-click quick use, crate shift-click / drag (mouse only)
  const shops = mountWorkshops(root, getGame); // IP1 village workshops (tannery, ropewalk, weaver, kiln)
  const mkChip = mountMarketChip(root, getGame); // W2-07 s7 «🪙 Market» in the village column
  const store = mountStorage(root, getGame); // IP2 «My storage»
  const board = mountBoard(root, getGame, { openSite: shops.openSite, guide: shops.guide }); // I-F2 «Production»
  ensureItemsCss('items-ui-css', CSS + REPAIR_CSS);
  const ov = document.createElement('div');
  ov.id = 'itemsOv';
  ov.hidden = true;
  ov.innerHTML = `<div class="io-box" role="dialog" aria-modal="true"><div class="io-head"><h3></h3><button type="button" class="io-x" data-items-close>✕</button></div><div class="io-body"></div></div>`;
  root.appendChild(ov);
  const title = ov.querySelector('h3') as HTMLElement;
  const body = ov.querySelector('.io-body') as HTMLElement;
  let view: View | null = null;
  let sig = -1;

  const render = () => {
    const g = getGame();
    if (!view) return;
    ov.querySelector('[data-items-close]')?.setAttribute('aria-label', t('ui.close')); // audit A: RU/EN, follows the language
    if (view.kind === 'repair') {
      title.textContent = t('items.repair_title');
      view.sel = renderRepair(body, g, view.sel);
    } else if (view.kind === 'sell') {
      title.textContent = t('items.sell_title');
      body.innerHTML = sellHtml(g.state, view.uid);
    } else if (view.kind === 'refit') {
      title.textContent = t('items.refit_title');
      body.innerHTML = refitHtml(g.state, view.uid);
    } else if (view.kind === 'compare') {
      title.textContent = t('items.compare');
      body.innerHTML = compareHtml(g.state, view.uid);
    } else {
      title.textContent = t('items.details');
      body.innerHTML = oddsHtml(g.state);
    }
  };
  const open = (v: View) => {
    view = v;
    ov.hidden = false;
    sig = -1;
    render();
  };
  const close = () => {
    view = null;
    ov.hidden = true;
  };

  root.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest('[data-items-repair],[data-items-compare],[data-items-odds],[data-items-close],[data-rp-target],[data-rp-confirm],[data-items-sell],[data-items-sell-ok],[data-items-refit],[data-items-refit-ok],[data-items-eat],[data-items-fert],[data-items-upgrade],[data-items-tackon],[data-items-tackoff]') as HTMLElement | null;
    if (!el) {
      if (e.target === ov) close();
      return;
    }
    e.stopPropagation();
    if (el.dataset.itemsClose !== undefined) close();
    else if (el.dataset.itemsRepair !== undefined) open({ kind: 'repair', sel: el.dataset.itemsRepair || null });
    else if (el.dataset.itemsCompare) open({ kind: 'compare', uid: el.dataset.itemsCompare });
    else if (el.dataset.itemsSell) open({ kind: 'sell', uid: el.dataset.itemsSell });
    else if (el.dataset.itemsRefit) open({ kind: 'refit', uid: el.dataset.itemsRefit });
    else if (el.dataset.itemsEat !== undefined) getGame().command({ type: 'eatCrop', g: Number(el.dataset.itemsEat) } as never);
    else if (el.dataset.itemsFert !== undefined) getGame().command({ type: 'farmFertilize' } as never);
    else if (el.dataset.itemsUpgrade) getGame().command({ type: 'upgradeTool', tool: el.dataset.itemsUpgrade } as never);
    else if (el.dataset.itemsTackon) {
      const [item, uid] = el.dataset.itemsTackon.split('|');
      getGame().command({ type: 'horseTackOn', item, uid: uid || undefined } as never);
    }
    else if (el.dataset.itemsTackoff) getGame().command({ type: 'horseTackOff', slot: el.dataset.itemsTackoff } as never);
    else if (el.dataset.itemsRefitOk) {
      const [uid, sg] = el.dataset.itemsRefitOk.split('|');
      getGame().command({ type: 'itemRefit', uid, sg: sg || null, txId: sellTx() } as never);
      render();
    }
    else if (el.dataset.itemsSellOk) {
      getGame().command({ type: 'sellUid', uid: el.dataset.itemsSellOk, txId: sellTx() } as never);
      close();
    }
    else if (el.dataset.itemsOdds !== undefined) {
      oddsFocus = el.dataset.itemsOdds; // I-E4: '' from the bag's Details button, a recipe id from the craft row
      open({ kind: 'odds' });
      if (oddsFocus) ov.querySelector<HTMLElement>(`[data-odds="${window.CSS.escape(oddsFocus)}"]`)?.scrollIntoView({ block: 'center' });
    }
    else if (el.dataset.rpTarget && view?.kind === 'repair') {
      view.sel = el.dataset.rpTarget;
      render();
    } else if (el.dataset.rpConfirm !== undefined && view?.kind === 'repair' && view.sel) {
      confirmRepair(getGame(), view.sel);
      render();
    }
  });

  let bagSig = -1;
  /** Audit B: allocation-free signatures (was a JSON string of the whole bag every frame). */
  const bagHash = (s: GameState) => hashInto(hashInto(hashRows(HASH0, s.inventory), s.equipment), s.equipQ);
  return {
    open,
    close,
    /**
     * I2: true once when the open bag panel's rows or worn gear changed outside a tap (an online room applies the command on the
     * server, so the bag must redraw when the answer arrives, not only on the next tap). The caller redraws its panel.
     */
    bagChanged(g: Game): boolean {
      const s = g.state;
      if (s.panel !== 'inventory') {
        bagSig = -1;
        return false;
      }
      const next = bagHash(s);
      if (bagSig === -1) {
        bagSig = next; // just opened: the panel was drawn from this very state
        return false;
      }
      if (next === bagSig) return false;
      bagSig = next;
      return true;
    },
    /** Re-render when the relevant state changed (bag rows, worn gear, level). Cheap signature, no per-frame DOM churn. */
    update(g: Game) {
      shops.update(g); // IP1
      mkChip.update(g); // W2-07 s7
      store.update(g); // IP2
      board.update(g); // I-F2
      if (!view) return;
      const s = g.state;
      let next = hashInto(hashRows(HASH0, s.inventory), s.equipQ);
      next = hashInto(hashInto(hashInto(next, s.vitals.level), s.vitals.xp), s.builds.length);
      if (next !== sig) {
        sig = next;
        render();
      }
    },
  };
}


// ==== I-E3: quality odds + bench condition in the craft window (one row in the recipe's needs list) ====

/** Bench condition under which the row says «repair the bench» (worn benches lower the odds, repair.ts craftMastery). */
export const BENCH_WORN = 0.5;

/** For graded outputs: «⭐ likely grade N% · 🛠 bench condition %», or '' for plain recipes. */
export function craftQualityRow(st: GameState, r: Recipe): string {
  if (!QUALITY_GEAR.has(r.output)) return '';
  const o = craftOdds(st, r);
  let gi = 0;
  o.dist.forEach((p, i) => (p > o.dist[gi]! ? (gi = i) : 0));
  const bench = benchInReach(st);
  const worn = bench && o.condition < BENCH_WORN;
  const pct = Math.round(o.dist[gi]!);
  // I-E4: the whole row opens the exact odds screen (data-items-odds, handled by mountItemsUi); kids see stars, no numbers
  if (st.childMode) {
    const stars = '⭐'.repeat(gi + 1);
    return `<li class="${worn ? 'no' : 'ok'}" data-craft-quality="${gi}" data-items-odds="${esc(r.id)}" role="button"><span class="cs-ci">${stars}</span><span class="cs-cn"><b style="color:${GRADE_COLORS[gi]}">${esc(gradeName(gi))}</b></span><b class="cs-cq">${worn ? '🛠❗' : bench ? '🛠✓' : '🛠?'}</b></li>`;
  }
  const benchTxt = bench ? `🛠 ${esc(t('items.cq_bench'))} ${Math.round(o.condition * 100)}%${worn ? ` · ${esc(t('items.cq_fix_bench'))}` : ''}` : `🛠 ${esc(t('items.cq_go_bench'))}`;
  return `<li class="${worn ? 'no' : 'ok'}" data-craft-quality="${gi}" data-items-odds="${esc(r.id)}" role="button"><span class="cs-ci">⭐</span><span class="cs-cn">${esc(t('items.cq_likely'))}: <b style="color:${GRADE_COLORS[gi]}">${esc(gradeName(gi))}</b> ›</span><b class="cs-cq">${pct}%</b><small class="cs-src">${benchTxt}</small></li>`;
}
