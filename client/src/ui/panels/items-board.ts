/**
 * ITEMS I-F2 — «📋 Производство / Production»: every workshop of the world on one sheet (shared/production-board.ts).
 * Opens from any element with `data-items-board` (the Workshops and My storage headers). Tabs Mine / Here / All; a «best
 * job now» card (where to make it and where it sells best); per workshop: crew, tools, food, storage, my jobs with why
 * they are slow, my box, its blockers with the fix the game already has, and what each recipe earns. Actions run the
 * existing commands (claim, repair, smith, cancel) and only where you stand (the server checks); far workshops get a
 * compass guide. Kid mode: my jobs and boxes as big tiles, no prices. Rendering only: the server decides.
 * I-G2: on top, «while you were away» from the production journal (shared/production-log.ts): batches made, wages, the
 * waits that are still true with their way there; «✓ Got it» marks it read. The dock chip adds «✅ N» new batches.
 * I-G4: «🔗 Chain» cards (kiln → smelter → forge …): my job at each step, what my boxes there hold vs what the next batch
 * eats, and the workshop to start when a standing order waits for input.
 */
import type { Game } from '@shared/types.ts';
import { productionBoard, type BoardSite, type ProductionBoard, type BoardRecipe, type BoardJob } from '@shared/production-board.ts';
import { villageMarket } from '@shared/market.ts';
import { awayReport, type AwayReport } from '@shared/production-log.ts';
import { chainRun, CHAIN_REPEAT, type VillageChain } from '@shared/production-chains.ts';
import { feedQuote, feedUnits, villageFood, FEED_MAX, CHAIN_FEED, type FeedQuote } from '@shared/village-feed.ts';
import { plainTotal } from '@shared/inventory.ts';
import { gi } from '../gicon';
import { ensureItemsCss } from './items-art.ts';
import { dur } from './items-storage.ts';
import { L, esc, nameOf, txId } from './text.ts';

export const KINDS: Record<string, [string, string, string]> = {
  sawmill: ['🪚', 'Лесопилка', 'Sawmill'],
  tannery: ['🟫', 'Дубильня', 'Tannery'],
  ropewalk: ['🪢', 'Канатная', 'Ropewalk'],
  weaver: ['🧵', 'Ткацкая', 'Weaver'],
  kiln: ['🔥', 'Углежогная печь', 'Charcoal kiln'],
  mill: ['🌾', 'Мельница', 'Mill'],
  bakery: ['🍞', 'Пекарня', 'Bakery'],
  smelter: ['⚒️', 'Плавильня', 'Smelter'],
  brickworks: ['🧱', 'Кирпичный двор', 'Brickworks'],
  forge: ['🔨', 'Кузница', 'Forge'],
};
const kindName = (k: string): string => (KINDS[k] ? L(KINDS[k]![1], KINDS[k]![2]) : k);

