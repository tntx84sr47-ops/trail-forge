/**
 * G07 estate dashboard. Pure DOM over an `EstateSource`: one searchable list of everything the viewer may know about (land,
 * buildings, workshops, storage, transport) and a detail panel. The panel owns no data: Route / Open storage / Repair are hooks
 * into the map, crate UI and repair panel, and the only mutation is an access change that the source decides.
 */
import './estate.css';
import type { Access, EsAccessFail, EsProperty, EsState, EstateHooks, EstateSource, Lang } from './dto.ts';
import { KINDS, KIND_ICON, KIND_NAME, STATUS_MARK, STATUS_NAME, denyReason, filterProps, fmtDist, fmtN, needsAttention, permsOf, routeInfo, summaryOf, type Filter, type Scope, type SortKey } from './derive.ts';

export interface EstateOptions {
  lang: Lang;
  badge?: string;
  pollMs?: number;
  hooks?: EstateHooks;
  pageSize?: number;
}
export interface EstateHandle {
  refresh(): Promise<void>;
  setLang(l: Lang): void;
  destroy(): void;
  state(): { selId: string | null; filter: Filter; shown: number; matched: number; busy: boolean; revision: number; renderMs: number };
}

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
let seq = 0;
const newId = (): string => `e${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const SCOPES: Scope[] = ['all', 'mine', 'family', 'public', 'attention'];
const SORTS: SortKey[] = ['near', 'name', 'status'];
const ACCESSES: Access[] = ['personal', 'family', 'public'];

export function mountEstate(root: HTMLElement, source: EstateSource, opts: EstateOptions): EstateHandle {
  let lang = opts.lang;
  const T = (ru: string, en: string): string => (lang === 'ru' ? ru : en);
  const pageSize = opts.pageSize ?? 40;
  let st: EsState | null = null;
  const filter: Filter = { q: '', kind: 'all', scope: 'all', sort: 'near' };
  let selId: string | null = null;
  let pendAccess: Access | null = null;
  let shown = pageSize;
  let matched = 0;
  let busy = false;
  let loadError = false;
  let note: { kind: 'ok' | 'warn' | 'err'; text: string } | null = null;
  let pending: { id: string; sig: string } | null = null;
  let renderMs = 0;
  let timer = 0;
  let destroyed = false;

  const el = document.createElement('div');
  el.className = 'es';
  el.setAttribute('role', 'dialog');
  root.append(el);

  const accessName = (a: Access): string => ({ personal: T('Личное', 'Personal'), family: T('Семья', 'Family'), public: T('Общее', 'Public') })[a];
  const accessIcon = (a: Access): string => ({ personal: '🔒', family: '👪', public: '🌐' })[a];
  const accessHelp = (a: Access): string =>
    ({
      personal: T('Только владелец: пользоваться, класть и брать.', 'Owner only: use, put and take.'),
      family: T('Семья: взрослые берут и кладут, дети только кладут.', 'Family: adults put and take, children only put.'),
      public: T('Все в мире: пользоваться и класть; брать могут владелец и взрослые.', 'Everyone: use and put; owner and adults can take.'),
    })[a];
  const sortName = (s: SortKey): string => ({ near: T('Ближние', 'Nearest'), name: T('По имени', 'By name'), status: T('По состоянию', 'By status') })[s];
  const scopeName = (s: Scope): string => ({ all: T('Все', 'All'), mine: T('Мои', 'Mine'), family: T('Семейные', 'Family'), public: T('Общие', 'Public'), attention: T('Требуют внимания', 'Need attention') })[s];
  const failText = (r: EsAccessFail): string =>
    ({ denied: T('Нет права менять доступ', 'You may not change access'), stale: T('Объект изменился — данные обновлены, проверьте и нажмите ещё раз', 'This changed meanwhile — refreshed, check and press again'), unknown: T('Объект больше недоступен', 'This property is no longer available') })[r];
  const denyText = (w: string): string =>
    ({ owner_only: T('Только владелец может это менять', 'Only the owner can do this'), no_rights: T('Для вашей роли это недоступно', 'Not available for your role'), landmark: T('Ориентир деревни: общий, менять нельзя', 'Village landmark: public, cannot be changed'), none: '' })[w] ?? '';

  function rowHtml(p: EsProperty): string {
    const v = st!.viewer;
    const r = routeInfo(v, p, lang);
    const bits = [`${esc(p.region[lang])}`, `${r.arrow} ${r.dir} ${fmtDist(r.dist, lang)}`];
    if (p.workers) bits.push(`👷 ${p.workers.assigned}/${p.workers.capacity}`);
    if (p.storage) bits.push(`${T('ячейки', 'rows')} ${p.storage.rowsUsed}/${p.storage.rowsCap}`);
    if (p.transport) bits.push(`${Math.round(p.transport.loadPct * 100)}%`);
    return `<button class="es-row ${needsAttention(p) ? 'att' : ''}" data-id="${esc(p.id)}" aria-pressed="${p.id === selId}">
      <span class="ic" aria-hidden="true">${KIND_ICON[p.kind]}</span>
      <span class="tx"><b>${esc(p.name[lang])}</b><small>${bits.join(' · ')}</small></span>
      <span class="ch"><span class="es-acc ${p.access}" title="${accessName(p.access)}">${accessIcon(p.access)} ${accessName(p.access)}</span><span class="es-st ${p.status}">${STATUS_MARK[p.status]} ${STATUS_NAME[p.status][lang]}</span></span></button>`;
  }

  function detailHtml(p: EsProperty | undefined): string {
    if (!p || !st) return `<div class="es-hint">${T('Выберите объект слева: здесь будут состояние, работники, склад, доступ и путь к нему.', 'Pick a property on the left: status, workers, storage, access and the way there show here.')}</div>`;
    const v = st.viewer;
    const perms = permsOf(p, v);
    const r = routeInfo(v, p, lang);
    const owner = p.owner ? (st.owners[p.owner]?.[lang] ?? p.owner) : T('нет (мир)', 'none (the world)');
    const bar = (frac: number, cls = ''): string => `<span class="es-meter ${cls}"><i style="width:${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%"></i></span>`;
    const lines: string[] = [];
    lines.push(`<div class="es-line"><span>${T('Состояние', 'Status')}</span><b class="es-st ${p.status}">${STATUS_MARK[p.status]} ${STATUS_NAME[p.status][lang]}</b></div>`);
    if (p.statusNote) lines.push(`<div class="es-why">${esc(p.statusNote[lang])}</div>`);
    if (p.status === 'building' && p.progress !== undefined) lines.push(`<div class="es-line"><span>${T('Стройка', 'Construction')}${p.stage ? ` · ${esc(p.stage[lang])}` : ''}</span><b>${Math.round(p.progress * 100)}%</b></div>${bar(p.progress)}`);
    else if (p.hp !== undefined) lines.push(`<div class="es-line"><span>${T('Прочность', 'Durability')}</span><b>${Math.round(p.hp * 100)}%</b></div>${bar(p.hp, p.hp < 0.6 ? 'low' : '')}`);
    if (p.workers) lines.push(`<div class="es-line"><span>${T('Работники', 'Workers')}</span><b>${p.workers.assigned} / ${p.workers.capacity}</b></div>${p.workers.names?.length ? `<div class="es-sub">${p.workers.names.map(esc).join(', ')}</div>` : ''}`);
    if (p.storage) lines.push(`<div class="es-line"><span>${T('Ячейки', 'Rows')}</span><b>${p.storage.rowsUsed} / ${p.storage.rowsCap}</b></div>${bar(p.storage.rowsUsed / p.storage.rowsCap, p.storage.rowsUsed >= p.storage.rowsCap ? 'low' : '')}${p.storage.kg !== undefined ? `<div class="es-sub">${fmtN(p.storage.kg, lang)} ${T('кг внутри', 'kg inside')}</div>` : ''}`);
    if (p.transport) lines.push(`<div class="es-line"><span>${T('Загрузка', 'Load')}</span><b>${Math.round(p.transport.loadPct * 100)}% · ${fmtN(p.transport.capacityKg, lang)} ${T('кг', 'kg')}</b></div><div class="es-sub">${p.transport.parked ? T('Стоит на месте', 'Parked') : T('В пути', 'On the move')}</div>`);

    const acc = ACCESSES.map((a) => `<button class="es-opt" data-access="${a}" aria-pressed="${(pendAccess ?? p.access) === a}" ${!perms.setAccess || busy ? 'disabled' : ''}>${accessIcon(a)} ${accessName(a)}</button>`).join('');
    const change = pendAccess && pendAccess !== p.access;
    const whyAcc = perms.setAccess ? '' : `<div class="es-why">${denyText(denyReason(p, v, 'setAccess'))}</div>`;
    const apply = change ? `<div class="es-apply"><span>${accessIcon(pendAccess!)} ${accessHelp(pendAccess!)}</span><button class="primary" data-act="apply" ${busy ? 'disabled' : ''}>${busy ? T('Отправляю…', 'Sending…') : T('Применить', 'Apply')}</button></div>` : `<div class="es-sub">${accessHelp(p.access)}</div>`;

    const isStore = p.kind === 'storage';
    const needsFix = p.status === 'damaged' || (p.hp !== undefined && p.hp < 1 && p.status !== 'building');
    const open = `<button data-act="open" ${!perms.use ? 'disabled' : ''}>${T('Открыть склад', 'Open storage')}</button>`;
    const repair = `<button data-act="repair" ${!perms.repair ? 'disabled' : ''}>${T('Починить', 'Repair')}</button>`;
    const acts = `<button class="primary" data-act="route">${r.arrow} ${T('Путь', 'Route')} · ${fmtDist(r.dist, lang)}</button>${isStore ? open : ''}${needsFix ? repair : ''}`;
    const actWhy = (isStore && !perms.use ? `<div class="es-why">${T('Открыть склад', 'Open storage')}: ${denyText(denyReason(p, v, 'use'))}</div>` : '') + (isStore && perms.use && !perms.storeTake ? `<div class="es-sub">${T('Здесь можно только класть, брать нельзя.', 'You can only put things in here, not take them out.')}</div>` : '') + (needsFix && !perms.repair ? `<div class="es-why">${T('Починить', 'Repair')}: ${denyText(denyReason(p, v, 'repair'))}</div>` : '');

    return `<div class="es-dh"><span class="ic" aria-hidden="true">${KIND_ICON[p.kind]}</span><div><b>${esc(p.name[lang])}</b><small>${esc(KIND_NAME[p.kind][lang])} · ${esc(p.region[lang])}</small></div></div>
      <div class="es-line"><span>${T('Владелец', 'Owner')}</span><b>${esc(owner)}${p.landmark ? ` · ${T('ориентир', 'landmark')}` : ''}</b></div>
      <div class="es-line"><span>${T('Расположение', 'Where')}</span><b>${r.arrow} ${r.dir} · ${fmtDist(r.dist, lang)}</b></div>
      ${lines.join('')}
      <div class="es-h">${T('Доступ', 'Access')}</div><div class="es-opts">${acc}</div>${whyAcc}${apply}
      <div class="es-acts">${acts}</div>${actWhy}`;
  }

  let headEl: HTMLElement | null = null;
  let mainEl: HTMLElement | null = null;
  let lastLang: Lang | null = null;
  function ensureHead(): void {
    if (headEl && lastLang === lang) {
      const w = headEl.querySelector('#esWho');
      if (w) w.textContent = st ? st.viewer.name : '';
      return;
    }
    lastLang = lang;
    const hadFocus = document.activeElement?.id === 'esQ';
    const q = headEl?.querySelector<HTMLInputElement>('#esQ')?.value ?? filter.q;
    headEl?.remove();
    headEl = document.createElement('header');
    headEl.className = 'es-head';
    headEl.innerHTML = `<div class="es-title"><b>${T('Имущество', 'Estate')}</b>${opts.badge ? `<span class="es-badge" id="esBadge">${esc(opts.badge)}</span>` : ''}</div>
      <input id="esQ" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="${T('Поиск: имя, место, владелец', 'Search: name, place, owner')}" aria-label="${T('Поиск', 'Search')}" value="${esc(q)}">
      <span class="es-who" id="esWho">${st ? esc(st.viewer.name) : ''}</span><button class="es-icon" data-act="refresh" aria-label="${T('Обновить', 'Refresh')}">⟳</button>`;
    el.prepend(headEl);
    const input = headEl.querySelector<HTMLInputElement>('#esQ')!;
    input.oninput = () => {
      filter.q = input.value;
      shown = pageSize;
      render();
    };
    if (hadFocus) input.focus();
  }

  function render(): void {
    const t0 = performance.now();
    if (!mainEl) {
      mainEl = document.createElement('div');
      mainEl.className = 'es-main';
      el.append(mainEl);
    }
    ensureHead();
    const keepList = mainEl.querySelector('.es-list')?.scrollTop ?? 0;
    const keepSide = mainEl.querySelector('.es-detail')?.scrollTop ?? 0;
    if (!st) {
      mainEl.innerHTML = `<div class="es-empty">${loadError ? T('Не удалось загрузить имущество.', 'Could not load the estate.') : T('Загрузка…', 'Loading…')}</div>`;
      return;
    }
    const list = filterProps(st, filter, lang);
    matched = list.length;
    const vis = list.slice(0, shown);
    const all = filterProps(st, { q: '', kind: 'all', scope: 'all', sort: 'near' }, lang);
    const sum = summaryOf(all);
    const sel = selId ? st.props.find((p) => p.id === selId) : undefined;
    const kinds = (['all', ...KINDS] as const).map((k) => `<button class="es-chip" data-kind="${k}" aria-pressed="${filter.kind === k}">${k === 'all' ? `${T('Всё', 'All')} ${sum.total}` : `${KIND_ICON[k]} ${KIND_NAME[k][lang]} ${sum.byKind[k]}`}</button>`).join('');
    const scopeSel = `<select id="esScope" class="es-sel" aria-label="${T('Чьё', 'Whose')}">${SCOPES.map((x) => `<option value="${x}" ${filter.scope === x ? 'selected' : ''}>${T('Чьё', 'Whose')}: ${scopeName(x)}${x === 'attention' ? ` (${sum.attention})` : ''}</option>`).join('')}</select>`;
    const sortSel = `<select id="esSort" class="es-sel" aria-label="${T('Порядок', 'Order')}">${SORTS.map((x) => `<option value="${x}" ${filter.sort === x ? 'selected' : ''}>${sortName(x)}</option>`).join('')}</select>`;
    const rows = vis.map(rowHtml).join('');
    const more = matched > vis.length ? `<button class="es-more" data-act="more">${T('Показать ещё', 'Show more')} (${matched - vis.length})</button>` : '';
    const empty = !matched ? `<div class="es-empty">${all.length ? T('Ничего не найдено. Сбросьте поиск или фильтр.', 'Nothing matches. Clear the search or filter.') : T('У вас пока нет объектов, к которым есть доступ.', 'You have no properties you can see yet.')}</div>` : '';
    mainEl.innerHTML = `${note ? `<div class="es-note ${note.kind}" role="status">${esc(note.text)}</div>` : ''}
      <div class="es-bar"><div class="es-chips">${kinds}</div>${scopeSel}${sortSel}</div>
      <div class="es-body"><section class="es-list" aria-label="${T('Список', 'List')}">${rows}${empty}${more}</section><aside class="es-detail">${detailHtml(sel)}</aside></div>
      <footer class="es-foot" id="esFoot">${T('Показано', 'Showing')} ${vis.length} ${T('из', 'of')} ${matched} · ${T('требуют внимания', 'need attention')}: ${sum.attention} · ${T('работники', 'workers')} ${sum.workersAssigned}/${sum.workersCapacity}</footer>`;
    (mainEl.querySelector('.es-list') as HTMLElement).scrollTop = keepList;
    (mainEl.querySelector('.es-detail') as HTMLElement).scrollTop = keepSide;
    renderMs = Math.round((performance.now() - t0) * 10) / 10;
  }

  async function refresh(): Promise<void> {
    try {
      st = await source.read();
      loadError = false;
    } catch {
      loadError = !st;
      if (st) note = { kind: 'warn', text: T('Нет связи: показаны последние данные', 'No connection: showing the last data') };
    }
    if (st && selId && !st.props.some((p) => p.id === selId)) {
      selId = null;
      pendAccess = null;
    }
    if (!destroyed) render();
  }

  async function applyAccess(): Promise<void> {
    if (!st || !selId || !pendAccess || busy) return;
    const p = st.props.find((x) => x.id === selId);
    if (!p || pendAccess === p.access) return;
    const sig = `${p.id}|${pendAccess}|${p.revision}`;
    if (!pending || pending.sig !== sig) pending = { id: newId(), sig };
    busy = true;
    note = null;
    render();
    try {
      const r = await source.setAccess({ id: p.id, access: pendAccess, revision: p.revision, requestId: pending.id });
      pending = null;
      st = r.state;
      if (r.ok) {
        note = { kind: 'ok', text: T(`Подтверждено сервером: «${p.name.ru}» — ${accessName(pendAccess)}`, `Confirmed by the server: "${p.name.en}" — ${accessName(pendAccess)}`) };
        pendAccess = null;
      } else {
        note = { kind: 'err', text: failText((r as { reason: EsAccessFail }).reason) };
        pendAccess = null;
      }
    } catch {
      note = { kind: 'warn', text: T('Связь потеряна. Нажмите «Применить» ещё раз — запрос не применится дважды.', 'Connection lost. Press Apply again — the request will not be applied twice.') };
    }
    busy = false;
    render();
  }

  el.addEventListener('click', (ev) => {
    const t = (ev.target as HTMLElement).closest<HTMLElement>('[data-id],[data-kind],[data-access],[data-act]');
    if (!t) return;
    const d = t.dataset;
    if (d.id) {
      selId = selId === d.id ? null : d.id;
      pendAccess = null;
      note = null;
      render();
    } else if (d.kind) {
      filter.kind = d.kind as Filter['kind'];
      shown = pageSize;
      render();
    } else if (d.access) {
      pendAccess = d.access as Access;
      render();
    } else if (d.act === 'apply') void applyAccess();
    else if (d.act === 'more') {
      shown += pageSize;
      render();
    } else if (d.act === 'refresh') void refresh();
    else if (d.act === 'route' || d.act === 'open' || d.act === 'repair') {
      const p = st?.props.find((x) => x.id === selId);
      if (!p) return;
      const hook = d.act === 'route' ? opts.hooks?.onRoute : d.act === 'open' ? opts.hooks?.onOpenStorage : opts.hooks?.onRepair;
      hook?.(p);
      note = { kind: 'ok', text: d.act === 'route' ? T(`Путь к «${p.name.ru}» отправлен на карту`, `Route to "${p.name.en}" sent to the map`) : d.act === 'open' ? T('Открываю склад…', 'Opening the storage…') : T('Открываю ремонт…', 'Opening repair…') };
      render();
    }
  });
  el.addEventListener('change', (ev) => {
    const t = ev.target as HTMLSelectElement;
    if (t.id === 'esScope') filter.scope = t.value as Scope;
    else if (t.id === 'esSort') filter.sort = t.value as SortKey;
    else return;
    shown = pageSize;
    render();
  });

  if (opts.pollMs) timer = window.setInterval(() => { if (!busy && !document.hidden && !pendAccess) void refresh(); }, opts.pollMs);
  render();
  void refresh();

  return {
    refresh,
    setLang(l) {
      lang = l;
      render();
    },
    destroy() {
      destroyed = true;
      window.clearInterval(timer);
      el.remove();
    },
    state: () => ({ selId, filter: { ...filter }, shown: Math.min(shown, matched), matched, busy, revision: st?.revision ?? 0, renderMs }),
  };
}
