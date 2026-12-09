/**
 * LEAD G-3 — the stall window (shared/shops.ts). Near an open stall that is not yours a "Stall" chip appears; the sheet lists
 * the shelf with the price and one-tap Buy (1 / 10). The owner opens the same sheet from the crate window ("🏪 Stall"): per item
 * a − / + price stepper (inside the allowed band, with what villagers would pay now), the till with "Take coins", "Restock" (the
 * crate window) and "Close stall". Every tap carries its own txId; the price the buyer saw is sent with the buy, so a repriced shelf
 * answers "price changed" and nothing moves.
 *
 * G-5: the title shows the tier (🏪 Stall / 🏬 Shop / 🏛️ Emporium). The owner's "⚙ Manage" opens one card: what the next tier
 * gives (shelves, customers, reach) and a ✓ / ✗ list of what it needs (craft rank, materials with have / need, coins), one
 * "Build" button that is live only when everything is there; G-5b the shopkeeper (hire / let go); Close stall.
 * G-9: "📒 Ledger" — all the owner's shops in plain words (income from villagers / family, the keeper's share, upgrades, net,
 * best sellers, coins waiting in the tills).
 */
import type { Game, PlacedBuild } from '@shared/types.ts';
import { CONTAINER_REACH, isContainer } from '@shared/container.ts';
import { tradeName } from './shift-ui.ts'; // ==== LEAD ==== G-7b
import { BRAND_COLORS, BRAND_ICONS, BRAND_NAME_MAX, brandOf, familyLedger } from '@shared/shop-brand.ts'; // ==== LEAD ==== G-9b
import { SHOP_TIERS, shopLedger, shopOf, shopView, tierOf } from '@shared/shops.ts';
import { rankTitle } from '@shared/guild-titles.ts';
import { t } from '../../i18n';
import { gi } from '../gicon';
import { ensureItemsCss, gradeChip } from './items-art.ts';
import { L, esc, memberName, nameOf, txId } from './text.ts';

export interface ShopUi {
  update(game: Game): void;
  open(uid: string): void;
}