const CSS = `
#tf-prod[hidden], #tf-prod-chip[hidden] { display: none !important; }
#tf-prod { z-index: 61; }
#tf-prod .tf-site-head .bd-tab { min-height: 40px; padding: 2px 12px; border-radius: 10px; border: 1px solid #8fb5d9; background: #2b4a66; color: #f1f6fb; font: 600 13px Outfit, system-ui, sans-serif; }
#tf-prod .tf-site-head .bd-tab.on { background: #c4a15a; border-color: #e6c46e; color: #1b160a; }
#tf-prod .tf-site-head .bd-tabs { display: inline-flex; gap: 4px; margin-right: auto; }
#tf-prod .bd-best { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 6px 10px; margin-bottom: 6px; border-radius: 10px; background: rgba(243,210,122,.12); border: 1px solid rgba(243,210,122,.45); font-size: 14px; }
#tf-prod .bd-best b { color: #f3d27a; }
#tf-prod .bd-s { padding: 6px 8px; border-radius: 10px; background: rgba(255,255,255,.06); margin-bottom: 6px; font-size: 14px; line-height: 1.35; }
#tf-prod .bd-s.near { border: 1px solid #9ec27a; }
#tf-prod .bd-h { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
#tf-prod .bd-h b { font-size: 15px; }
#tf-prod .bd-h small { opacity: .75; }
#tf-prod .bd-h .bd-go { margin-left: auto; }
#tf-prod .bd-chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 3px 0; }
#tf-prod .bd-chips span { padding: 1px 8px; border-radius: 999px; background: rgba(255,255,255,.08); font-size: 13px; }
#tf-prod .bd-chips span.bad { background: rgba(255,120,100,.18); color: #ffb0a2; }
#tf-prod .bd-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 3px 0; }
#tf-prod .bd-row.bad { color: #ffb0a2; }
#tf-prod .bd-row i { font-style: normal; opacity: .75; }
#tf-prod .bd-bar { display: inline-block; width: 72px; height: 8px; border-radius: 4px; background: rgba(255,255,255,.15); overflow: hidden; vertical-align: middle; }
#tf-prod .bd-bar > span { display: block; height: 100%; background: #9ec27a; }
#tf-prod button.bd-b { min-height: 40px; padding: 2px 12px; border-radius: 8px; border: 1px solid #e8bd68; background: rgba(232,189,104,.14); color: var(--ink, #eef3ea); font: 600 13px Outfit, system-ui, sans-serif; }
#tf-prod button.bd-b:disabled { opacity: .5; }
#tf-prod button.bd-b.go { border-color: #8fb5d9; background: #2b4a66; }
#tf-prod .bd-rec { display: flex; flex-wrap: wrap; gap: 4px 10px; margin: 3px 0; font-size: 13px; }
#tf-prod .bd-rec span.up { color: #b9e08f; }
#tf-prod .bd-rec span.down { color: #ffb0a2; opacity: .9; }
#tf-prod .bd-kid { display: flex; flex-wrap: wrap; gap: 8px; margin: 6px 0; }
#tf-prod .bd-kid > span { display: inline-flex; flex-direction: column; align-items: center; justify-content: center; min-width: 76px; min-height: 76px; padding: 4px; border-radius: 14px; background: rgba(255,255,255,.1); font-size: 15px; font-weight: 700; }
#tf-prod .bd-kid > span .gi, #tf-prod .bd-kid > span img { width: 36px; height: 36px; font-size: 32px; }
#tf-prod.kid button.bd-b { min-height: 64px; min-width: 140px; font-size: 20px; border-radius: 16px; }
#tf-prod .bd-away { padding: 6px 10px; margin-bottom: 6px; border-radius: 10px; background: rgba(158,194,122,.14); border: 1px solid rgba(158,194,122,.55); font-size: 14px; }
#tf-prod .bd-away .bd-row { margin: 2px 0; }
#tf-prod .bd-away .bd-made { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; }
#tf-prod .bd-away .bd-seen { margin-left: auto; }
#tf-prod .tf-site-head h3, #tf-prod [data-bd-totals], #tf-prod .tf-site-head .bd-tab { white-space: nowrap; }
#tf-prod .tf-site-head .bd-tab { padding: 2px 9px; }
#tf-prod .bd-chain { padding: 6px 10px; margin-bottom: 6px; border-radius: 10px; background: rgba(143,181,217,.12); border: 1px solid rgba(143,181,217,.5); font-size: 14px; }
#tf-prod .bd-chain .bd-flow { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; margin-top: 3px; }
#tf-prod .bd-step { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; background: rgba(255,255,255,.08); }
#tf-prod .bd-step.fix { background: rgba(255,120,100,.18); color: #ffb0a2; }
#tf-prod .bd-bar { display: inline-block; width: 90px; height: 8px; border-radius: 4px; background: rgba(255,255,255,.12); vertical-align: middle; overflow: hidden; }
#tf-prod .bd-bar i { display: block; height: 100%; background: #e0b35a; }
#tf-prod .bd-kidfeed { display: block; width: 100%; min-height: 64px; font-size: 22px; margin: 0 0 8px; }
#tf-prod .bd-link { font-size: 13px; opacity: .9; }
#tf-prod .bd-link.short { color: #ffb0a2; opacity: 1; }
`;

export type BoardTab = 'mine' | 'here' | 'all';
export interface BoardHooks {
  /** Open the Workshops sheet on this site (only for a workshop you stand at; not the sawmill, it has its own panel). */
  openSite?(site: string): boolean;
  /** Compass guide chip to a village (items-guide.ts, shared with the Workshops sheet). */
  guide?(v: string, label: () => string): void;
}

const vName = (g: Game, v: string): string => {
  const n = villageMarket(g.state, v)?.name as { ru: string; en: string } | undefined;
  return n ? L(n.ru, n.en) : v;
};
const signed = (n: number): string => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;

/** Which sites a tab shows: mine = my jobs / my box; here = workshops of the village I stand in; all = every workshop. */
export function sitesFor(b: ProductionBoard, tab: BoardTab): BoardSite[] {
  if (tab === 'mine') return b.sites.filter((s) => s.mine.length || Object.keys(s.box).length);
  if (tab === 'here') return b.sites.filter((s) => s.near);
  return b.sites;
}
/** The tab a fresh sheet opens on: mine when I have anything running or waiting, else here, else all. */
export function defaultTab(b: ProductionBoard): BoardTab {
  if (sitesFor(b, 'mine').length) return 'mine';
  if (sitesFor(b, 'here').length) return 'here';
  return 'all';
}

const WHY: Record<string, [string, string]> = {
  queue: ['в очереди', 'queued'],
  nocrew: ['ждёт свободных людей', 'waiting for a free worker'],
  full: ['склад полон', 'storage full'],
  tools: ['медленно: инструмент изношен', 'slow: tools worn'],
  hungry: ['медленно: деревня голодает', 'slow: the village is hungry'],
  inputs: ['ждёт сырья в твоих ящиках здесь', 'waiting for goods in your boxes here'],
  stocked: ['запас набран — продолжит, когда заберёшь', 'stock reached — goes on when you take some'], // I-G3
  feeding: ['ждёт предыдущий шаг цепочки — он в работе', 'waits for the step before — it is at work'], // I-G5
};

