/**
 * ITEMS IP1 — «Мастерские / Workshops»: the village workshops other than the sawmill (tannery, ropewalk, weaver, kiln —
 * data/production.json) on the E08 job engine. Chip when you stand in a village that has one; a tab per workshop there;
 * recipe line, crew, queue, your box, units ×1/×5/×10, a quote before Start (inputs, wage, output, ETA), Cancel, Claim.
 * The sawmill keeps its own panel (sawmill-ui.ts). Rendering only: the server decides.
 */
import type { Game } from '@shared/types.ts';
import { jobQuote, jobView, sitesOf } from '@shared/production.ts';
import { REPEAT_MAX } from '@shared/production-chain.ts'; // I-F5
import { feedUnits } from '@shared/village-feed.ts'; // I-G7
import { RECIPES } from '@shared/data.ts';
import { plainTotal } from '@shared/inventory.ts'; // I-E7
import { villageMarket } from '@shared/market.ts';
import { chainHints, workshopWorth } from '@shared/workshop-worth.ts'; // IP4
import { exchangeHubs } from '@shared/orderbook.ts';
import { mountGuide } from './items-guide.ts'; // I-D2
import { ensureItemsCss } from './items-art.ts';
import { gi } from '../gicon';
import { L, esc, localToast, nameOf, txId } from './text.ts';
import { shiftHtml, shiftSig } from './shift-ui.ts'; // ==== LEAD ==== G-5c

