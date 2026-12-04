/**
 * G05 storage and cargo component. Pure DOM over a `StorageSource` (dto.ts): bag on the left, one chosen place on the right.
 * Mass (kg, soft, bag only) and rows (hard) are drawn as two separate meters. The capacity preview is a hint from the data
 * the source returned; only the source's answer to `transfer` is shown as "moved", and what did not fit stays in the source.
 */
import './storage.css';
import type { Lang, StLeft, StMove, StPlace, StReason, StResult, StRow, StorageSource } from './dto.ts';
import { CATEGORIES, categoryOf, fmtKg, fmtN, itemIcon, itemName, massOf, planTransfer, rowKey, rowKg, rowMove, visibleRows, type Category, type Filter, type SortKey } from './derive.ts';

export interface StorageOptions {
  lang: Lang;
  badge?: string;
  pollMs?: number;
}
export interface StorageHandle {
  refresh(): Promise<void>;
  setLang(l: Lang): void;
  destroy(): void;
  state(): { destId: string; selected: { side: 'L' | 'R'; key: string } | null; qty: number; busy: boolean; filter: Filter };
}

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
let seq = 0;
const newId = (): string => `t${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function mountStorage(root: HTMLElement, source: StorageSource, opts: StorageOptions): StorageHandle {
  let lang = opts.lang;
  const T = (ru: string, en: string): string => (lang === 'ru' ? ru : en);
  let places: StPlace[] = [];
  let destId = '';
  const filter: Filter = { q: '', cat: 'all', sort: 'name' };
  let sel: { side: 'L' | 'R'; key: string } | null = null;
  let qty = 1;
  let busy = false;
  let loadError = false;
  let note: { kind: 'ok' | 'warn' | 'err'; text: string; left?: StLeft[] } | null = null;
  let pending: { id: string; sig: string } | null = null;
  let timer = 0;
  let destroyed = false;

  const el = document.createElement('div');
  el.className = 'st';
  el.setAttribute('role', 'dialog');
  el.innerHTML = `<header class="st-head"></header><div class="st-tools"></div><div class="st-panes"><section class="st-pane" id="stL"></section><section class="st-pane" id="stR"></section></div><footer class="st-foot" id="stFoot"></footer>`;
  root.append(el);
  const $ = <E extends HTMLElement>(sel2: string): E => el.querySelector(sel2) as E;
  const head = $('.st-head');
  const tools = $('.st-tools');
  const paneL = $('#stL');
  const paneR = $('#stR');
  const foot = $('#stFoot');

  const bag = (): StPlace | undefined => places.find((p) => p.kind === 'bag');
  const dest = (): StPlace | undefined => places.find((p) => p.id === destId) ?? places.find((p) => p.kind !== 'bag');
  const nm = (n: { ru: string; en: string }): string => n[lang];
  const reasonText = (r: StReason): string =>
    ({
      full_rows: T('нет свободных ячеек', 'no free rows'),
      stack_max: T('предел стопки', 'stack limit'),
      denied_put: T('класть сюда нельзя', 'putting here is not allowed'),
      denied_take: T('брать отсюда нельзя', 'taking from here is not allowed'),
      missing: T('уже нет в источнике', 'no longer in the source'),
    })[r];
  const accessText = (a: StPlace['access']): string => ({ personal: T('личное', 'personal'), family: T('семья', 'family'), public: T('общее', 'public') })[a];
  const gradeChip = (g: number | undefined): string => (g ? `<span class="st-g g${g}">${T('сорт', 'grade')} ${g}</span>` : '');
  const sideRows = (side: 'L' | 'R'): { place: StPlace | undefined; rows: StRow[] } => {
    const place = side === 'L' ? bag() : dest();
    return { place, rows: place ? visibleRows(place.rows, filter, lang) : [] };
  };
  const selRow = (): { row: StRow; from: StPlace; to: StPlace } | null => {
    if (!sel) return null;
    const from = sel.side === 'L' ? bag() : dest();
    const to = sel.side === 'L' ? dest() : bag();
    const row = from?.rows.find((r) => rowKey({ itemId: r.itemId, g: r.g, uid: r.uid, dur: r.dur }) === sel!.key);
    return row && from && to ? { row, from, to } : null;
  };

  const meter = (v: number, max: number, cls = ''): string => `<span class="st-meter ${cls}"><i style="width:${Math.min(100, max ? (v / max) * 100 : 0)}%"></i></span>`;
  function paneHead(p: StPlace): string {
    const kg = massOf(p.rows);
    const full = p.rows.length >= p.rowsCap;
    const massLine = p.massCap !== undefined
      ? `<div class="st-m ${kg > p.massCap ? 'over' : kg > p.massCap * 0.8 ? 'heavy' : ''}"><span>${T('Вес', 'Mass')} ${fmtKg(kg, lang)} / ${fmtKg(p.massCap, lang)} ${T('кг', 'kg')}${kg > p.massCap ? ' · ' + T('перегруз: медленнее ход', 'overloaded: slower walking') : ''}</span>${meter(kg, p.massCap, kg > p.massCap ? 'over' : kg > p.massCap * 0.8 ? 'heavy' : '')}</div>`
      : `<div class="st-m"><span>${T('Всего единиц', 'Total units')} ${fmtN(p.rows.reduce((n, r) => n + r.qty, 0), lang)} · ${fmtKg(kg, lang)} ${T('кг', 'kg')}</span></div>`;
    return `<div class="st-ph"><b>${esc(nm(p.name))}</b><small>${esc(nm(p.where))} · ${esc(nm(p.owner))} · ${accessText(p.access)}${!p.canPut ? ' · ' + T('только смотреть/брать', 'take only') : ''}${!p.canTake ? ' · ' + T('только сдавать', 'drop only') : ''}</small>
      <div class="st-m ${full ? 'full' : ''}"><span>${T('Ячейки', 'Rows')} ${p.rows.length} / ${p.rowsCap}${full ? ' · ' + T('заполнено', 'full') : ''} · ${T('до', 'up to')} ${fmtN(p.stackMax, lang)} ${T('в ячейке', 'per row')}</span>${meter(p.rows.length, p.rowsCap, full ? 'full' : '')}</div>${massLine}</div>`;
  }
  function rowHtml(r: StRow, side: 'L' | 'R'): string {
    const key = rowKey({ itemId: r.itemId, g: r.g, uid: r.uid, dur: r.dur });
    const on = sel?.side === side && sel.key === key;
    const dur = r.dur !== undefined ? `<span class="st-dur" title="${T('прочность', 'durability')}"><i style="width:${Math.round(r.dur * 100)}%"></i></span><small>${Math.round(r.dur * 100)}%</small>` : '';
    return `<button class="st-row" data-side="${side}" data-key="${esc(key)}" aria-pressed="${on}"><span class="ic" aria-hidden="true">${itemIcon(r.itemId)}</span><span class="nm">${esc(itemName(r.itemId, lang))} ${gradeChip(r.g)}${r.uid ? `<small class="uid">#${esc(r.uid)}</small>` : ''}${dur}</span><span class="q">×${fmtN(r.qty, lang)}</span><small class="kg">${fmtKg(rowKg(r), lang)} ${T('кг', 'kg')}</small></button>`;
  }
  function paneHtml(side: 'L' | 'R'): string {
    const { place, rows } = sideRows(side);
    if (!place) return `<p class="st-note">${loadError ? T('Не удалось загрузить хранилища.', 'Could not load the storages.') : T('Нет доступных хранилищ рядом.', 'No storage within reach.')}</p>`;
    const all = place.rows.length;
    const bulk = rows.length && (side === 'L' ? place.canTake && dest()?.canPut : place.canTake && bag()?.canPut)
      ? `<button class="st-bulk" data-bulk="${side}" ${busy ? 'disabled' : ''}>${side === 'L' ? `${T('Все показанные', 'All shown')} (${rows.length}) →` : `← ${T('Все показанные', 'All shown')} (${rows.length})`}</button>`
      : '';
    const list = rows.length ? rows.map((r) => rowHtml(r, side)).join('') : `<p class="st-empty">${all ? T('Ничего не найдено: сбросьте поиск или категорию.', 'Nothing found: clear the search or category.') : T('Пусто.', 'Empty.')}</p>`;
    return `${paneHead(place)}<div class="st-bulkbar">${bulk}</div><div class="st-list">${list}</div>`;
  }

  function planNow(): { move: StMove; from: StPlace; to: StPlace; plan: ReturnType<typeof planTransfer> } | null {
    const s = selRow();
    if (!s) return null;
    const move = rowMove(s.row, Math.min(qty, s.row.qty));
    return { move, from: s.from, to: s.to, plan: planTransfer(s.from, s.to, [move]) };
  }

  function footHtml(): string {
    const note2 = note ? `<div class="st-note ${note.kind}" role="status">${esc(note.text)}${note.left?.length ? `<ul>${note.left.map((l) => `<li>${fmtN(l.qty, lang)} × ${esc(itemName(l.move.itemId, lang))}${l.move.uid ? ` #${esc(l.move.uid)}` : ''} — ${esc(reasonText(l.reason))}</li>`).join('')}</ul>` : ''}</div>` : '';
    const s = selRow();
    if (!s) return `${note2}<p class="st-hint">${T('Нажмите на стопку, выберите количество и переместите. Вес и ячейки считаются отдельно.', 'Tap a stack, choose how many, then move it. Mass and rows are counted separately.')}</p>`;
    const unique = s.row.uid !== undefined;
    const max = unique ? 1 : s.row.qty;
    qty = Math.max(1, Math.min(qty, max));
    const p = planNow()!;
    const moved = p.plan.moved.reduce((n, x) => n + x.qty, 0);
    const left = p.plan.retained.filter((x) => x.qty > 0);
    const toAfter = p.plan.toRows;
    const fromAfter = p.plan.fromRows;
    const dir = `${nm(s.from.name)} → ${nm(s.to.name)}`;
    let prev = '';
    if (!s.from.canTake) prev = `<span class="warn">${T('Отсюда брать нельзя.', 'You may not take from here.')}</span>`;
    else if (!s.to.canPut) prev = `<span class="warn">${T('Сюда класть нельзя.', 'You may not put into here.')}</span>`;
    else {
      prev = moved === Math.min(qty, s.row.qty)
        ? `<span class="ok">${T('Поместится всё', 'All of it fits')}: ${fmtN(moved, lang)}.</span>`
        : `<span class="warn">${T('Поместится', 'Fits')} ${fmtN(moved, lang)} ${T('из', 'of')} ${fmtN(qty, lang)}${left[0] ? ` (${esc(reasonText(left[0].reason))})` : ''}; ${fmtN(Math.min(qty, s.row.qty) - moved, lang)} ${T('останется в', 'stays in')} «${esc(nm(s.from.name))}».</span>`;
      const kgTo = massOf(toAfter);
      const kgFrom = massOf(fromAfter);
      const bagKg = s.to.kind === 'bag' ? kgTo : s.from.kind === 'bag' ? kgFrom : undefined;
      const cap = bag()?.massCap;
      prev += ` <span class="dim">${T('Ячейки', 'Rows')}: ${esc(nm(s.from.name))} ${fromAfter.length}/${s.from.rowsCap}, ${esc(nm(s.to.name))} ${toAfter.length}/${s.to.rowsCap}.${bagKg !== undefined && cap !== undefined ? ` ${T('Вес рюкзака', 'Bag mass')} ${fmtKg(bagKg, lang)}/${fmtKg(cap, lang)} ${T('кг', 'kg')}${bagKg > cap ? ' · ' + T('перегруз', 'overloaded') : ''}.` : ''}</span>`;
    }
    const can = !busy && moved > 0;
    return `${note2}<div class="st-sel"><div class="st-selname"><b>${esc(itemName(s.row.itemId, lang))}</b> ${gradeChip(s.row.g)}<small>${T('есть', 'have')} ${fmtN(s.row.qty, lang)}</small></div>
      <div class="st-qty"><button data-q="-1" aria-label="−" ${unique ? 'disabled' : ''}>−</button><input id="stQty" inputmode="numeric" pattern="[0-9]*" value="${qty}" aria-label="${T('количество', 'quantity')}" ${unique ? 'disabled' : ''}><button data-q="+1" aria-label="+" ${unique ? 'disabled' : ''}>+</button></div>
      <div class="st-pre">${[1, 10, 100].filter((n) => n < max).map((n) => `<button data-set="${n}">${n}</button>`).join('')}<button data-set="half" ${max < 2 ? 'disabled' : ''}>½</button><button data-set="all">${T('Всё', 'All')}</button></div>
      <button class="primary st-go" data-act="move" ${can ? '' : 'disabled'}>${busy ? T('Переносим…', 'Moving…') : esc(dir)}</button></div><div class="st-prev" id="stPrev">${prev}</div>`;
  }

  function render(): void {
    const lab = opts.badge ? `<span class="st-badge" id="stBadge">${esc(opts.badge)}</span>` : '';
    const others = places.filter((p) => p.kind !== 'bag');
    head.innerHTML = `<div class="st-title"><b>${T('Хранилище', 'Storage')}</b>${lab}</div><div class="st-places" role="tablist">${others.map((p) => `<button class="st-chip" role="tab" data-place="${p.id}" aria-selected="${p.id === dest()?.id}">${esc(nm(p.name))}</button>`).join('')}</div><button class="st-icon" data-act="refresh" aria-label="${T('Обновить', 'Refresh')}">⟳</button>`;
    tools.innerHTML = `<input id="stSearch" type="search" placeholder="${T('Поиск по названию, сорту, номеру', 'Search name, grade, id')}" value="${esc(filter.q)}" aria-label="${T('Поиск', 'Search')}"><div class="st-cats">${CATEGORIES.map((c) => `<button data-cat="${c}" aria-pressed="${filter.cat === c}">${catName(c)}</button>`).join('')}</div><button class="st-sort" data-sort="1" aria-label="${T('Сортировка', 'Sort')}">${sortName(filter.sort)}</button>`;
    paneL.innerHTML = paneHtml('L');
    paneR.innerHTML = paneHtml('R');
    foot.innerHTML = footHtml();
  }
  const catName = (c: Category): string => ({ all: T('Все', 'All'), materials: T('Материалы', 'Materials'), tools: T('Инструменты', 'Tools'), gear: T('Одежда', 'Gear'), food: T('Еда', 'Food') })[c];
  const sortName = (s: SortKey): string => ({ name: T('А–Я', 'A–Z'), qty: T('Кол-во', 'Qty'), mass: T('Вес', 'Mass') })[s];

  async function refresh(): Promise<void> {
    if (busy || destroyed) return;
    try {
      places = await source.places();
      loadError = false;
      if (!destId || !places.some((p) => p.id === destId)) destId = places.find((p) => p.kind !== 'bag')?.id ?? '';
    } catch {
      loadError = true;
    }
    if (destroyed || busy) return;
    if (sel && !selRow()) sel = null;
    const keepSearch = document.activeElement?.id === 'stSearch';
    if (!keepSearch) render();
  }

  async function run(fromId: string, toId: string, moves: StMove[], sig: string): Promise<void> {
    if (busy || !moves.length) return;
    busy = true;
    note = null;
    render();
    const id = pending && pending.sig === sig ? pending.id : newId();
    pending = { id, sig };
    try {
      const r: StResult = await source.transfer({ fromId, toId, requestId: id, moves });
      pending = null;
      if (r.ok) {
        for (const p of [r.from, r.to]) {
          const i = places.findIndex((x) => x.id === p.id);
          if (i >= 0) places[i] = p;
        }
        const moved = r.moved.reduce((n, x) => n + x.qty, 0);
        const left = r.retained.filter((x) => x.qty > 0);
        const leftN = left.reduce((n, x) => n + x.qty, 0);
        note = left.length
          ? { kind: moved ? 'warn' : 'err', text: T(`Перенесено ${fmtN(moved, lang)}. Не поместилось и осталось в источнике: ${fmtN(leftN, lang)}.`, `Moved ${fmtN(moved, lang)}. Did not fit and stayed in the source: ${fmtN(leftN, lang)}.`), left }
          : { kind: 'ok', text: T(`Перенесено ${fmtN(moved, lang)}.`, `Moved ${fmtN(moved, lang)}.`) };
      } else {
        const why = (r as { reason: string }).reason;
        note = { kind: 'err', text: why === 'same' ? T('Источник и цель совпадают.', 'Source and target are the same.') : why === 'nothing' ? T('Нечего переносить.', 'Nothing to move.') : T('Хранилище не найдено.', 'Storage not found.') };
      }
    } catch {
      note = { kind: 'err', text: T('Связь пропала. Нажмите ещё раз: запрос помечен, повтор не задвоит и не потеряет предметы.', 'Connection lost. Press again: the request is tagged, so a retry cannot duplicate or lose items.') };
    }
    busy = false;
    try {
      places = await source.places();
    } catch {
      loadError = true;
    }
    if (sel && !selRow()) sel = null;
    render();
  }

  el.addEventListener('click', (ev) => {
    const t = (ev.target as HTMLElement).closest<HTMLElement>('[data-place],[data-cat],[data-sort],[data-act],[data-side],[data-bulk],[data-q],[data-set]');
    if (!t || (t as HTMLButtonElement).disabled) return;
    const d = t.dataset;
    if (d.place) {
      destId = d.place;
      if (sel?.side === 'R') sel = null;
      note = null;
      render();
    } else if (d.cat) {
      filter.cat = d.cat as Category;
      render();
    } else if (d.sort) {
      const order: SortKey[] = ['name', 'qty', 'mass'];
      filter.sort = order[(order.indexOf(filter.sort) + 1) % order.length]!;
      render();
    } else if (d.act === 'refresh') void refresh();
    else if (d.side) {
      sel = sel?.side === d.side && sel.key === d.key ? null : { side: d.side as 'L' | 'R', key: d.key! };
      qty = 1;
      note = null;
      render();
    } else if (d.bulk) {
      const side = d.bulk as 'L' | 'R';
      const { place, rows } = sideRows(side);
      const to = side === 'L' ? dest() : bag();
      if (!place || !to) return;
      void run(place.id, to.id, rows.map((r) => rowMove(r)), `bulk|${side}|${rows.map((r) => rowKey({ itemId: r.itemId, g: r.g, uid: r.uid, dur: r.dur }) + ':' + r.qty).join(',')}`);
    } else if (d.q) {
      qty += Number(d.q);
      render();
    } else if (d.set) {
      const s = selRow();
      if (!s) return;
      qty = d.set === 'all' ? s.row.qty : d.set === 'half' ? Math.max(1, Math.floor(s.row.qty / 2)) : Number(d.set);
      render();
    }
    if (t.dataset.act === 'move') {
      const p = planNow();
      if (p) void run(p.from.id, p.to.id, [p.move], `one|${p.from.id}|${p.to.id}|${p.move.itemId}|${p.move.g ?? ''}|${p.move.uid ?? ''}|${p.move.qty}`);
    }
  });
  el.addEventListener('input', (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.id === 'stSearch') {
      filter.q = t.value;
      paneL.innerHTML = paneHtml('L');
      paneR.innerHTML = paneHtml('R');
      if (sel && !sideRows(sel.side).rows.some((r) => rowKey({ itemId: r.itemId, g: r.g, uid: r.uid, dur: r.dur }) === sel!.key)) {
        sel = null;
        foot.innerHTML = footHtml();
      }
    } else if (t.id === 'stQty') {
      const n = Math.floor(Number(t.value.replace(/[^0-9]/g, '')));
      const s = selRow();
      if (!s) return;
      qty = Math.max(1, Math.min(Number.isFinite(n) && n > 0 ? n : 1, s.row.qty));
      const prev = $('#stPrev');
      const keep = document.activeElement;
      const pos = t.selectionStart;
      foot.innerHTML = footHtml();
      const inp = $<HTMLInputElement>('#stQty');
      if (keep === t && inp) {
        inp.focus();
        inp.setSelectionRange(pos ?? 0, pos ?? 0);
      }
      void prev;
    }
  });
  if (opts.pollMs) timer = window.setInterval(() => void refresh(), opts.pollMs);
  void refresh();

  return {
    refresh,
    setLang(l) {
      lang = l;
      render();
    },
    destroy() {
      destroyed = true;
      clearInterval(timer);
      el.remove();
    },
    state: () => ({ destId, selected: sel, qty, busy, filter: { ...filter } }),
  };
}
void categoryOf;