function jobHtml(j: BoardJob, near: boolean): string {
  const pct = j.units ? Math.round((100 * j.done) / j.units) : 0;
  const why = j.why ? ` · <i>${L(WHY[j.why]![0], WHY[j.why]![1])}</i>` : ` · ${L('в работе', 'working')}`;
  const cancel = near ? ` <button type="button" class="bd-b" data-bd="cancel" data-id="${esc(j.id)}">${L('Отмена', 'Cancel')}</button>` : '';
  const order = `${j.src === 'box' ? ' 📦' : ''}${j.rep ? ` <span data-bd-rep="${j.rep}">🔁 ${j.rep}</span>` : ''}${j.until ? ` <span data-bd-until="${j.until}">🎯 ${j.until}</span>` : ''}${j.feed ? ` <span data-bd-feed="${j.feed}">🏘 ${j.feed}</span>` : ''}`; // I-F5, I-G3, I-G7
  const eta = j.why === 'inputs' || j.why === 'stocked' || j.why === 'feeding' ? '' : ` · ~${dur(j.eta)}`;
  return `<div class="bd-row${j.why === 'full' || j.why === 'nocrew' || j.why === 'inputs' ? ' bad' : ''}" data-bd-job="${esc(j.id)}" data-why="${j.why ?? ''}">${gi(j.output)} <span class="bd-bar"><span style="width:${pct}%"></span></span> <b>${j.done}/${j.units}</b> ${esc(nameOf(j.output))}${order}${eta}${why}${cancel}</div>`;
}

function recHtml(g: Game, r: BoardRecipe): string {
  if (r.net === null) return '';
  const at = r.sellAt ? vName(g, r.sellAt) : '';
  const dem = r.demand && r.demand.qty > 0 ? ` · ${L('спрос', 'bids')} ${r.demand.qty}×${r.demand.best}` : '';
  const after = r.netAfter ?? r.net;
  const fr = r.freight ? ` · 🐎 −${r.freight}` : ''; // I-F3: a courier to carry it there
  return `<span class="${after > 0 ? 'up' : 'down'}" data-bd-rec="${esc(r.recipe)}" data-net="${after}">${gi(r.output)} ${esc(nameOf(r.output))} → ${esc(at)} ${r.est ? '≈' : ''}${r.price}${fr} · <b>${signed(after)}</b>/${L('шт', 'unit')}${dem}</span>`;
}

/** Priced recipes one by one; the unpriced ones (not exchange goods) folded into one quiet line. */
function recsHtml(g: Game, rs: BoardRecipe[]): string {
  const priced = rs.filter((r) => r.net !== null).map((r) => recHtml(g, r));
  const flat = rs.filter((r) => r.net === null);
  const rest = flat.length
    ? `<span data-bd-unpriced="${flat.length}">${flat.map((r) => `${gi(r.output)} ${esc(nameOf(r.output))}`).join(', ')} <i>— ${L('не торгуется на бирже', 'not exchange goods')}</i></span>`
    : '';
  return priced.join('') + rest;
}

/** I-G6: the best food I can give this village now — from my workshop boxes there first (nothing carried), else the bag. */
export function feedOffer(g: Game, v: string, site?: string): { item: string; src?: 'box'; q: FeedQuote } | null {
  const p = (g.state.market as { prod?: { box: Record<string, Record<string, Record<string, number>>> } } | undefined)?.prod;
  const mine = p?.box[g.state.activeId] ?? {};
  const cands: Array<{ item: string; src?: 'box'; n: number }> = [];
  for (const [st, items] of Object.entries(mine))
    if (st.split(':')[1] === v && (!site || st === site)) for (const [k, n] of Object.entries(items)) if (feedUnits(k) > 0 && n > 0) cands.push({ item: k, src: 'box', n });
  if (!site) for (const row of g.state.inventory) if (feedUnits(row.id) > 0 && !(row as { g?: unknown }).g && !(row as { uid?: unknown }).uid) cands.push({ item: row.id, n: row.qty });
  for (const c of cands) {
    const q = feedQuote(g.state, v, c.item, Math.min(FEED_MAX, c.src === 'box' ? c.n : plainTotal(g.state.inventory, c.item as never)), c.src);
    if (q.ok) return { item: c.item, ...(c.src ? { src: c.src } : {}), q };
  }
  return null;
}
const feedBtn = (v: string, o: NonNullable<ReturnType<typeof feedOffer>>): string =>
  ` <button type="button" class="bd-b" data-bd="feed" data-v="${esc(v)}" data-item="${esc(o.item)}" data-n="${o.q.qty}"${o.src ? ' data-src="box"' : ''}>🍞 ${L('Накормить деревню', 'Feed the village')}: ${gi(o.item)} ×${o.q.qty} · 🪙 +${o.q.pay}</button>`;