const CSS = `
.tf-shop .sh-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 6px; align-content: start; }
.tf-shop .sh-row { display: grid; grid-template-columns: 36px 1fr auto; gap: 2px 8px; align-items: center; padding: 6px 8px; border-radius: 10px; background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.18); }
.tf-shop .sh-row .gi { width: 32px; height: 32px; grid-row: span 2; }
.tf-shop .sh-row b { font-size: 15px; }
.tf-shop .sh-row small { font-size: 12px; opacity: .8; }
.tf-shop .sh-act { grid-column: 3; grid-row: 1 / span 2; display: flex; gap: 6px; align-items: center; }
.tf-shop button.sh-b { min-width: 56px; min-height: 44px; border-radius: 10px; border: 1px solid rgba(255,255,255,.2); background: var(--btn, #2b3a2e); color: var(--ink, #eef3ea); font: 700 14px Outfit, system-ui, sans-serif; padding: 0 10px; }
.tf-shop button.sh-b.main { background: rgba(196,161,90,.35); border-color: #c4a15a; }
.tf-shop button.sh-b:disabled { opacity: .45; }
.tf-shop .sh-price { min-width: 52px; text-align: center; font-weight: 700; color: #fff1c9; }
.tf-shop .sh-empty { margin: 8px 0; opacity: .8; grid-column: 1 / -1; }
.tf-shop .w1-foot { flex-wrap: wrap; }
body[data-shop-near="1"] #w1-crate-chip { display: none !important; }
.tf-shop .sh-tier { font-size: 12px; padding: 2px 8px; border-radius: 999px; background: rgba(196,161,90,.25); border: 1px solid #c4a15a; color: #fff1c9; white-space: nowrap; }
.tf-shop .sh-up { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; align-content: start; }
.tf-shop .sh-up section.wide { grid-column: 1 / -1; }
.tf-shop .sh-up section.need { grid-column: 2; grid-row: 1 / span 2; }
.tf-shop .sh-up section.keep { grid-column: 1; }
.tf-shop .sh-up section { padding: 8px 10px; border-radius: 10px; background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.18); }
.tf-shop .sh-up h4 { margin: 0 0 6px; font-size: 15px; }
.tf-shop .sh-up ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.tf-shop .sh-up li { display: flex; align-items: center; gap: 6px; font-size: 14px; min-height: 30px; }
.tf-shop .sh-up li .gi { width: 26px; height: 26px; }
.tf-shop .sh-up li.ok::before { content: '✓'; color: #8fe08a; font-weight: 700; width: 14px; }
.tf-shop .sh-up li.no::before { content: '✗'; color: #ff8a7a; font-weight: 700; width: 14px; }
.tf-shop .sh-up li.gain::before { content: '▲'; color: #ffd76a; width: 14px; }
.tf-shop .sh-up li small { opacity: .8; margin-left: auto; }
.tf-shop .sh-brand { font-size: 12px; padding: 2px 8px; border-radius: 999px; background: rgba(255,255,255,.1); border: 2px solid #888; color: #fff; white-space: nowrap; }
.tf-shop .sh-brandform { display: grid; gap: 10px; padding: 8px 10px; border-radius: 10px; background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.18); grid-column: 1 / -1; }
.tf-shop .sh-brandform input { min-height: 44px; border-radius: 10px; border: 1px solid rgba(255,255,255,.3); background: rgba(0,0,0,.3); color: #fff; font: 600 16px Outfit, system-ui, sans-serif; padding: 0 10px; }
.tf-shop .sh-colors { display: flex; flex-wrap: wrap; gap: 8px; }
.tf-shop .sh-colors button { width: 44px; height: 44px; border-radius: 50%; border: 3px solid transparent; }
.tf-shop .sh-colors button.on { border-color: #fff; box-shadow: 0 0 0 2px rgba(0,0,0,.5); }
`;
const TIER_ICON = ['🏪', '🏬', '🏛️'] as const;
const tierName = (k: string): string => (k === 'emporium' ? L('Торговый дом', 'Emporium') : k === 'shop' ? L('Магазин', 'Shop') : L('Лавка', 'Stall'));