const KIND: Record<string, [string, string, string]> = {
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
const PROF: Record<string, [string, string]> = {
  hunter: ['охотник', 'hunter'],
  forager: ['собиратель', 'forager'],
  porter: ['носильщик', 'porter'],
  fisher: ['рыбак', 'fisher'],
  farmer: ['фермер', 'farmer'],
  lumberjack: ['лесоруб', 'lumberjack'],
  mason: ['каменщик', 'mason'],
  builder: ['строитель', 'builder'],
  trader: ['торговец', 'trader'],
};
/** I-G7: «keep the village food at» steps (stock food units). */
const FEED_STEPS = [0, 20, 40, 80];
/** I-G3: «keep in my boxes» targets, in batches' worth of output. */
const KEEP_K = [0, 2, 5, 10];
const kindName = (k: string): string => (KIND[k] ? L(KIND[k]![1], KIND[k]![2]) : k);

/** Workshops (not the sawmill) in the village the player stands in. */
export function shopsNear(g: Game): string[] {
  const pid = g.state.activeId;
  return sitesOf(g.state).filter((s) => !s.startsWith('sawmill:') && jobView(g.state, pid, s).site?.near);
}

const WS_CSS = `
#tf-workshop .tf-ws-hubs { display: inline-flex; gap: 4px; flex-wrap: wrap; vertical-align: middle; }
#tf-workshop .tf-ws-hubs button, #tf-workshop .tf-ws-go { min-height: 40px; padding: 2px 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,.25); background: var(--btn, #2b3a2e); color: var(--ink, #eef3ea); font: 600 13px Outfit, system-ui, sans-serif; }
#tf-workshop .tf-ws-hubs button.on { background: rgba(158,194,122,.35); border-color: #9ec27a; }
#tf-workshop .tf-ws-go { border-color: #f3d27a; color: #f3d27a; }
#tf-workshop .tf-site-tools { margin: 6px 0; font-size: 14px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
#tf-workshop .tf-site-tools.worn { color: #ff9a8a; }
#tf-workshop .tf-site-tools button { min-height: 40px; padding: 2px 12px; border-radius: 8px; border: 1px solid #e8bd68; background: rgba(232,189,104,.14); color: var(--ink, #eef3ea); font: 600 13px Outfit, system-ui, sans-serif; }
#tf-workshop .tf-site-tools button:disabled { opacity: .5; }
`;

export function mountWorkshops(
  root: HTMLElement,
  getGame: () => Game,
): { update(g: Game): void; openSite(site: string): boolean; guide(v: string, label: () => string): void } {
  ensureItemsCss('items-workshops-css', WS_CSS);
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-shop-chip';
  chip.className = 'tf-site-chip';
  chip.hidden = true;
  const sheet = document.createElement('div');
  sheet.id = 'tf-workshop';
  sheet.className = 'tf-site';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  root.append(chip, sheet);

  let open: string | null = null;
  let units = 5;
  let hubSel: string | undefined; // I-D1: worth line at another hub
  const recSel: Record<string, string> = {}; // I-D3a: chosen recipe per workshop
  const srcSel: Record<string, 'box' | undefined> = {}; // I-F5: inputs from my boxes in this village (per workshop)
  let repSel = 0; // I-F5: standing order — batches to repeat after the first
  let feedN = 0; // I-G7 keep the village fed: target food store (0 = off)
  let keepK = 0; // I-G3 keep stocked: target = keepK batches' worth of output in my boxes here (0 = off)
  const guide = mountGuide(root);
  let sig = '';
  const close = () => {
    open = null;
    sheet.hidden = true;
    sig = '';
  };

  chip.addEventListener('click', () => {
    const g = getGame();
    const near = shopsNear(g);
    if (!near.length) return;
    open = near[0]!;
    sheet.hidden = false;
    sig = '';
    render(g);
  });

  sheet.addEventListener('click', (ev) => {
    const el = (ev.target as HTMLElement).closest('[data-ws]') as HTMLElement | null;
    if (!el || !open) return;
    const g = getGame();
    const act = el.dataset.ws!;
    const tx = txId(g.state.activeId);
    if (act === 'x') return close();
    if (act === 'tab') open = el.dataset.id || open;
    else if (act === 'hub') hubSel = el.dataset.id || undefined;
    else if (act === 'rec') recSel[open] = el.dataset.id || '';
    else if (act === 'guide') {
      const v = el.dataset.v!;
      const k = el.dataset.k!;
      guide.set(v, () => {
        const n = villageMarket(getGame().state, v)?.name as { ru: string; en: string } | undefined;
        return `${KIND[k]?.[0] ?? '🏭'} ${kindName(k)} · ${n ? L(n.ru, n.en) : v}`;
      });
      return close();
    } else if (act === 'u') units = Math.max(1, Math.min(50, Number(el.dataset.n) || units));
    else if (act === 'src') srcSel[open] = el.dataset.id === 'box' ? 'box' : undefined; // I-F5
    else if (act === 'rep') repSel = Math.max(0, Math.min(REPEAT_MAX, Number(el.dataset.n) || 0)); // I-F5
    else if (act === 'feed') feedN = FEED_STEPS.includes(Number(el.dataset.n)) ? Number(el.dataset.n) : 0; // I-G7
    else if (act === 'keep') keepK = KEEP_K.includes(Number(el.dataset.n)) ? Number(el.dataset.n) : 0; // I-G3
    else if (act === 'start') {
      const rid = recSel[open] || undefined;
      const src = srcSel[open];
      const q = jobQuote(g.state, open, units, rid, { src, repeat: repSel });
      const ok = g.command({
        type: 'jobStart',
        site: open,
        units,
        ...(rid ? { recipe: rid } : {}),
        ...(src ? { src } : {}),
        ...(repSel ? { repeat: repSel } : {}), // I-F5
        ...(repSel && keepK ? { until: keepK * q.out.n } : {}), // I-G3
        ...(feedN && feedUnits(q.out.item) > 0 ? { feed: feedN } : {}), // I-G7
        quote: { wage: q.wage, n: q.out.n, item: q.out.item },
        txId: tx,
      } as never);
      if (!ok)
        localToast(
          q.reason === 'far'
            ? L('Подойдите ближе к мастерской', 'Get closer to the workshop')
            : q.reason === 'limit'
              ? L('Слишком много ваших заказов здесь', 'Too many of your jobs here')
              : q.reason === 'need'
                ? L('Не хватает сырья или монет', 'Not enough materials or coins')
                : L('Не удалось начать работу', 'Could not start the job'),
        );
    } else if (act === 'claim') g.command({ type: 'jobClaim', site: open, txId: tx } as never);
    else if (act === 'cancel') g.command({ type: 'jobCancel', id: el.dataset.id, txId: tx } as never);
    else if (act === 'shift') g.command({ type: 'jobShift', site: open, on: !shiftSig(g, open).startsWith('true') } as never); // ==== LEAD ==== G-5c
    else if (act === 'fix') g.command({ type: 'siteRepair', site: open, txId: tx } as never); // I-E7
    else if (act === 'smith') g.command({ type: 'siteRepair', site: open, by: 'smith', txId: tx } as never); // I-E10
    sig = '';
    render(g);
  });

  function render(g: Game): void {
    if (!open) return;
    const near = shopsNear(g);
    if (!near.includes(open)) return close();
    const view = jobView(g.state, g.state.activeId, open);
    const site = view.site!;
    const recs = site.recipes ?? [site.recipe];
    const rid = recSel[open] && recs.includes(recSel[open]!) ? recSel[open]! : site.recipe;
    const rec = RECIPES.find((r) => r.id === rid);
    const src = srcSel[open];
    const q = jobQuote(g.state, open, units, rid, { src, repeat: repSel }); // I-F5
    const qBox = jobQuote(g.state, open, units, rid, { src: 'box' });
    const boxHas = Object.keys(qBox.inputs).some((k) => (qBox.have[k] ?? 0) > 0); // anything of mine waiting here that this recipe eats
    const boxN = Object.values(view.box).reduce((a, n) => a + n, 0);
    const worth = workshopWorth(g.state, open, units, Math.round(q.wage / (1 + repSel)), hubSel, rid); // one batch
    const hints = q.reason === 'need' ? chainHints(g.state, q.inputs, q.have) : [];
    const next = JSON.stringify([open, rid, near, units, src, repSel, keepK, feedN, boxHas, q, view.jobs, view.crew, view.box, site.stored, worth, hints, view.tools, view.fed, shiftSig(g, open), L('ru', 'en')]);
    if (next === sig) return;
    sig = next;
    const kind = site.kind;
    // I-F5: where the inputs come from (the bag, or my finished goods in this village's workshops) and a standing order
    // I-G7: a food workshop can keep the village store filled from my box (paid like selling it food)
    const vFood = Math.floor(g.state.villages.find((x) => x.id === open.split(':')[1])?.stock.food ?? 0);
    const feedLine =
      feedUnits(q.out.item) > 0
        ? `<div class="tf-site-units" data-ws-feed="1">🏘 ${L('Кормить деревню до', 'Keep the village food at')}: ${FEED_STEPS.map((n) => `<button type="button" class="${feedN === n ? 'on' : ''}" data-ws="feed" data-n="${n}">${n ? `🍞 ${n}` : L('нет', 'off')}</button>`).join('')} <small>${L('сейчас', 'now')} ${vFood}</small></div>`
        : '';
    const orderLine = feedLine + `<div class="tf-site-units" data-ws-order="1">${
      boxHas || src === 'box'
        ? `<button type="button" class="${src ? '' : 'on'}" data-ws="src" data-id="bag">🎒 ${L('Из сумки', 'From the bag')}</button><button type="button" class="${src === 'box' ? 'on' : ''}" data-ws="src" data-id="box">📦 ${L('Из моих ящиков здесь', 'From my boxes here')}</button>`
        : ''
    }${[0, 1, 3, REPEAT_MAX].map((n) => `<button type="button" class="${repSel === n ? 'on' : ''}" data-ws="rep" data-n="${n}">${n ? `🔁 ${n}` : L('Один раз', 'Once')}</button>`).join('')}</div>${
      repSel
        ? `<div class="tf-site-units" data-ws-keep="1">🎯 ${L('Держать в ящиках', 'Keep in my boxes')}: ${KEEP_K.map((k) => `<button type="button" class="${keepK === k ? 'on' : ''}" data-ws="keep" data-n="${k}">${k ? `${gi(q.out.item)} ${k * q.out.n}` : L('нет', 'off')}</button>`).join('')}</div>`
        : ''
    }${
      repSel ? `<p class="tf-site-muted" data-ws-rep-note="1">🔁 ${L('Повторит ещё', 'Repeats')} ${repSel} ${L('раз(а): сырьё берёт из твоих ящиков в этой деревне, плата бригаде за все партии — сразу (вернётся при отмене)', 'more times: inputs from your boxes in this village, the crew wage for every batch is held now (refunded on cancel)')}${keepK ? `. ${L(`Пауза, когда в ящиках здесь ${keepK * q.out.n}; продолжит сам, когда заберёшь.`, `Pauses when your boxes here hold ${keepK * q.out.n}; goes on by itself when you take some.`)}` : ''}</p>` : ''
    }`;
    const recipe = rec
      ? `${Object.entries(rec.cost)
          .map(([k, n]) => `${gi(k)} ${n} ${esc(nameOf(k))}`)
          .join(' + ')} → ${gi(rec.output)} ${rec.qty} ${esc(nameOf(rec.output))}`
      : '';
    const tabs = near
      .map((s) => {
        const k = s.split(':')[0]!;
        return `<button type="button" class="${s === open ? 'on' : ''}" data-ws="tab" data-id="${esc(s)}">${KIND[k]?.[0] ?? ''} ${esc(kindName(k))}</button>`;
      })
      .join('');
    // I-E7: the workshop's tools — condition, what it does to speed, and a repair with your own wood + scrap
    const tl = view.tools;
    const fixCost = Object.entries(tl.repair);
    const haveAll = fixCost.every(([k, n]) => plainTotal(g.state.inventory, k as never) >= n);
    const toolsLine = `<p class="tf-site-tools${tl.cond < 60 ? ' worn' : ''}" data-ws-tools="${tl.cond}">🛠 ${L('Инструмент', 'Tools')} ${tl.cond}%${
      tl.mul < 1 ? ` · ${L('скорость', 'speed')} ×${tl.mul.toFixed(2).replace(/0$/, '')}` : ` · ${L('полная скорость', 'full speed')}`
    }${
      fixCost.length
        ? ` <button type="button" data-ws="fix" ${haveAll ? '' : 'disabled'}>🔧 ${L('Починить', 'Repair')}: ${fixCost.map(([k, n]) => `${gi(k)} ${n}`).join(' ')}</button>` +
          (tl.smith > 0 ? ` <button type="button" data-ws="smith" data-ws-smith="${tl.smith}" ${g.state.coins >= tl.smith ? '' : 'disabled'}>⚒ ${L('Кузнец', 'Smith')}: 🪙 ${tl.smith}</button>` : '') // I-E10
        : ''
    }</p>`;
    // I-E8: the crew eats from the village stock; with no food left it works slower until someone sells the village food
    const fedLine = view.fed.ok
      ? `<p class="tf-site-tools" data-ws-fed="1">🍞 ${L('Бригада сыта', 'Crew fed')}</p>`
      : `<p class="tf-site-tools worn" data-ws-fed="0">🍞 ${L('В деревне нет еды', 'The village is out of food')} · ${L('скорость', 'speed')} ×${view.fed.mul} · ${L('продай деревне еду на рынке', 'sell the village food at its market')}</p>`;
    const crew = view.crew.length
      ? `<ul class="tf-site-crew">${view.crew.map((c) => `<li>${esc(PROF[c.profession] ? L(PROF[c.profession]![0], PROF[c.profession]![1]) : c.profession)} <small>×${c.speed}</small></li>`).join('')}</ul>`
      : `<p class="tf-site-note">${L('Ждём работников деревни…', 'Waiting for village workers…')}</p>`;
    const jobs = view.jobs.length
      ? view.jobs
          .map((j) => {
            const st =
              j.state === 'stocked'
                ? `🎯 ${L('запас набран', 'stock reached')} ${j.until}` // I-G3
                : j.state === 'starved'
                ? L('ждёт сырья в твоих ящиках', 'waiting for goods in your boxes') // I-F5
                : j.state === 'idle'
                ? L('ждёт людей', 'waiting for crew')
                : j.state === 'blocked'
                  ? L('склад полон', 'storage full')
                  : j.state === 'queued'
                    ? L('в очереди', 'queued')
                    : L('в работе', 'working');
            return `<div class="tf-site-job" data-job="${esc(j.id)}"><b>${j.done}/${j.units}</b> <span>${st}${j.rep ? ` · 🔁 ${j.rep}` : ''}${j.feed ? ` · 🏘 ${j.feed}` : ''}${j.src === 'box' ? ' · 📦' : ''}${j.mine ? '' : ` · ${L('чужой', 'other')}`}</span>
              <em>~${j.eta} ${L('с', 's')}</em>${j.mine ? `<button type="button" data-ws="cancel" data-id="${esc(j.id)}">${L('Отмена', 'Cancel')}</button>` : ''}</div>`;
          })
          .join('')
      : `<p class="tf-site-muted">${L('Очереди нет', 'No jobs in queue')}</p>`;
    const box = Object.entries(view.box)
      .map(([id, n]) => `${gi(id)} ${esc(nameOf(id))} ×${n}`)
      .join(' · ');
    const why =
      q.reason === 'need' ? L('не хватает сырья или монет', 'not enough materials or coins') : q.reason === 'limit' ? L('лимит заказов', 'job limit') : q.reason === 'far' ? L('далеко', 'too far') : '';
    const quote = `${Object.entries(q.inputs)
      .map(([k, n]) => `${gi(k)} −${n} (${L('есть', 'have')} ${q.have[k] ?? 0})`)
      .join(' · ')} · ${L('монеты', 'coins')} −${q.wage} · ${gi(q.out.item)} +${q.out.n} · ~${q.eta} ${L('с', 's')}${q.crew === 0 ? ` · ${L('ждёт бригаду', 'waits for crew')}` : ''}${why ? ` · ${why}` : ''}`;
    const vName = (v: string): string => {
      const n = villageMarket(g.state, v)?.name as { ru: string; en: string } | undefined;
      return n ? L(n.ru, n.en) : v;
    };
    const hubs = exchangeHubs(g.state);
    const hubBtns =
      worth && hubs.length > 1
        ? `<span class="tf-ws-hubs">${hubs.map((h) => `<button type="button" class="${h === worth.hub ? 'on' : ''}" data-ws="hub" data-id="${esc(h)}">${esc(vName(h))}</button>`).join('')}</span>`
        : '';
    const worthLine = worth
      ? `<p class="tf-site-muted" data-ws-worth="1">${L('На бирже', 'At the exchange')} (${esc(vName(worth.hub))}): ${L('сырьё', 'inputs')} ≈${worth.inputs} + ${L('плата', 'wage')} ${worth.wage} → ${gi(q.out.item)} ≈${worth.output} · <b>${worth.net >= 0 ? '+' : ''}${worth.net}</b> ${L('монет', 'coins')} ${hubBtns}</p>`
      : '';
    const hintLine = hints.length
      ? `<p class="tf-site-note" data-ws-hint="1">${hints
          .map(
            (h) =>
              `${gi(h.item)} ${esc(nameOf(h.item))} — ${
                h.from.length
                  ? h.from
                      .map(
                        (f) =>
                          `${KIND[f.kind]?.[0] ?? '🏭'} ${esc(kindName(f.kind))}: ${f.villages.map((v) => `<button type="button" class="tf-ws-go" data-ws="guide" data-k="${esc(f.kind)}" data-v="${esc(v)}">${esc(vName(v))} ➜</button>`).join(' ')}`,
                      )
                      .join('; ')
                  : L('добывается или покупается', 'gather or buy it')
              }`,
          )
          .join(' · ')}</p>`
      : '';
    sheet.innerHTML = `
      <div class="tf-site-head">
        <h3>${KIND[kind]?.[0] ?? '🏭'} ${esc(kindName(kind))}</h3>
        <span>${L('Склад', 'Storage')} ${site.stored}/${site.outCap}</span>
        <button type="button" class="tf-site-x" data-items-board="1" aria-label="${L('Производство', 'Production')}">📋</button>
        <button type="button" class="tf-site-x" data-items-storage="1" aria-label="${L('Мои склады', 'My storage')}">📦</button>
        <button type="button" class="tf-site-x" data-ws="x" aria-label="${L('Закрыть', 'Close')}">✕</button>
      </div>
      <div class="tf-site-scroll">
        ${near.length > 1 ? `<div class="tf-site-units" data-ws-tabs="1">${tabs}</div>` : ''}
        ${recs.length > 1 ? `<div class="tf-site-units" data-ws-recipes="1">${recs.map((id) => { const r = RECIPES.find((x) => x.id === id); return r ? `<button type="button" class="${id === rid ? 'on' : ''}" data-ws="rec" data-id="${esc(id)}">${gi(r.output)} ${esc(nameOf(r.output))}</button>` : ''; }).join('')}</div>` : ''}
        <p class="tf-site-muted" data-ws-recipe="1">${recipe} · ${L('плата деревне', 'wage to the village')} ${site.wagePerUnit}/${L('шт', 'unit')}</p>
        ${worthLine}${hintLine}
        <h4>${L('Бригада', 'Crew')}</h4>
        ${crew}
        ${shiftHtml(g, open, 'data-ws')}
        ${toolsLine}
        ${fedLine}
        <h4>${L('Очередь', 'Queue')}</h4>
        ${jobs}
        ${orderLine}
        <h4>${L('Ваш ящик', 'Your box')}</h4>
        <p data-ws-box="1">${box || L('пусто', 'empty')}</p>
      </div>
      <div class="tf-site-foot">
        <div class="tf-site-units">${[1, 5, 10].map((n) => `<button type="button" class="${units === n ? 'on' : ''}" data-ws="u" data-n="${n}">×${n}</button>`).join('')}</div>
        <p class="tf-site-muted" data-ws-quote="1">${quote}</p>
        <button type="button" class="tf-site-go" data-ws="start" ${q.ok ? '' : 'disabled'}>${L('Начать', 'Start')} ×${units}</button>
        <button type="button" class="tf-site-go claim" data-ws="claim" ${boxN <= 0 ? 'disabled' : ''}>${L('Забрать', 'Claim')}</button>
      </div>`;
  }

  return {
    /** I-F2: open this sheet on a workshop you stand at (the production board's «Open»); false when it is not near. */
    openSite(site: string): boolean {
      const g = getGame();
      if (!shopsNear(g).includes(site)) return false;
      open = site;
      sheet.hidden = false;
      sig = '';
      render(g);
      return true;
    },
    guide: (v: string, label: () => string) => guide.set(v, label), // I-F2: the board's «Route»
    update(g: Game) {
      guide.update(g); // I-D2
      const near = shopsNear(g);
      chip.textContent = `🏭 ${L('Мастерские', 'Workshops')}`;
      chip.hidden = !(near.length && sheet.hidden);
      // sit in the near-action column with Post / Board / Sawmill / Exchange when it exists (G149)
      const dock = document.getElementById('tf-near-dock');
      if (dock && chip.parentElement !== dock) {
        dock.appendChild(chip);
        chip.classList.add('tf-near-dock-chip');
      }
      if (!sheet.hidden) render(g);
    },
  };
}