function blockersHtml(g: Game, s: BoardSite): string {
  const out: string[] = [];
  for (const b of s.blockers) {
    if (b.blocker === 'tools') {
      const cost = Object.entries(b.repair ?? {});
      const have = cost.every(([k, n]) => plainTotal(g.state.inventory, k as never) >= n);
      const btns = s.near
        ? ` <button type="button" class="bd-b" data-bd="fix" data-site="${esc(s.site)}" ${have ? '' : 'disabled'}>🔧 ${cost.map(([k, n]) => `${gi(k)} ${n}`).join(' ')}</button>` +
          (b.smith ? ` <button type="button" class="bd-b" data-bd="smith" data-site="${esc(s.site)}" ${g.state.coins >= b.smith ? '' : 'disabled'}>⚒ ${L('Кузнец', 'Smith')}: 🪙 ${b.smith}</button>` : '')
        : ` <i>${L('почини на месте', 'repair it there')}</i>`;
      out.push(`<div class="bd-row bad" data-bd-block="tools">🛠 ${L('Инструмент', 'Tools')} ${s.tools}% · ×${s.speed}${btns}</div>`);
    } else if (b.blocker === 'hungry') {
      const o = s.near && !feedOffer(g, s.v, s.site) ? feedOffer(g, s.v) : null; // I-G6 (the box row of this site has its own button)
      out.push(`<div class="bd-row bad" data-bd-block="hungry">🍞 ${L('В деревне нет еды — продай ей еду на рынке', 'The village is out of food — sell it food at its market')}${o ? feedBtn(s.v, o) : ''}</div>`);
    } else if (b.blocker === 'full') {
      const mine = Object.keys(s.box).length > 0;
      out.push(
        `<div class="bd-row bad" data-bd-block="full">📦 ${L('Склад полон', 'Storage full')} ${s.stored}/${s.outCap}${mine ? ` · ${L('забери свой ящик', 'claim your box')}` : ` · ${L('ждёт, пока заберут', 'waits for owners to claim')}`}</div>`,
      );
    } else if (b.blocker === 'nocrew') {
      out.push(`<div class="bd-row bad" data-bd-block="nocrew">👷 ${L('Все люди заняты — работа подождёт', 'Everyone is busy — the work waits')}</div>`);
    } else if (b.blocker === 'queue' && s.mine.some((j) => j.why === 'queue')) {
      out.push(`<div class="bd-row" data-bd-block="queue">⏳ ${L('Место освободится через', 'A slot frees in')} ~${dur(b.wait ?? 0)}</div>`);
    }
  }
  return out.join('');
}

function siteHtml(g: Game, s: BoardSite): string {
  const where = s.near ? `🏠 ${L('здесь', 'here')}` : s.dist !== null ? `🚶 ${s.dist} ${L('м', 'm')}` : '';
  const go = s.near
    ? !s.site.startsWith('sawmill:')
      ? `<button type="button" class="bd-b go bd-go" data-bd="open" data-site="${esc(s.site)}">${L('Открыть', 'Open')}</button>`
      : ''
    : `<button type="button" class="bd-b go bd-go" data-bd="guide" data-site="${esc(s.site)}">➜ ${L('Путь', 'Route')}</button>`;
  const bad = (k: string) => (s.blockers.some((b) => b.blocker === k) ? ' class="bad"' : '');
  const chips = `<div class="bd-chips"><span${bad('nocrew')}>👷 ${s.crew ? `${s.busy}/${s.slots}` : L('нет людей', 'no crew')}</span><span${bad('tools')}>🛠 ${s.tools}%</span><span${bad('hungry')}>🍞 ${s.fed ? L('сыты', 'fed') : L('голод', 'hungry')}</span><span${bad('full')}>📦 ${s.stored}/${s.outCap}</span>${s.jobs > s.busy ? `<span>⏳ ${s.jobs - s.busy}</span>` : ''}</div>`;
  const box = Object.entries(s.box);
  const boxRow = box.length
    ? `<div class="bd-row" data-bd-box="${esc(s.site)}">📦 ${box.map(([k, n]) => `${gi(k)} ${esc(nameOf(k))} ×${n}`).join(' · ')}${s.near ? ` <button type="button" class="bd-b" data-bd="claim" data-site="${esc(s.site)}">${L('Забрать', 'Claim')}</button>` : ''}${(() => {
        const o = s.near ? feedOffer(g, s.v, s.site) : null; // I-G6: bread from the bakery box straight into the village store
        return o ? feedBtn(s.v, o) : '';
      })()}</div>`
    : '';
  return `<div class="bd-s${s.near ? ' near' : ''}" data-bd-site="${esc(s.site)}">
    <div class="bd-h">${KINDS[s.kind]?.[0] ?? '🏭'} <b>${esc(kindName(s.kind))}</b> <small>${esc(vName(g, s.v))} · ${where}</small>${go}</div>
    ${chips}${blockersHtml(g, s)}${s.mine.map((j) => jobHtml(j, s.near)).join('')}${boxRow}
    <div class="bd-rec">${recsHtml(g, s.recipes)}</div>
  </div>`;
}

const AWAY_WAIT: Record<string, [string, string, string]> = {
  starved: ['🔁', 'постоянный заказ ждёт сырья в твоих ящиках', 'your standing order waits for goods in your boxes'],
  full: ['📦', 'склад полон — забери свой ящик', 'storage full — claim your box'],
  worn: ['🛠', 'инструмент затупился — почини', 'tools went dull — repair them'],
};