export function mountShopUi(root: HTMLElement, getGame: () => Game): ShopUi {
  ensureItemsCss('lead-shop-css', CSS);
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-stall-chip';
  chip.className = 'w1-crate-chip';
  chip.hidden = true;
  const sheet = document.createElement('div');
  sheet.id = 'tf-shop';
  sheet.className = 'w1-crate tf-shop';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  root.append(chip, sheet);

  let openUid: string | null = null;
  let qty: 1 | 10 = 1;
  let view: 'shelf' | 'up' | 'book' | 'brand' = 'shelf';
  let pend: { name: string; color: number } | null = null; // G-9b: the brand form while it is being edited
  let sig = '';

  const find = (g: Game, uid: string | null): PlacedBuild | undefined => (uid ? g.state.builds.find((b) => b.uid === uid && isContainer(b) && shopOf(b)) : undefined);
  const dist = (g: Game, b: PlacedBuild) => Math.hypot(b.x - g.state.player.position.x, b.z - g.state.player.position.z);
  /** The nearest open stall within reach. */
  function nearestShop(g: Game): PlacedBuild | undefined {
    let best: PlacedBuild | undefined;
    let bd = CONTAINER_REACH;
    for (const b of g.state.builds) {
      if (!isContainer(b) || !shopOf(b)) continue;
      const d = dist(g, b);
      if (d <= bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  function render(g: Game, b: PlacedBuild): void {
    const v = shopView(g.state, g.state.activeId, b.uid);
    if (!v) return;
    const next = JSON.stringify([v, qty, g.state.coins, view, view === 'book' ? [shopLedger(g.state, g.state.activeId), familyLedger(g.state)] : view === 'brand' ? [brandOf(g.state), pend] : brandOf(g.state)]);
    if (next === sig) return;
    sig = next;
    const keep = sheet.querySelector('.sh-list')?.scrollTop ?? 0;
    const rows = v.rows
      .map((r) => {
        const uniq = r.u !== undefined;
        const per = uniq ? 1 : qty;
        const n = Math.min(per, r.qty);
        const hint = v.mine && r.npc ? `${L('Жители платят до', 'Villagers pay up to')} ${r.npc} 🪙` : r.custom ? `${L('обычная цена', 'usual price')} ${r.fair} 🪙` : '';
        const keyAttrs = `data-sh-k="${esc(r.k)}"`;
        const act = v.mine
          ? `<span class="sh-act"><button type="button" class="sh-b" data-sh-dn="${esc(r.k)}" ${r.price <= r.lo ? 'disabled' : ''} aria-label="${L('Дешевле', 'Cheaper')}">−</button><span class="sh-price">${r.price} 🪙</span><button type="button" class="sh-b" data-sh-up="${esc(r.k)}" ${r.price >= r.hi ? 'disabled' : ''} aria-label="${L('Дороже', 'Dearer')}">+</button></span>`
          : `<span class="sh-act"><button type="button" class="sh-b main" data-sh-buy="${esc(r.k)}" data-sh-price="${r.price}" ${g.state.coins < r.price * n ? 'disabled' : ''}>${L('Купить', 'Buy')} ${n > 1 ? '×' + n : ''} · ${r.price * n} 🪙</button></span>`;
        const chip = r.g !== undefined || uniq ? gradeChip(r.row) : '';
        const head = uniq ? `${esc(nameOf(r.item))}` : `${esc(nameOf(r.item))} ×${r.qty}`;
        return `<div class="sh-row${uniq ? ' uniq' : ''}" data-sh-row="${esc(r.item)}" ${keyAttrs}>${gi(r.item)}<b>${head} ${chip}</b><small>${v.mine ? `${r.price} 🪙 · ${esc(hint)}` : `${r.price} 🪙 ${uniq ? '' : L('за штуку', 'each')}`}</small>${act}</div>`;
      })
      .join('');
    const empty = v.mine ? L('Полка пуста. Нажмите «Выложить товар».', 'The shelf is empty. Tap "Restock".') : L('Здесь пока нечего покупать', 'Nothing to buy here yet');
    const foot = v.mine
      ? `<span>${L('Касса', 'Till')}: <b data-sh-till>${v.till} 🪙</b> · ${L('продано', 'sold')} ${v.sold}</span>
         <button type="button" class="sh-b main" data-sh-take ${v.till > 0 ? '' : 'disabled'}>${L('Забрать монеты', 'Take coins')}</button>
         <button type="button" class="sh-b" data-sh-stock>${L('Выложить товар', 'Restock')}</button>
         ${standBtn(g, v)}
         <button type="button" class="sh-b" data-sh-book>📒 ${L('Книга', 'Ledger')}</button>
         <button type="button" class="sh-b" data-sh-upview>⚙ ${L('Управление', 'Manage')}${v.upgrade?.ok ? ' ⬆' : ''}</button>`
      : `<span>${L('У вас', 'You have')} <b>${g.state.coins} 🪙</b></span>
         <span>${L('За раз', 'Per tap')}:</span>${([1, 10] as const).map((m) => `<button type="button" class="w1-q${qty === m ? ' on' : ''}" data-sh-qty="${m}">${m}</button>`).join('')}
         ${standBtn(g, v)}`;
    const tierChip = `<span class="sh-tier" data-sh-tier="${v.tierKey}">${TIER_ICON[v.tier] ?? '🏪'} ${esc(tierName(v.tierKey))}</span>`;
    if (v.mine && view === 'up') return renderUp(v, tierChip);
    if (v.mine && view === 'book') return renderBook(g, tierChip);
    if (v.mine && view === 'brand') return renderBrand(g, tierChip);
    sheet.innerHTML = `
      <div class="w1-head">
        <h3>${TIER_ICON[v.tier] ?? '🏪'} ${esc(v.name || tierName(v.tierKey))}</h3>${v.name ? tierChip : `<span hidden data-sh-tier="${v.tierKey}"></span>`}${brandChip(g)}${v.stand ? `<span class="sh-brand" data-sh-stander style="border-color:#8fe08a">🧑‍🍳 ${esc(memberName(g.state, v.stand))}</span>` : ''}${v.app ? `<span class="sh-brand" data-sh-app style="border-color:#8fe08a">🎓 ${esc(memberName(g.state, v.app))}</span>` : ''}
        <span class="w1-owner">${L('Хозяин', 'Owner')}: ${esc(memberName(g.state, v.owner))}</span>
        <button type="button" class="w1-x" data-sh-close aria-label="${L('Закрыть', 'Close')}">✕</button>
      </div>
      <div class="sh-list">${rows || `<p class="sh-empty">${empty}</p>`}</div>
      <div class="w1-foot">${foot}</div>`;
    const l = sheet.querySelector('.sh-list');
    if (l) l.scrollTop = keep;
  }

  type View = NonNullable<ReturnType<typeof shopView>>;
  /**
   * G-5 / G-5b: the owner's "⚙ Manage" card — the next tier (what it gives, what it needs ✓ / ✗, one Build button), the
   * shopkeeper (hire / let go) and Close stall. One place for everything that is not selling, so the shelf view stays simple.
   */
  function renderUp(v: View, tierChip: string): void {
    const u = v.upgrade;
    const cur = SHOP_TIERS[v.tier]!;
    let up: string;
    if (u) {
      const nx = SHOP_TIERS[u.tier]!;
      const gains = [
        `<li class="gain" data-sh-gain="slots">${L('Полок', 'Shelves')}: ${cur.slots} → <b>${nx.slots}</b></li>`,
        `<li class="gain" data-sh-gain="foot">${L('Покупателей', 'Customers')}: ×${cur.foot} → <b>×${nx.foot}</b></li>`,
        `<li class="gain" data-sh-gain="range">${L('Жители приходят издалека', 'Villagers come from afar')}: ${cur.range} → <b>${nx.range} ${L('м', 'm')}</b></li>`,
      ].join('');
      const need = [
        `<li class="${u.haveRank >= u.rank ? 'ok' : 'no'}" data-sh-need="rank">${L('Ремесло', 'Craft rank')}: ${esc(t('prof.title.' + rankTitle(u.rank)))}<small>${L('у вас', 'you')}: ${esc(t('prof.title.' + rankTitle(u.haveRank)))}</small></li>`,
        ...u.items.map((x) => `<li class="${x.have >= x.need ? 'ok' : 'no'}" data-sh-need="${esc(x.item)}">${gi(x.item)} ${esc(nameOf(x.item))} ×${x.need}<small>${L('есть', 'have')} ${x.have}</small></li>`),
        `<li class="${u.haveCoins >= u.coins ? 'ok' : 'no'}" data-sh-need="coins">🪙 ${u.coins}<small>${L('есть', 'have')} ${u.haveCoins}</small></li>`,
        u.village ? '' : `<li class="no" data-sh-need="village">${L('Рядом нужна деревня', 'A village must be near')}</li>`,
      ].join('');
      up = `<section><h4>⬆ ${TIER_ICON[u.tier] ?? '🏬'} ${esc(tierName(u.key))}: ${L('что даст', 'you get')}</h4><ul>${gains}</ul></section>
        <section class="need"><h4>${L('Что нужно', 'It needs')}</h4><ul>${need}</ul></section>`;
    } else {
      up = `<section class="wide" data-sh-top><h4>${TIER_ICON[v.tier] ?? '🏛️'} ${L('Самый большой торговый дом', 'The biggest store there is')}</h4><ul><li class="gain">${L('Полок', 'Shelves')}: <b>${cur.slots}</b> · ${L('покупателей', 'customers')} <b>×${cur.foot}</b></li></ul></section>`;
    }
    const k = v.keeper;
    const keeperRow = v.tier < 1
      ? `<li data-sh-keeper="locked">${L('Продавца можно нанять, когда лавка станет Магазином', 'You can hire a shopkeeper once the stall is a Shop')}</li>`
      : k
        ? `<li class="ok" data-sh-keeper="on">🧑‍💼 ${L('За прилавком', 'At the counter')}: ${esc(t('vprof.' + k.profession) || k.profession)} · ${L('покупателей', 'customers')} ×${v.foot}<small>${L('его доля 10% с продаж жителям', 'his share: 10% of villager sales')}</small></li>`
        : `<li data-sh-keeper="off">🧑‍💼 ${L('Житель встанет у прилавка: покупателей ×1.5, ему 10% с продаж жителям', 'A villager stands at the counter: ×1.5 customers, 10% of villager sales for him')}${v.canHire ? '' : `<small>${L('сейчас все заняты', 'everyone is busy now')}</small>`}</li>`;
    const keeperBtn = v.tier < 1 ? '' : k
      ? `<button type="button" class="sh-b" data-sh-fire>${L('Отпустить продавца', 'Let him go')}</button>`
      : `<button type="button" class="sh-b" data-sh-hire ${v.canHire ? '' : 'disabled'}>🧑‍💼 ${L('Нанять продавца', 'Hire a shopkeeper')}</button>`;
    sheet.innerHTML = `
      <div class="w1-head">
        <h3>⚙ ${esc(v.name || tierName(v.tierKey))}</h3>${tierChip}
        <button type="button" class="w1-x" data-sh-close aria-label="${L('Закрыть', 'Close')}">✕</button>
      </div>
      <div class="sh-up">
        ${up}
        <section class="${u ? 'keep' : 'wide'}" data-sh-keepbox><h4>${L('Продавец', 'Shopkeeper')}</h4><ul>${keeperRow}</ul></section>
      </div>
      <div class="w1-foot">
        <button type="button" class="sh-b" data-sh-back>← ${L('К полкам', 'Back to shelves')}</button>
        ${u ? `<button type="button" class="sh-b main" data-sh-build ${u.ok ? '' : 'disabled'}>🔨 ${L('Построить', 'Build')}</button>` : ''}
        ${keeperBtn}
        <button type="button" class="sh-b" data-sh-closeshop>${L('Закрыть лавку', 'Close stall')}</button>
      </div>`;
  }

  /** G-5c: stand at the counter (learn the trade of what sells, call villagers in) / leave it. */
  function standBtn(g: Game, v: View): string {
    const pl = g.state.players?.[g.state.activeId];
    const me = v.stand === g.state.activeId || v.app === g.state.activeId;
    const other = !!v.stand && !me;
    // G-7: a child may stand beside an adult as the apprentice (learns twice as fast while the adult knows the trade better)
    const asApp = other && pl?.profile === 'child' && g.state.players?.[v.stand!]?.profile !== 'child' && !v.app;
    const label = me ? L('Уйти с прилавка', 'Leave the counter') : asApp ? L('Встать рядом — учиться', 'Stand beside — learn') : L('Встать за прилавок', 'Stand at the counter');
    return `<button type="button" class="sh-b${me ? '' : ' main'}" data-sh-stand ${other && !asApp ? 'disabled' : ''}>🧑‍🍳 ${label}</button>`;
  }
  /** G-9b: the family's trade name and colour next to the shop's own name. */
  function brandChip(g: Game): string {
    const br = brandOf(g.state);
    return br ? `<span class="sh-brand" data-sh-brandtag style="border-color:${BRAND_COLORS[br.color]}">${BRAND_ICONS[br.color]} ${esc(br.name)}</span>` : '';
  }
  /** G-9b: one name and one colour for every shop of the family. */
  function renderBrand(g: Game, tierChip: string): void {
    const cur = brandOf(g.state);
    const st = (pend ??= { name: cur?.name ?? '', color: cur?.color ?? 1 });
    const dots = BRAND_COLORS.map((c, i) => `<button type="button" data-sh-color="${i}" class="${st.color === i ? 'on' : ''}" style="background:${c}" aria-label="${L('Цвет', 'Colour')} ${i + 1}"></button>`).join('');
    sheet.innerHTML = `
      <div class="w1-head">
        <h3>🏷 ${L('Бренд семьи', 'Family brand')}</h3>${tierChip}
        <button type="button" class="w1-x" data-sh-close aria-label="${L('Закрыть', 'Close')}">✕</button>
      </div>
      <div class="sh-up">
        <div class="sh-brandform">
          <small>${L('Название и цвет видят на всех лавках семьи. На цены не влияет.', 'The name and colour show on every family shop. It does not change prices.')}</small>
          <input type="text" data-sh-brandname maxlength="${BRAND_NAME_MAX}" value="${esc(st.name)}" placeholder="${L('Например: Дом Бедоевых', 'For example: Smith Family Goods')}" />
          <div class="sh-colors">${dots}</div>
        </div>
      </div>
      <div class="w1-foot">
        <button type="button" class="sh-b main" data-sh-brandsave>${L('Сохранить', 'Save')}</button>
        ${cur ? `<button type="button" class="sh-b" data-sh-brandclear>${L('Убрать бренд', 'Remove brand')}</button>` : ''}
        <button type="button" class="sh-b" data-sh-book>← ${L('К книге', 'Back to ledger')}</button>
      </div>`;
  }
  /** G-9: the Ledger — every shop of the owner in plain words: what came in, what went out, what sells best, what waits in the tills. */
  function renderBook(g: Game, tierChip: string): void {
    const d = shopLedger(g.state, g.state.activeId);
    const li = (k: string, text: string, val: string) => `<li data-sh-bk="${k}">${text}<small><b>${val}</b></small></li>`;
    const mats = Object.entries(d.upMat).map(([k, n]) => `${esc(nameOf(k))} ×${n}`).join(', ');
    const money = [
      li('npc', L('Жители купили', 'Villagers bought'), `${d.npcN} ${L('шт.', 'pcs')} · ${d.npc} 🪙`),
      li('fam', L('Семья купила', 'Family bought'), `${d.famN} ${L('шт.', 'pcs')} · ${d.fam} 🪙`),
      d.earlier ? li('earlier', L('Продано раньше (до книги)', 'Sold before the ledger'), `${d.earlier}`) : '',
      li('income', `<b>${L('Всего заработано', 'Earned in total')}</b>`, `${d.income} 🪙`),
      d.cut ? li('cut', L('Доля продавца (осталась его деревне)', "Shopkeeper's share (stayed with his village)"), `${d.cut} 🪙`) : '',
      li('up', L('Потрачено на улучшения', 'Spent on upgrades'), `${d.up} 🪙${mats ? ` + ${mats}` : ''}`),
      li('net', `<b>${L('Чистыми', 'Net')}</b>`, `${d.net} 🪙`),
      li('till', L('Ждёт в кассах — заберите у прилавка', 'Waiting in the tills — take it at the counter'), `${d.till} 🪙`),
    ].join('');
    const top = d.top.length ? d.top.map((x) => `<li data-sh-top="${esc(x.item)}">${gi(x.item)} ${esc(nameOf(x.item))}<small><b>×${x.n}</b></small></li>`).join('') : `<li>${L('Пока ничего не продано', 'Nothing sold yet')}</li>`;
    const shops = d.shops.length > 1 ? `<section class="wide"><h4>${L('Мои лавки', 'My shops')}</h4><ul>${d.shops.map((x) => `<li data-sh-bks="${esc(x.uid)}">${TIER_ICON[x.tier] ?? '🏪'} ${esc(x.name || tierName(SHOP_TIERS[x.tier]!.key))}${x.keeper ? ' 🧑‍💼' : ''}<small>${L('заработано', 'earned')} <b>${x.income} 🪙</b> · ${L('в кассе', 'till')} ${x.till} 🪙</small></li>`).join('')}</ul></section>` : '';
    const fam = familyLedger(g.state);
    const famSec = fam.members.length > 1 || fam.brand || fam.grads.length
      ? `<section class="wide" data-sh-fam><h4>${fam.brand ? `${BRAND_ICONS[fam.brand.color]} ${esc(fam.brand.name)}` : L('Вся семья', 'Whole family')}</h4><ul>${fam.members.map((m) => `<li data-sh-fm="${esc(m.pid)}">${esc(memberName(g.state, m.pid))}<small>${L('заработано', 'earned')} <b>${m.income} 🪙</b> · ${L('в кассе', 'till')} ${m.till} 🪙</small></li>`).join('')}${fam.grads.map((gr) => `<li data-sh-grad="${esc(gr.kid)}">🎓 ${esc(memberName(g.state, gr.kid))}<small>${L('выпускник', 'graduate')}: ${tradeName(gr.prof)} · ${L('наставник', 'mentor')} ${esc(memberName(g.state, gr.by))}</small></li>`).join('')}<li data-sh-ftotal><b>${L('Семья вместе: чистыми', 'Family together: net')}</b><small><b>${fam.net} 🪙</b></small></li></ul></section>`
      : '';
    sheet.innerHTML = `
      <div class="w1-head">
        <h3>📒 ${L('Книга лавки', 'Shop ledger')}</h3>${tierChip}${brandChip(g)}
        <button type="button" class="w1-x" data-sh-close aria-label="${L('Закрыть', 'Close')}">✕</button>
      </div>
      <div class="sh-up">
        <section class="need"><h4>${L('Деньги', 'Money')}</h4><ul>${money}</ul></section>
        <section class="keep"><h4>${L('Лучше всего продаётся', 'Sells best')}</h4><ul>${top}</ul></section>
        ${shops}${famSec}
      </div>
      <div class="w1-foot">
        <button type="button" class="sh-b" data-sh-brandview>🏷 ${L('Бренд семьи', 'Family brand')}</button>
        <button type="button" class="sh-b" data-sh-back>← ${L('К полкам', 'Back to shelves')}</button>
      </div>`;
  }

  function close(): void {
    view = 'shelf';
    pend = null;
    openUid = null;
    sig = '';
    sheet.hidden = true;
  }

  sheet.addEventListener('click', (e) => {
    const g = getGame();
    const el = e.target as HTMLElement;
    if (el.closest('[data-sh-close]')) return close();
    const q = el.closest('[data-sh-qty]') as HTMLElement | null;
    if (q) {
      qty = q.dataset.shQty === '10' ? 10 : 1;
      sig = '';
      return;
    }
    const b = find(g, openUid);
    const shop = shopOf(b);
    if (!b || !shop) return close();
    if (el.closest('[data-sh-upview]') || el.closest('[data-sh-back]') || el.closest('[data-sh-book]')) {
      view = el.closest('[data-sh-upview]') ? 'up' : el.closest('[data-sh-book]') ? 'book' : 'shelf';
      sig = '';
      return;
    }
    if (el.closest('[data-sh-brandview]')) {
      view = 'brand';
      pend = null;
      sig = '';
      return;
    }
    const col = el.closest('[data-sh-color]') as HTMLElement | null;
    if (col && pend) {
      pend.name = (sheet.querySelector('[data-sh-brandname]') as HTMLInputElement | null)?.value ?? pend.name;
      pend.color = Number(col.dataset.shColor);
      sig = '';
      return;
    }
    if (el.closest('[data-sh-brandsave]') || el.closest('[data-sh-brandclear]')) {
      const clear = !!el.closest('[data-sh-brandclear]');
      const name = clear ? '' : (sheet.querySelector('[data-sh-brandname]') as HTMLInputElement | null)?.value ?? '';
      g.command({ type: 'shopBrand', name, color: pend?.color ?? 1 } as never);
      view = 'book';
      pend = null;
      sig = '';
      return;
    }
    if (el.closest('[data-sh-stand]')) {
      const sv = shopView(g.state, g.state.activeId, b.uid);
      g.command({ type: 'shopStand', uid: b.uid, on: sv?.stand !== g.state.activeId && sv?.app !== g.state.activeId } as never);
      sig = '';
      return;
    }
    if (el.closest('[data-sh-hire]') || el.closest('[data-sh-fire]')) {
      g.command({ type: el.closest('[data-sh-hire]') ? 'shopHire' : 'shopFire', uid: b.uid, txId: txId(g.state.activeId) } as never);
      sig = '';
      return;
    }
    if (el.closest('[data-sh-build]')) {
      g.command({ type: 'shopUpgrade', uid: b.uid, txId: txId(g.state.activeId) } as never);
      view = 'shelf'; // back to the (bigger) shelf; the toast tells what changed
      sig = '';
      return;
    }
    const buy = el.closest('[data-sh-buy]') as HTMLElement | null;
    if (buy) {
      const r = shopView(g.state, g.state.activeId, b.uid)?.rows.find((x) => x.k === buy.dataset.shBuy);
      if (!r) return;
      g.command({ type: 'shopBuy', uid: b.uid, item: r.item, ...(r.g !== undefined ? { g: r.g } : {}), ...(r.u !== undefined ? { itemUid: r.u } : {}), qty: r.u !== undefined ? 1 : Math.max(1, Math.min(qty, r.qty)), price: Number(buy.dataset.shPrice), txId: txId(g.state.activeId) } as never);
      sig = '';
      return;
    }
    const step = (k: string, dir: 1 | -1) => {
      const v = shopView(g.state, g.state.activeId, b.uid)?.rows.find((r) => r.k === k);
      if (v) g.command({ type: 'shopPrice', uid: b.uid, item: v.item, ...(v.g !== undefined ? { g: v.g } : {}), ...(v.u !== undefined ? { itemUid: v.u } : {}), price: Math.max(v.lo, Math.min(v.hi, v.price + dir)) } as never);
      sig = '';
    };
    const dn = el.closest('[data-sh-dn]') as HTMLElement | null;
    if (dn) return step(dn.dataset.shDn!, -1);
    const up = el.closest('[data-sh-up]') as HTMLElement | null;
    if (up) return step(up.dataset.shUp!, 1);
    if (el.closest('[data-sh-take]')) {
      g.command({ type: 'shopTill', uid: b.uid, txId: txId(g.state.activeId) } as never);
      sig = '';
      return;
    }
    if (el.closest('[data-sh-stock]')) {
      const uid = b.uid;
      close();
      window.dispatchEvent(new CustomEvent('tf:crate', { detail: uid }));
      return;
    }
    if (el.closest('[data-sh-closeshop]')) {
      g.command({ type: 'shopClose', uid: b.uid, txId: txId(g.state.activeId) } as never);
      close();
    }
  });
  chip.addEventListener('click', () => {
    const b = nearestShop(getGame());
    if (b) api.open(b.uid);
  });
  window.addEventListener('tf:shop', (e) => api.open((e as CustomEvent<string>).detail));

  const api: ShopUi = {
    open(uid) {
      const g = getGame();
      const b = find(g, uid);
      if (!b) return;
      if (dist(g, b) > CONTAINER_REACH) return;
      openUid = uid;
      view = 'shelf';
      pend = null;
      sig = '';
    },
    update(g) {
      const st = g.state;
      if (openUid) {
        const b = find(g, openUid);
        if (!b || dist(g, b) > CONTAINER_REACH + 0.5) close();
        else if (st.panel) sheet.hidden = true;
        else {
          sheet.hidden = false;
          render(g, b);
        }
      }
      const near = nearestShop(g);
      const mine = !!near && near.owner === st.activeId;
      // the owner reaches the stall from the crate window; everybody else gets the Stall chip instead of the Crate chip
      document.body.dataset.shopNear = near && !mine ? '1' : '';
      const show = !!near && !mine && !openUid && !st.panel && !st.story?.card;
      chip.hidden = !show;
      if (show) {
        const br = brandOf(st);
        const label = `${br ? BRAND_ICONS[br.color] + ' ' : ''}${TIER_ICON[tierOf(near)] ?? '🏪'} ${shopOf(near)?.name || tierName(SHOP_TIERS[tierOf(near)]!.key)}`;
        if (chip.textContent !== label) chip.textContent = label;
      }
    },
  };
  return api;
}
