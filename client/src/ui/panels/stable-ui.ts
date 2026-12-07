/**
 * WQ3 H1c — the stable panel. At a village stable's gate a chip appears; tapping it opens a sheet with one row per
 * stall (name, breed, age, the four care bars, whose horse) and buttons to lead your horse in (fee to the village) or
 * take yours out. Commands go through `{ type: 'stable' }` (shared/world/stables.ts stableCommand), so the host decides.
 */
import type { Game, HorseState } from '@shared/types.ts';
import { ARCHETYPES, horseAgeYears, horseIdentity, horseName, horseStage, studFee, type HorseStage } from '@shared/world/horse-life.ts';
import { leadCandidate, STABLE, stableAtGate, stabledHorses, stableInBlock } from '@shared/world/stables.ts';
import { horseTrain } from '@shared/world/horse-train.ts';
import { BREED, breedBlock, pregnancyOf, type BreedBlock } from '@shared/world/horse-breed.ts';
import { gameDay } from '@shared/world/horse-life.ts';
import { L, esc, loc, memberName, txId } from './text.ts';
import { HMARKET, listingOf } from '@shared/world/horse-market.ts';
import { leadOf } from '@shared/world/horse-lead.ts';
import { HCARE, HORSESHOE, healthOf, hoofOf, shodKm } from '@shared/world/horse-care.ts';
import { plainTotal } from '@shared/inventory.ts';
import { pastureHorses } from '@shared/world/horse-retire.ts';

export interface StableUi {
  update(game: Game): void;
}

const STAGE: Record<HorseStage, [string, string]> = {
  foal: ['жеребёнок', 'foal'],
  young: ['молодая', 'young'],
  adult: ['взрослая', 'adult'],
  senior: ['старшая', 'senior'],
};

/** Care values 0..100 of a horse (food from its hunger). */
export function horseCare(game: Game, h: HorseState): { food: number; water: number; groom: number; rest: number } {
  const c = horseIdentity(game.state, h).care;
  const food = Math.max(0, Math.min(100, ((h.hunger ?? 100) / Math.max(1, h.maxHunger ?? 100)) * 100));
  return { food, water: c.water, groom: c.groom, rest: c.rest };
}

function bar(label: string, v: number): string {
  const p = Math.round(Math.max(0, Math.min(100, v)));
  const tone = p < 30 ? 'low' : p < 65 ? 'mid' : 'ok';
  return `<span class="tf-stable-bar ${tone}" title="${esc(label)} ${p}%"><i style="width:${p}%"></i><b>${esc(label)}</b></span>`;
}

function horseLine(game: Game, h: HorseState): string {
  const id = horseIdentity(game.state, h);
  const lang = loc();
  const yrs = horseAgeYears(game.state, id);
  const st = STAGE[horseStage(yrs)];
  const c = horseCare(game, h);
  const tr = horseTrain(game.state, h);
  const pc = (x: number) => `${Math.round(x * 100)}%`;
  const pg = pregnancyOf(game.state, h.id);
  const foalIn = pg ? Math.max(1, Math.ceil(pg.due - gameDay(game.state))) : 0;
  return `<b>${esc(horseName(id, lang))}</b> <small>${esc(ARCHETYPES[id.arch][lang])} · ${Math.floor(yrs)} ${L('г.', 'y')} · ${L(st[0], st[1])}</small>
    ${pg ? `<small class="tf-stable-skills" data-preg="1">🍼 ${L(`жеребёнок через ${foalIn} дн.`, `foal in ${foalIn} d`)}</small>` : ''}
    <small class="tf-stable-skills" data-skills="1">${L('скорость', 'speed')} ${pc(tr.speed)} · ${L('выносливость', 'stamina')} ${pc(tr.stamina)} · ${L('спокойствие', 'calm')} ${pc(tr.calm)}</small>
    <span class="tf-stable-bars">${bar(L('еда', 'food'), c.food)}${bar(L('вода', 'water'), c.water)}${bar(L('уход', 'groom'), c.groom)}${bar(L('отдых', 'rest'), c.rest)}</span>
    <span class="tf-stable-bars" data-health="1">${bar(L('здоровье', 'health'), healthOf(h) * 100)}${bar(L('копыта', 'hooves'), hoofOf(game.state, h.id))}</span>`;
}