/** I-G2: «while you were away» — what the workshops did for me since my last «Got it», and what still waits. */
function awayHtml(g: Game, b: ProductionBoard, r: AwayReport, kid: boolean): string {
  if (!r.unread || (!r.batches && !r.waits.length && !Object.keys(r.fed).length)) return '';
  const made = Object.entries(r.made).filter(([, n]) => n > 0);
  const seen = `<button type="button" class="bd-b bd-seen" data-bd="seen">${kid ? '👍 ' + L('Понятно', 'OK') : '✓ ' + L('Понятно', 'Got it')}</button>`;
  if (kid) {
    const tiles = made.map(([k, n]) => `<span>${gi(k)}<b>×${n}</b><small>✅</small></span>`).join('');
    return `<div class="bd-away" data-bd-away="${r.batches}"><div class="bd-h"><b>${L('Пока тебя не было, мастерские сделали', 'While you were away the workshops made')}</b>${seen}</div><div class="bd-kid">${tiles}</div></div>`;
  }
  const head = `📰 <b>${r.since ? `${L('Пока тебя не было', 'While you were away')} (~${dur(r.secs)})` : L('Новое в мастерских', 'News from the workshops')}</b>`;
  const madeRow = r.batches
    ? `<div class="bd-row bd-made" data-bd-made="${r.batches}">✅ ${L(`Готово партий: ${r.batches}`, `${r.batches} ${r.batches === 1 ? 'batch' : 'batches'} made`)} — ${made.map(([k, n]) => `${gi(k)} ${esc(nameOf(k))} ×${n}`).join(' · ')}${r.wages ? ` · 🪙 ${L('плата', 'wages')} ${r.wages}` : ''}</div>`
    : '';
  const waits = r.waits
    .map((w) => {
      const [k, v] = w.site.split(':') as [string, string];
      const s = b.sites.find((x) => x.site === w.site);
      const [ic, ru, en] = AWAY_WAIT[w.k]!;
      const what = w.k === 'starved' && w.item ? ` (${gi(w.item)} ${esc(nameOf(w.item))})` : '';
      const btn = s?.near
        ? k === 'sawmill'
          ? ''
          : ` <button type="button" class="bd-b go" data-bd="open" data-site="${esc(w.site)}">${L('Открыть', 'Open')}</button>`
        : ` <button type="button" class="bd-b go" data-bd="guide" data-site="${esc(w.site)}">➜ ${L('Путь', 'Route')}</button>`;
      return `<div class="bd-row bad" data-bd-wait="${w.k}" data-site="${esc(w.site)}">${ic} ${KINDS[k]?.[0] ?? '🏭'} ${esc(kindName(k))} (${esc(vName(g, v))}): ${L(ru, en)}${what}${btn}</div>`;
    })
    .join('');
  const fedItems = Object.entries(r.fed).filter(([, n]) => n > 0);
  const fedRow = fedItems.length
    ? `<div class="bd-row" data-bd-fed="${fedItems.reduce((a, [, n]) => a + n, 0)}">🏘 ${L('Накормлено в деревне', 'Fed to the village')}: ${fedItems.map(([k, n]) => `${gi(k)} ${esc(nameOf(k))} ×${n}`).join(' · ')} · 🪙 +${r.fedPay}</div>`
    : ''; // I-G7
  const paused = r.stocked ? `<div class="bd-row" data-bd-stocked="${r.stocked}">🎯 ${L(`Заказов на паузе (запас набран): ${r.stocked}`, `${r.stocked} ${r.stocked === 1 ? 'order' : 'orders'} paused: stock reached`)}</div>` : ''; // I-G5
  return `<div class="bd-away" data-bd-away="${r.batches}"><div class="bd-h">${head}${seen}</div>${madeRow}${fedRow}${waits}${paused}</div>`;
}

/** I-G9: villages I work in that run out of food — feed here, or the route there. */
function hungryHtml(g: Game, b: ProductionBoard, kid: boolean): string {
  return b.hungry
    .map((h) => {
      if (kid) {
        if (h.near) return ''; // the big «give bread» tile (I-G8) covers the village I stand in
        return `<button type="button" class="bd-b bd-kidfeed go" data-bd="guide" data-bd-hungry="${esc(h.v)}" data-site="${esc(h.site)}">🍞 ${esc(vName(g, h.v))} ${L('голодает', 'is hungry')} ➜</button>`;
      }
      const o = h.near ? feedOffer(g, h.v) : null;
      const act = h.near
        ? o
          ? feedBtn(h.v, o)
          : ` <i>${L('принеси хлеб или овощи', 'bring bread or vegetables')}</i>`
        : ` <button type="button" class="bd-b go" data-bd="guide" data-site="${esc(h.site)}">➜ ${L('Путь', 'Route')}${h.dist !== null ? ` ${h.dist} ${L('м', 'm')}` : ''}</button>`;
      const left = h.food < 1 ? L('еды нет — мастерские работают медленнее', 'no food — the workshops slow down') : `${L('еды на', 'food for')} ${h.days} ${L('дн.', h.days === 1 ? 'day' : 'days')}`;
      return `<div class="bd-row bad" data-bd-hungry="${esc(h.v)}">🍞 <b>${esc(vName(g, h.v))}</b>: ${left}${act}</div>`;
    })
    .join('');
}

/** I-G4: one village's chain as a flow of steps (my job's state at each) joined by what I have vs what the next batch eats. */
function stepState(st: VillageChain['steps'][number]): string {
  const j = st.job;
  if (!j) return '—';
  if (j.why === 'inputs') return `⚠ ${L('ждёт сырья', 'needs input')}`;
  if (j.why === 'feeding') return `⏳ ${L('ждёт прошлый шаг', 'waits for feed')}`; // I-G5
  if (j.why === 'stocked') return `🎯 ${j.until}`;
  if (j.why === 'full') return `📦 ${L('полон', 'full')}`;
  return `⏳ ${j.done}/${j.units}${j.rep ? ` 🔁${j.rep}` : ''}`;
}
function chainHtml(g: Game, c: VillageChain): string {
  const flow = c.steps
    .map((st, i) => {
      const step = `<span class="bd-step${c.fix === i ? ' fix' : ''}" data-bd-step="${esc(st.kind)}">${KINDS[st.kind]?.[0] ?? '🏭'} ${esc(kindName(st.kind))} <small>${stepState(st)}</small></span>`;
      const l = c.links[i];
      const link = l ? ` <span class="bd-link${l.short ? ' short' : ''}" data-bd-link="${esc(l.item)}" data-have="${l.have}">→ ${gi(l.item)} 📦 ${l.have}/${l.need} →</span> ` : '';
      return step + link;
    })
    .join('');
  let fix = '';
  if (c.fix !== null) {
    const feed = c.steps[c.fix]!;
    const eat = c.steps[c.fix + 1]!;
    const item = c.links[c.fix]!.item;
    const btn = feed.near
      ? feed.kind === 'sawmill'
        ? ''
        : ` <button type="button" class="bd-b go" data-bd="open" data-site="${esc(feed.site)}">${L('Открыть', 'Open')}</button>`
      : ` <button type="button" class="bd-b go" data-bd="guide" data-site="${esc(feed.site)}">➜ ${L('Путь', 'Route')}</button>`;
    fix = `<div class="bd-row bad" data-bd-chain-fix="${esc(feed.site)}">⚠ ${esc(kindName(eat.kind))} ${L('ждёт', 'waits for')} ${gi(item)} ${esc(nameOf(item))} — ${L('запусти', 'start the')} ${esc(kindName(feed.kind))}${btn}</div>`;
  }
  // I-G8: a chain that ends in village food shows how long the village store lasts
  const isFood = feedUnits(c.steps[c.steps.length - 1]!.output) > 0;
  const vf = isFood ? villageFood(g.state, c.v) : null;
  const bar = vf
    ? `<div class="bd-row${vf.low ? ' bad' : ''}" data-bd-food="${vf.days}">🍞 ${L('Еды в деревне на', 'Village food for')} ${vf.days} ${L('дн.', vf.days === 1 ? 'day' : 'days')} <span class="bd-bar"><i style="width:${Math.min(100, Math.round((vf.food / Math.max(1, vf.cap)) * 100))}%"></i></span> <small>${vf.food}/${vf.cap}</small></div>`
    : '';
  // I-G5: start matched standing orders on every free step in one tap (only where I stand: the server checks too)
  let run = '';
  if (c.steps.every((x) => x.near)) {
    const plan = chainRun(g.state, c);
    if (plan.cmds.length) {
      const bag = Object.entries(plan.bag).map(([k, n]) => `${gi(k)} ${n}`).join(' ');
      const why = plan.ok ? '' : ` <i>${plan.reason === 'need' ? L('не хватает сырья в сумке или монет', 'not enough in the bag or coins') : plan.reason === 'limit' ? L('лимит заказов', 'job limit') : ''}</i>`;
      run = `<div class="bd-row" data-bd-run="${esc(c.v)}"><button type="button" class="bd-b" data-bd="run" data-v="${esc(c.v)}" ${plan.ok ? '' : 'disabled'}>▶ ${L('Запустить всю цепочку', 'Run the whole chain')} ×${1 + CHAIN_REPEAT}</button> <small>🪙 −${plan.wage} · ${bag}${plan.food ? ` · 🏘 ${L('кормить деревню до', 'keep the village fed to')} ${CHAIN_FEED}` : ''} · ${L('плата и сырьё вернутся при отмене', 'wages and goods come back on cancel')}</small>${why}</div>`;
    }
  }
  return `<div class="bd-chain" data-bd-chain="${esc(c.v)}"><b>🔗 ${L('Цепочка', 'Chain')} · ${esc(vName(g, c.v))}</b><div class="bd-flow">${flow}</div>${bar}${fix}${run}</div>`;
}

/** I-G8: kid mode — one big «give bread to the village» tile when the village I stand in is hungry and I have food for it. */
function kidFeedHtml(g: Game, b: ProductionBoard): string {
  const v = b.sites.find((s) => s.near)?.v;
  const vf = v ? villageFood(g.state, v) : null;
  if (!v || !vf?.low) return '';
  const o = feedOffer(g, v);
  if (!o) return '';
  return `<button type="button" class="bd-b bd-kidfeed" data-bd="feed" data-bd-kidfeed="${esc(v)}" data-v="${esc(v)}" data-item="${esc(o.item)}" data-n="${o.q.qty}"${o.src ? ' data-src="box"' : ''}>${gi(o.item)} 🍞 ${L('Дай хлеб деревне', 'Give bread to the village')} <b>×${o.q.qty}</b></button>`;
}

function kidHtml(g: Game, b: ProductionBoard): string {
  return kidFeedHtml(g, b) + kidSites(g, b);
}
function kidSites(g: Game, b: ProductionBoard): string {
  const mine = sitesFor(b, 'mine');
  if (!mine.length) return `<p class="tf-site-muted">${L('Мастерские пока ничего для тебя не делают.', 'No workshop is making anything for you yet.')}</p>`;
  return mine
    .map((s) => {
      const tiles = [
        ...s.mine.map((j) => `<span data-bd-job="${esc(j.id)}">${gi(j.output)}<b>${j.done}/${j.units}</b><small>⏳</small></span>`),
        ...Object.entries(s.box).map(([k, n]) => `<span>${gi(k)}<b>×${n}</b><small>✅</small></span>`),
      ].join('');
      const take = s.near && Object.keys(s.box).length ? `<button type="button" class="bd-b" data-bd="claim" data-site="${esc(s.site)}">✋ ${L('Забрать', 'Take')}</button>` : '';
      return `<div class="bd-s${s.near ? ' near' : ''}" data-bd-site="${esc(s.site)}"><div class="bd-h">${KINDS[s.kind]?.[0] ?? '🏭'} <b>${esc(kindName(s.kind))}</b> <small>${esc(vName(g, s.v))}${s.near ? ' 🏠' : ''}</small>${take}</div><div class="bd-kid">${tiles}</div></div>`;
    })
    .join('');
}