export function mountStableUi(root: HTMLElement, getGame: () => Game): StableUi {
  const style = document.createElement('style');
  style.textContent = `
    #tf-stable[hidden], #tf-stable-chip[hidden] { display: none !important; } /* .tf-site sets display:flex, which beats [hidden] */
    #tf-stable-chip { bottom: calc(max(10px, env(safe-area-inset-bottom)) + 204px); background: #6b4f2e; border-color: #e0b87a; }
    .tf-stable-row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; padding: 6px 8px; border-radius: 10px; background: rgba(255,255,255,.06); margin-bottom: 4px; font-size: 14px; }
    .tf-stable-row.empty { opacity: .6; }
    .tf-stable-row small { opacity: .8; }
    .tf-stable-skills { flex: 1 1 100%; font-size: 12px; }
    .tf-stable-row em { margin-left: auto; font-style: normal; opacity: .75; }
    .tf-stable-row button:disabled { opacity: .45; }
    .tf-stable-sale { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; }
    .tf-stable-sale button { min-width: 40px; }
    .tf-stable-row button { min-height: 40px; padding: 4px 12px; border-radius: 8px; border: 1px solid #e0b87a; background: #6b4f2e; color: #fff4e2; font-weight: 700; }
    .tf-stable-bars { display: flex; gap: 4px; flex: 1 1 100%; }
    .tf-stable-bar { position: relative; flex: 1; height: 16px; border-radius: 8px; background: rgba(255,255,255,.1); overflow: hidden; font-size: 11px; }
    .tf-stable-bar i { position: absolute; left: 0; top: 0; bottom: 0; background: #7fb35a; }
    .tf-stable-bar.mid i { background: #d1b04f; }
    .tf-stable-bar.low i { background: #c86a4a; }
    .tf-stable-bar b { position: relative; padding-left: 6px; font-weight: 600; line-height: 16px; text-shadow: 0 1px 2px #000; }
    @media (max-width: 420px) { #tf-stable-chip { bottom: calc(max(10px, env(safe-area-inset-bottom)) + 216px); } }
  `;
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-stable-chip';
  chip.className = 'tf-site-chip';
  chip.hidden = true;
  const sheet = document.createElement('div');
  sheet.id = 'tf-stable';
  sheet.className = 'tf-site';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  root.append(style, chip, sheet);

  let open = false;
  let sig = '';
  /** H4a asking price being set per own horse (steppers), default 40. */
  const ask = new Map<string, number>();
  /** H4b stud fee being set per own stallion, default 30. */
  const studAsk = new Map<string, number>();
  let chipSig = '';

  const close = (): void => {
    open = false;
    sheet.hidden = true;
    sig = '';
  };

  chip.addEventListener('click', () => {
    open = true;
    sheet.hidden = false;
    sig = '';
    render(getGame());
  });

  sheet.addEventListener('click', (ev) => {
    const el = (ev.target as HTMLElement).closest('[data-st]') as HTMLElement | null;
    if (!el) return;
    const act = el.dataset.st!;
    if (act === 'x') return close();
    const g = getGame();
    // H6b retire a senior to the pasture / bring it home
    if ((act === 'retire' || act === 'home') && el.dataset.id) g.command({ type: 'horseRetire', horse: el.dataset.id, on: act === 'retire' });
    // H6a vet / farrier for your horse in this stable
    if ((act === 'vet' || act === 'farrier' || act === 'shoe') && el.dataset.id) g.command({ type: 'horseCare', horse: el.dataset.id, op: act });
    if (act === 'in' || act === 'out') g.command({ type: 'stable', op: act, horseId: el.dataset.id });
    // H5b: the whole string on your rope into free stalls, one fee each
    if (act === 'inall') for (const id of (el.dataset.ids ?? '').split(',').filter(Boolean)) g.command({ type: 'stable', op: 'in', horseId: id });
    if (act === 'breed' && el.dataset.mare && el.dataset.sire) g.command({ type: 'horseBreed', mare: el.dataset.mare, sire: el.dataset.sire });
    const hid = el.dataset.id;
    if (hid && (act === 'p-' || act === 'p+')) {
      const v = (ask.get(hid) ?? listingOf(g.state, hid)?.price ?? 40) + (act === 'p+' ? 10 : -10);
      ask.set(hid, Math.max(HMARKET.minPrice, Math.min(HMARKET.maxPrice, v)));
    }
    if (hid && act === 'list') g.command({ type: 'horseList', horse: hid, price: ask.get(hid) ?? listingOf(g.state, hid)?.price ?? 40, txId: txId(g.state.activeId) });
    if (hid && (act === 's-' || act === 's+')) {
      const v = (studAsk.get(hid) ?? studFee(g.state, hid) ?? 30) + (act === 's+' ? 10 : -10);
      studAsk.set(hid, Math.max(HMARKET.minPrice, Math.min(HMARKET.maxStud, v)));
    }
    if (hid && act === 'stud') g.command({ type: 'horseStud', horse: hid, fee: studAsk.get(hid) ?? 30, txId: txId(g.state.activeId) });
    if (hid && act === 'unstud') g.command({ type: 'horseStud', horse: hid, fee: null, txId: txId(g.state.activeId) });
    if (hid && act === 'unlist') g.command({ type: 'horseUnlist', horse: hid, txId: txId(g.state.activeId) });
    if (hid && act === 'buy') g.command({ type: 'horseBuy', horse: hid, price: Number(el.dataset.price), txId: txId(g.state.activeId) });
    sig = '';
    render(g);
  });

  function render(g: Game): void {
    if (!open) return;
    const p = g.state.player.position;
    const s = stableAtGate(g.state, p.x, p.z);
    if (!s) return close();
    const me = g.state.activeId;
    const inside = stabledHorses(g.state, s);
    const cand = leadCandidate(g.state, s);
    const block = cand ? stableInBlock(g.state, s, cand) : null;
    const next = [
      s.id,
      loc(),
      g.state.coins ?? 0,
      cand?.id ?? '',
      block ?? '',
      Math.floor(gameDay(g.state)),
      JSON.stringify(g.state.horseLife?.market ?? []),
      [...ask].join(','),
      [...studAsk].join(','),
      leadOf(g.state).join(','),
      JSON.stringify(g.state.horseLife?.retired ?? {}),
      inside.map((h) => `${Math.round(healthOf(h) * 20)}.${Math.round(hoofOf(g.state, h.id) / 5)}`).join(','),
      JSON.stringify(g.state.horseLife?.studs ?? []),
      JSON.stringify(g.state.horseLife?.preg?.map((p) => p.mare) ?? []),
      inside.map((h) => {
        const c = horseCare(g, h);
        const tr = horseTrain(g.state, h);
        return `${h.id}:${Math.round(c.food / 5)}${Math.round(c.water / 5)}${Math.round(c.groom / 5)}${Math.round(c.rest / 5)}:${Math.round(tr.speed * 100)}.${Math.round(tr.stamina * 100)}.${Math.round(tr.calm * 100)}`;
      }).join(','),
    ].join('|');
    if (next === sig) return;
    sig = next;
    const rows: string[] = [];
    for (let i = 0; i < s.cap; i++) {
      const h = inside[i];
      if (!h) {
        rows.push(`<div class="tf-stable-row empty" data-stall="${i}">${L('Стойло', 'Stall')} ${i + 1} · ${L('свободно', 'free')}</div>`);
        continue;
      }
      const owner = horseIdentity(g.state, h).owner;
      const mine = owner === me;
      const lst = listingOf(g.state, h.id);
      const hidE = esc(h.id);
      const coin = L('монет', 'coins');
      // H4a: your horse — price steppers + List / Withdraw; someone else's listed horse — Buy
      const sale = mine
        ? lst
          ? `<span class="tf-stable-sale" data-sale="listed">${L('продаётся', 'for sale')} · ${lst.price} ${coin}</span>
             <button type="button" data-st="unlist" data-id="${hidE}">${L('Снять', 'Withdraw')}</button>`
          : `<span class="tf-stable-sale"><button type="button" data-st="p-" data-id="${hidE}" aria-label="-10">−</button>
             <b data-ask="${hidE}">${ask.get(h.id) ?? 40}</b> ${coin}
             <button type="button" data-st="p+" data-id="${hidE}" aria-label="+10">+</button></span>
             <button type="button" data-st="list" data-id="${hidE}">${L('Продать', 'Sell')}</button>`
        : lst
          ? `<span class="tf-stable-sale" data-sale="offer">${L('продаётся', 'for sale')} · ${lst.price} ${coin}</span>
             <button type="button" data-st="buy" data-id="${hidE}" data-price="${lst.price}" ${(g.state.coins ?? 0) < lst.price ? 'disabled' : ''}>${L('Купить', 'Buy')}</button>`
          : '';
      // H4b: your adult stallion — fee steppers + Offer at stud / Stop
      const hId = horseIdentity(g.state, h);
      const fee = studFee(g.state, h.id);
      const stud =
        mine && hId.sex === 'stallion' && horseStage(horseAgeYears(g.state, hId)) === 'adult'
          ? fee !== null
            ? `<span class="tf-stable-sale" data-stud="on">${L('для случки', 'at stud')} · ${fee} ${coin}</span>
               <button type="button" data-st="unstud" data-id="${hidE}">${L('Убрать', 'Stop')}</button>`
            : `<span class="tf-stable-sale"><button type="button" data-st="s-" data-id="${hidE}" aria-label="-10">−</button>
               <b data-studask="${hidE}">${studAsk.get(h.id) ?? 30}</b> ${coin}
               <button type="button" data-st="s+" data-id="${hidE}" aria-label="+10">+</button></span>
               <button type="button" data-st="stud" data-id="${hidE}">${L('Для случки', 'Offer at stud')}</button>`
          : !mine && fee !== null
            ? `<span class="tf-stable-sale" data-stud="offer">${L('для случки', 'at stud')} · ${fee} ${coin}</span>`
            : '';
      rows.push(`<div class="tf-stable-row" data-stall="${i}" data-horse="${hidE}">${horseLine(g, h)}
        <em>${esc(owner ? memberName(g.state, owner) : '—')}</em>
        ${mine ? `<button type="button" data-st="out" data-id="${hidE}">${L('Вывести', 'Take out')}</button>` : ''}
        ${mine && horseStage(horseAgeYears(g.state, hId)) === 'senior' ? `<button type="button" data-st="retire" data-id="${hidE}">🌾 ${L('На пенсию', 'Retire')}</button>` : ''}
        ${mine && healthOf(h) < HCARE.vetBelow && (h.hp ?? 1) > 0 ? `<button type="button" data-st="vet" data-id="${hidE}">🩺 ${L('Ветеринар', 'Vet')} · ${HCARE.vetFee}</button>` : ''}
        ${mine && hoofOf(g.state, h.id) < HCARE.farrierBelow ? `<button type="button" data-st="farrier" data-id="${hidE}">🔨 ${L('Кузнец', 'Farrier')} · ${HCARE.farrierFee}</button>` : ''}
        ${mine && plainTotal(g.state.inventory, HORSESHOE) >= HCARE.shoes ? `<button type="button" data-st="shoe" data-id="${hidE}">🧲 ${L('Подковать', 'Shoe')} · ${HCARE.shoes} ${L('подковы', 'shoes')}</button>` : ''}
        ${mine && shodKm(g.state, h.id) > 0 ? `<span class="tf-stable-sale" data-shod="${hidE}">${L('подкована', 'shod')} · ${Math.ceil(shodKm(g.state, h.id))} ${L('км', 'km')}</span>` : ''}
        ${sale}${stud}</div>`);
    }
    const why =
      block === 'dismount'
        ? L('сначала спешься', 'get down first')
        : block === 'full'
          ? L('мест нет', 'no free stall')
          : block === 'fee'
            ? L(`нужно ${STABLE.fee} монет`, `need ${STABLE.fee} coins`)
            : '';
    // breeding: the first own mare × stallion pair here that can breed, else the first pair with its reason
    const ownHere = inside.filter((h) => horseIdentity(g.state, h).owner === me);
    const mares = ownHere.filter((h) => horseIdentity(g.state, h).sex === 'mare');
    // H4b: your stallions, and other members' stallions offered at stud here
    const sires = inside.filter((h) => horseIdentity(g.state, h).sex === 'stallion' && (horseIdentity(g.state, h).owner === me || studFee(g.state, h.id) !== null));
    let pair: { m: HorseState; s: HorseState; block: BreedBlock | null } | null = null;
    for (const m of mares) for (const s2 of sires) {
      const b = breedBlock(g.state, m, s2);
      if (!pair || (pair.block && !b)) pair = { m, s: s2, block: b };
    }
    const BLOCK: Record<BreedBlock, [string, string]> = {
      sex: ['нужны кобыла и жеребец', 'needs a mare and a stallion'],
      owner: ['кобыла твоя, жеребец твой или для случки', 'the mare must be yours, the stallion yours or at stud'],
      age: ['обе должны быть взрослыми (не старше 15)', 'both must be adults (not seniors)'],
      related: ['они родственники', 'they are related'],
      rest: ['кобыла отдыхает после жеребёнка', 'the mare is resting after a foal'],
      pregnant: ['кобыла уже ждёт жеребёнка', 'the mare is already expecting'],
      care: ['сначала накорми, напои и почисти обеих', 'feed, water and groom both first'],
      stable: ['обе должны стоять в этой конюшне', 'both must stand in this stable'],
      mounted: ['сначала спешься', 'get down first'],
      coins: ['не хватает монет на случку', 'not enough coins for the stud fee'],
    };
    const pairFee = pair && horseIdentity(g.state, pair.s).owner !== me ? studFee(g.state, pair.s.id) ?? 0 : 0;
    const nm = (h: HorseState) => esc(horseName(horseIdentity(g.state, h), loc()));
    const breedHtml = pair
      ? `<h4>${L('Жеребёнок', 'Foal')}</h4><div class="tf-stable-row" data-breed="1">${nm(pair.m)} × ${nm(pair.s)}
          <small>${pair.block ? esc(L(...BLOCK[pair.block])) : L(`жеребёнок родится через ${BREED.gestationDays} дн.`, `the foal is born in ${BREED.gestationDays} days`)}</small>
          <button type="button" data-st="breed" data-mare="${esc(pair.m.id)}" data-sire="${esc(pair.s.id)}" ${pair.block ? 'disabled' : ''}>${L('Свести', 'Breed')}${pairFee ? ` · ${pairFee} ${L('монет', 'coins')}` : ''}</button></div>`
      : '';
    // H5b: your roped horses that can go in here now (as many as there are free stalls)
    const roped = leadOf(g.state)
      .map((id) => leadCandidate(g.state, s, id))
      .filter((h): h is HorseState => !!h)
      .slice(0, Math.max(0, s.cap - inside.length));
    const allBlock = g.state.player.mounted ? L('сначала спешься', 'get down first') : (g.state.coins ?? 0) < STABLE.fee * roped.length ? L(`нужно ${STABLE.fee * roped.length} монет`, `need ${STABLE.fee * roped.length} coins`) : '';
    const allBtn =
      roped.length > 1
        ? `<button type="button" class="tf-site-go" data-st="inall" data-ids="${esc(roped.map((h) => h.id).join(','))}" ${allBlock ? 'disabled' : ''}>${L('Завести всех', 'Lead all in')} (${roped.length}) · ${STABLE.fee * roped.length} ${L('монет', 'coins')}${allBlock ? ` (${allBlock})` : ''}</button>`
        : '';
    // H6b the pasture beside this stable: retired horses (anyone's), Bring home for yours
    const pasture = pastureHorses(g.state, s);
    const pastureHtml = pasture.length
      ? `<h4>🌾 ${L('Пастбище (на пенсии)', 'Pasture (retired)')}</h4>` +
        pasture
          .map((h) => {
            const o = horseIdentity(g.state, h).owner;
            return `<div class="tf-stable-row" data-pasture="${esc(h.id)}">${horseLine(g, h)}<em>${esc(o ? memberName(g.state, o) : '—')}</em>${
              o === me ? `<button type="button" data-st="home" data-id="${esc(h.id)}">${L('Забрать домой', 'Bring home')}</button>` : ''
            }</div>`;
          })
          .join('')
      : '';
    const candLine = cand
      ? `<div class="tf-stable-row" data-cand="${esc(cand.id)}">${horseLine(g, cand)}</div>`
      : `<p class="tf-site-muted">${L('Приведи свою лошадь к воротам (до 14 м).', 'Bring your horse to the gate (within 14 m).')}</p>`;
    sheet.innerHTML = `
      <div class="tf-site-head">
        <h3>🐴 ${L('Конюшня', 'Stable')}</h3>
        <span>${inside.length}/${s.cap}</span>
        <button type="button" class="tf-site-x" data-st="x" aria-label="close">✕</button>
      </div>
      <div class="tf-site-scroll">
        <p class="tf-site-muted">${L('В стойле лошадь поят, кормят сеном и чистят. Плата деревне', 'In a stall the horse gets water, hay and a brush. Fee to the village')}: ${STABLE.fee} ${L('монет', 'coins')}.</p>
        <h4>${L('Стойла', 'Stalls')}</h4>
        ${rows.join('')}
        ${breedHtml}
        ${pastureHtml}
        <h4>${L('Твоя лошадь рядом', 'Your horse nearby')}</h4>
        ${candLine}
      </div>
      <div class="tf-site-foot">
        <button type="button" class="tf-site-go" data-st="in" ${cand && !block ? `data-id="${esc(cand.id)}"` : 'disabled'} title="${esc(why)}">${L('Завести', 'Lead in')} · ${STABLE.fee} ${L('монет', 'coins')}${why ? ` (${why})` : ''}</button>
        ${allBtn}
      </div>`;
  }

  return {
    update(g) {
      const p = g.state.player.position;
      const s = g.state.horseLife?.stables?.length ? stableAtGate(g.state, p.x, p.z) : null;
      const show = !!s && !g.state.dialog;
      const label = show ? `🐴 ${L('Конюшня', 'Stable')} ${stabledHorses(g.state, s!).length}/${s!.cap}` : '';
      const cs = `${show}|${label}`;
      if (cs !== chipSig) {
        chipSig = cs;
        chip.hidden = !show;
        chip.textContent = label;
      }
      // sit in the near-action column (Post / Board / Sawmill / Workshops, G149) when it exists: a fixed spot was covered by it
      const dock = document.getElementById('tf-near-dock');
      if (dock && chip.parentElement !== dock) {
        dock.appendChild(chip);
        chip.classList.add('tf-near-dock-chip');
      }
      if (open) render(g);
    },
  };
}