/**
 * I-F4: how many things on the board want you somewhere else: my jobs that stopped (storage full / no free worker /
 * I-F5 a repeat with no inputs in my boxes) plus
 * workshops in OTHER villages where my finished goods wait, plus (I-G9) villages I work in that run out of food. 0 = no chip.
 */
export function boardAlert(b: ProductionBoard): number {
  let n = 0;
  for (const s of b.sites) {
    n += s.mine.filter((j) => j.why === 'full' || j.why === 'nocrew' || j.why === 'inputs').length;
    if (!s.near && Object.keys(s.box).length) n += 1;
  }
  return n + b.hungry.length; // I-G9: a village I work in runs out of food
}

export function mountBoard(root: HTMLElement, getGame: () => Game, hooks: BoardHooks = {}): { update(g: Game): void; open(tab?: BoardTab): void } {
  ensureItemsCss('items-board-css', CSS);
  const sheet = document.createElement('div');
  sheet.id = 'tf-prod';
  sheet.className = 'tf-site';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  root.append(sheet);
  // I-F4: a dock chip when production needs you somewhere else (a job of mine is stuck, or goods wait in another village);
  // goods waiting where you stand already have IP2's «📦 Take» chip, so they do not count here.
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-prod-chip';
  chip.className = 'tf-site-chip';
  chip.hidden = true;
  chip.dataset.itemsBoard = 'mine';
  root.append(chip);
  let tab: BoardTab | null = null;
  let sig = '';
  let tick = 0;
  let shownTab: BoardTab | null = null;

  const open = (t?: BoardTab) => {
    tab = t ?? null;
    sheet.hidden = false;
    sig = '';
    render(getGame());
  };
  // open from anywhere (Workshops / My storage headers carry data-items-board)
  document.addEventListener('click', (ev) => {
    const el = (ev.target as HTMLElement | null)?.closest?.('[data-items-board]') as HTMLElement | null;
    if (!el) return;
    const t = el.dataset.itemsBoard;
    open(t === 'mine' || t === 'here' || t === 'all' ? t : undefined);
  });
  // a running job changes the sheet every second; a re-render between finger down and up would eat the tap
  let holdUntil = 0;
  const hold = () => (holdUntil = performance.now() + 700);
  sheet.addEventListener('pointerdown', hold);
  sheet.addEventListener('touchstart', hold, { passive: true });
  sheet.addEventListener('click', (ev) => {
    holdUntil = 0;
    const el = (ev.target as HTMLElement).closest('[data-bd]') as HTMLElement | null;
    if (!el) return;
    const g = getGame();
    const act = el.dataset.bd!;
    const site = el.dataset.site ?? '';
    const tx = txId(g.state.activeId);
    if (act === 'x') {
      sheet.hidden = true;
      return;
    }
    if (act === 'tab') tab = (el.dataset.id as BoardTab) || 'all';
    else if (act === 'claim') g.command({ type: 'jobClaim', site, txId: tx } as never);
    else if (act === 'seen') g.command({ type: 'prodSeen' } as never); // I-G2
    else if (act === 'feed')
      g.command({ type: 'feedVillage', villageId: el.dataset.v, item: el.dataset.item, qty: Number(el.dataset.n) || 1, ...(el.dataset.src === 'box' ? { src: 'box' } : {}), txId: tx } as never); // I-G6
    else if (act === 'run') {
      // I-G5: one jobStart per free step, feeders first (each is checked on its own by the server)
      const c = productionBoard(g.state, g.state.activeId).chains.find((x) => x.v === el.dataset.v);
      const plan = c ? chainRun(g.state, c) : null;
      if (plan?.ok) for (const cmd of plan.cmds) g.command({ ...cmd, txId: txId(g.state.activeId) } as never);
    }
    else if (act === 'claimAll') {
      const b = productionBoard(g.state, g.state.activeId);
      for (const c of b.claims[el.dataset.v ?? ''] ?? []) g.command({ ...c, txId: txId(g.state.activeId) } as never);
    } else if (act === 'fix') g.command({ type: 'siteRepair', site, txId: tx } as never);
    else if (act === 'smith') g.command({ type: 'siteRepair', site, by: 'smith', txId: tx } as never);
    else if (act === 'cancel') g.command({ type: 'jobCancel', id: el.dataset.id, txId: tx } as never);
    else if (act === 'open') {
      if (hooks.openSite?.(site)) sheet.hidden = true;
      return;
    } else if (act === 'guide') {
      const [k, v] = site.split(':') as [string, string];
      hooks.guide?.(v, () => `${KINDS[k]?.[0] ?? '🏭'} ${kindName(k)} · ${vName(getGame(), v)}`);
      sheet.hidden = true;
      return;
    }
    sig = '';
    render(g);
  });

  function render(g: Game): void {
    const b = productionBoard(g.state, g.state.activeId);
    const kid = !!g.state.childMode;
    const t = tab ?? defaultTab(b);
    const away = awayReport(g.state, g.state.activeId); // I-G2
    const food = g.state.inventory.reduce((a, x) => a + (feedUnits(x.id) > 0 ? x.qty : 0), 0); // I-G9: the feed buttons follow the bag
    const next = JSON.stringify([b, t, kid, L('ru', 'en'), g.state.coins, away, food]);
    if (next === sig) return;
    sig = next;
    sheet.classList.toggle('kid', kid);
    const here = b.sites.find((s) => s.near)?.v;
    const claimHere = here ? (b.claims[here] ?? []) : [];
    const tabs = (['mine', 'here', 'all'] as const)
      .map((id) => `<button type="button" class="bd-tab${id === t ? ' on' : ''}" data-bd="tab" data-id="${id}">${id === 'mine' ? L('Мои', 'Mine') : id === 'here' ? L('Здесь', 'Here') : L('Все', 'All')} ${sitesFor(b, id).length}</button>`)
      .join('');
    const best = b.bestHere ?? b.best;
    const bestCard =
      !kid && best
        ? `<div class="bd-best" data-bd-best="${esc(best.site)}">💡 ${L('Выгоднее всего сейчас', 'Best job now')}: ${KINDS[best.site.split(':')[0]!]?.[0] ?? '🏭'} <b>${esc(kindName(best.site.split(':')[0]!))}</b> (${esc(vName(g, best.v))}) → ${gi(best.output)} ${esc(nameOf(best.output))} → ${L('продать', 'sell')}: ${esc(best.sellAt ? vName(g, best.sellAt) : '')} · <b>${signed(best.net)}</b> ${L('монет за шт с оплатой обоза', 'coins a unit after the courier')} ${
            best.near
              ? best.site.startsWith('sawmill:')
                ? ''
                : `<button type="button" class="bd-b go" data-bd="open" data-site="${esc(best.site)}">${L('Открыть', 'Open')}</button>`
              : `<button type="button" class="bd-b go" data-bd="guide" data-site="${esc(best.site)}">➜ ${L('Путь', 'Route')}</button>`
          }</div>`
        : '';
    const list = sitesFor(b, t);
    // I-G4: my chains — every one on «Mine», the ones of this village on «Here»
    const chains = kid || t === 'all' ? '' : b.chains.filter((c) => (t === 'mine' ? c.mine : c.steps.some((x) => x.near))).map((c) => chainHtml(g, c)).join('');
    const body = (kid
      ? kidHtml(g, b)
      : list.length
        ? list.map((s) => siteHtml(g, s)).join('')
        : `<p class="tf-site-muted">${t === 'mine' ? L('Пока ни одна мастерская ничего для тебя не делает. Открой «Все», чтобы выбрать.', 'No workshop is working for you yet. Open «All» to pick one.') : L('Ты не в деревне с мастерскими.', 'You are not in a village with workshops.')}</p>`);
    const keep = (sheet.querySelector('.tf-site-scroll') as HTMLElement | null)?.scrollTop ?? 0; // a running job re-renders every second: keep the scroll
    sheet.innerHTML = `
      <div class="tf-site-head">
        <h3>📋 ${L('Производство', 'Production')}</h3>
        ${kid ? '' : `<span class="bd-tabs">${tabs}</span>`}
        <span data-bd-totals="1">⚙️ ${b.totals.jobs}${b.totals.blocked ? ` · ⚠ ${b.totals.blocked}` : ''} · 📦 ${b.totals.waiting}</span>
        <button type="button" class="tf-site-x" data-bd="x" aria-label="${L('Закрыть', 'Close')}">✕</button>
      </div>
      <div class="tf-site-scroll">${awayHtml(g, b, away, kid)}${hungryHtml(g, b, kid)}${bestCard}${chains}${body}</div>
      ${claimHere.length ? `<div class="tf-site-foot"><button type="button" class="tf-site-go claim" data-bd="claimAll" data-v="${esc(here!)}">${L('Забрать всё здесь', 'Claim all here')} (${claimHere.length})</button></div>` : ''}`;
    const sc = sheet.querySelector('.tf-site-scroll') as HTMLElement | null;
    if (sc && keep && t === shownTab) sc.scrollTop = keep;
    shownTab = t;
  }

  return {
    open,
    update(g: Game) {
      if (sheet.hidden) {
        if (tick++ % 30) return; // the chip: twice a second is plenty
        const n = sheet.hidden ? boardAlert(productionBoard(g.state, g.state.activeId)) : 0;
        const fresh = n > 0 ? awayReport(g.state, g.state.activeId).batches : 0; // I-G2: batches made since my last look
        const txt = `📋 ${L('Производство', 'Production')} ⚠ ${n}${fresh ? ` · ✅ ${fresh}` : ''}`;
        if (chip.textContent !== txt) chip.textContent = txt;
        chip.hidden = !(n > 0);
        const dock = document.getElementById('tf-near-dock');
        if (dock && chip.parentElement !== dock) {
          dock.appendChild(chip);
          chip.classList.add('tf-near-dock-chip');
        }
        return;
      }
      chip.hidden = true;
      if (tick++ % 10) return; // a read over every workshop of the world: 6 times a second is plenty
      if (performance.now() < holdUntil) return;
      render(g);
    },
  };
}
