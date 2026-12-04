/**
 * G04 construction planner component. Pure DOM over a `ConstructionSource` (dto.ts): fed by a labelled fixture in the lab,
 * by the live WORLD/Lead DTO later. The deposit preview is a hint computed from the data the source returned;
 * only the source's answer to `deposit`/`cancel` changes anything on screen as "done".
 */
import './construction.css';
import type { CnCancelResult, CnDepositResult, CnFail, CnLog, CnSite, CnSource, ConstructionSource, Lang } from './dto.ts';
import { activeStage, fmtN, itemName, lineMissing, planDeposit, siteProgress, stageProgress, stageStates } from './derive.ts';

export interface ConstructionOptions {
  lang: Lang;
  badge?: string;
  pollMs?: number;
  onClose?: () => void;
  now?: () => number;
}
export interface ConstructionHandle {
  refresh(): Promise<void>;
  setLang(l: Lang): void;
  destroy(): void;
  state(): { siteId: string; tab: string; use: string[]; busy: boolean };
}

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
let reqSeq = 0;
const newId = (): string => `r${Date.now().toString(36)}${(reqSeq++).toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function mountConstruction(root: HTMLElement, source: ConstructionSource, opts: ConstructionOptions): ConstructionHandle {
  let lang = opts.lang;
  const now = opts.now ?? Date.now;
  const T = (ru: string, en: string): string => (lang === 'ru' ? ru : en);
  let sites: CnSite[] = [];
  let sources: CnSource[] = [];
  let siteId = '';
  let tab: 'mat' | 'log' = 'mat';
  const use = new Set<string>();
  let useInit = '';
  let busy = false;
  let note: { kind: 'ok' | 'warn' | 'err'; text: string } | null = null;
  let confirmCancel = false;
  let loadError = false;
  let timer = 0;
  let destroyed = false;
  let pending: string | null = null;

  const el = document.createElement('div');
  el.className = 'cn';
  el.setAttribute('role', 'dialog');
  el.innerHTML = `<header class="cn-head"></header><div class="cn-main"><nav class="cn-stages" id="cnStages"></nav><section class="cn-body" id="cnBody"></section></div><footer class="cn-foot" id="cnFoot"></footer>`;
  root.append(el);
  const $ = <E extends HTMLElement>(sel: string): E => el.querySelector(sel) as E;
  const head = $('.cn-head');
  const stagesEl = $('#cnStages');
  const bodyEl = $('#cnBody');
  const footEl = $('#cnFoot');

  const site = (): CnSite | undefined => sites.find((s) => s.siteId === siteId) ?? sites[0];
  const name = (n: { ru: string; en: string }): string => n[lang];
  const srcName = (id: string): string => {
    const s = sources.find((x) => x.id === id);
    return s ? name(s.name) : id;
  };
  const whyText = (why: string | undefined): string =>
    ({
      not_member: T('чужой рюкзак', "someone else's bag"),
      locked: T('нет доступа', 'no access'),
      far: T('слишком далеко', 'too far'),
    })[why ?? 'locked'] ?? T('нет доступа', 'no access');
  const failText = (r: CnFail | 'denied'): string =>
    ({
      stale: T('Стройка изменилась, данные обновлены. Проверьте план и нажмите ещё раз.', 'The site changed and was refreshed. Check the plan and press again.'),
      denied: T('Нет прав на это действие или на выбранный источник.', 'You are not allowed to do that or to use that source.'),
      far: T('Источник слишком далеко от стройки.', 'A source is too far from the site.'),
      stock: T('В источнике уже не хватает материала.', 'A source no longer has that much.'),
      nothing: T('Нечего вносить: выберите источники с материалом.', 'Nothing to deposit: pick sources that hold material.'),
      over: T('Столько этапу не нужно.', 'The stage does not need that much.'),
      closed: T('Стройка закрыта.', 'The site is closed.'),
    })[r] ?? r;
  const logText = (e: CnLog): string => {
    const q = e.qty != null && e.itemId ? `${fmtN(e.qty, lang)} × ${itemName(e.itemId, lang)}` : '';
    const from = e.sourceId ? srcName(e.sourceId) : '';
    const st = e.stage ? stageName(e.stage) : '';
    switch (e.kind) {
      case 'deposit': return T(`${e.who} внёс ${q} из «${from}»`, `${e.who} deposited ${q} from "${from}"`);
      case 'commit': return T(`Этап «${st}» закрыт`, `Stage "${st}" completed`);
      case 'refund': return T(`${e.who} вернул ${q} в «${from}»`, `${e.who} returned ${q} to "${from}"`);
      case 'held': return T(`${q} остаётся в стройке: нет доступа к «${from}»`, `${q} stays on the site: no access to "${from}"`);
      case 'cancel': return T(`${e.who} отменил стройку`, `${e.who} cancelled the build`);
    }
  };
  const stageName = (id: string): string =>
    ({
      foundation: T('Фундамент', 'Foundation'),
      walls: T('Стены, двери, окна', 'Walls, doors, windows'),
      fittings: T('Обстановка', 'Fittings'),
    })[id] ?? id;

  const bar = (p: { done: number; reserved: number; need: number }): string => {
    const d = p.need ? Math.round((p.done / p.need) * 100) : 0;
    const r = p.need ? Math.round((p.reserved / p.need) * 100) : 0;
    return `<span class="cn-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${d}"><i class="d" style="width:${d}%"></i><i class="r" style="width:${r}%"></i></span>`;
  };

  function render(): void {
    const s = site();
    const lab = opts.badge ? `<span class="cn-badge" id="cnBadge">${esc(opts.badge)}</span>` : '';
    if (!s) {
      head.innerHTML = `<div class="cn-title"><b>${T('Стройки', 'Construction')}</b>${lab}</div>`;
      stagesEl.innerHTML = '';
      bodyEl.innerHTML = `<p class="cn-note ${loadError ? 'err' : ''}">${loadError ? T('Не удалось загрузить стройки. Нажмите «Обновить».', 'Could not load the sites. Press Refresh.') : T('Активных строек нет. Поставьте проект из меню строительства.', 'No active sites. Place a blueprint from the build menu.')}</p>`;
      footEl.innerHTML = `<button data-act="refresh">${T('Обновить', 'Refresh')}</button>`;
      return;
    }
    const role = { owner: T('владелец', 'owner'), member: T('участник', 'member'), visitor: T('гость', 'visitor') }[s.role];
    head.innerHTML = `<div class="cn-title"><b>${T('Стройки', 'Construction')}</b>${lab}<span class="cn-who">${esc(source.viewerName())}</span></div>
      <div class="cn-sites" role="tablist">${sites.map((x) => `<button class="cn-chip" role="tab" data-site="${x.siteId}" aria-selected="${x.siteId === s.siteId}">${esc(name(x.name))}${x.status !== 'building' ? ` · ${x.status === 'complete' ? T('готово', 'done') : T('отменено', 'cancelled')}` : ''}</button>`).join('')}</div>
      <div class="cn-tabs"><button data-tab="mat" aria-pressed="${tab === 'mat'}">${T('Материалы', 'Materials')}</button><button data-tab="log" aria-pressed="${tab === 'log'}">${T('Журнал', 'Log')}</button></div>
      <button class="cn-icon" data-act="refresh" aria-label="${T('Обновить', 'Refresh')}">⟳</button>`;
    const tot = siteProgress(s);
    stagesEl.innerHTML = `<div class="cn-sum"><span>${esc(role)}</span>${bar(tot)}<small>${fmtN(tot.done, lang)} / ${fmtN(tot.need, lang)}${tot.reserved ? ` · ${T('в резерве', 'reserved')} ${fmtN(tot.reserved, lang)}` : ''}</small></div>`
      + stageStates(s).map(({ stage, state }, i) => {
        const p = stageProgress(stage);
        const st = { done: T('готов', 'done'), active: T('сейчас', 'now'), pending: T('позже', 'later') }[state];
        return `<div class="cn-stage ${state}" data-stage="${stage.id}"><b>${i + 1}. ${esc(stageName(stage.id))}</b><small>${stage.pieces} ${T('блоков', 'blocks')} · ${st}</small>${bar(p)}</div>`;
      }).join('');
    bodyEl.innerHTML = tab === 'log' ? logHtml(s) : matHtml(s);
    footEl.innerHTML = footHtml(s);
    el.dataset.status = s.status;
  }

  function logHtml(s: CnSite): string {
    if (!s.log.length) return `<p class="cn-note">${T('Журнал пуст: взносов ещё не было.', 'The log is empty: no deposits yet.')}</p>`;
    const t = (ms: number): string => new Date(ms).toLocaleTimeString(lang === 'ru' ? 'ru-RU' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return `<ol class="cn-log">${[...s.log].reverse().map((e) => `<li data-kind="${e.kind}"><time>${t(e.at)}</time> ${esc(logText(e))}</li>`).join('')}</ol>`;
  }

  function matHtml(s: CnSite): string {
    const stage = activeStage(s);
    let h = '';
    if (note) h += `<p class="cn-note ${note.kind}" role="status">${esc(note.text)}</p>`;
    if (s.status === 'cancelled') h += `<p class="cn-note warn">${T('Стройка отменена. Материалы, к которым у вас есть доступ, возвращены; остальное осталось в стройке.', 'The build is cancelled. Materials you may take back were returned; the rest stays on the site.')}</p>`;
    if (s.status === 'complete') h += `<p class="cn-note ok">${T('Все этапы построены.', 'All stages are built.')}</p>`;
    if (s.role === 'visitor') h += `<p class="cn-note warn">${T('Вы гость на этой стройке: можно смотреть, вносить материалы нельзя.', 'You are a visitor here: you can look, but not deposit materials.')}</p>`;
    if (!stage) return h;
    h += `<h3 class="cn-h">${T('Этап', 'Stage')}: ${esc(stageName(stage.id))}</h3>`;
    h += `<table class="cn-table"><thead><tr><th>${T('Материал', 'Material')}</th><th>${T('Нужно', 'Need')}</th><th>${T('Внесено', 'Delivered')}</th><th>${T('В резерве', 'Reserved')}</th><th>${T('Не хватает', 'Missing')}</th></tr></thead><tbody>`
      + stage.lines.map((l) => `<tr data-item="${l.itemId}"><td>${esc(itemName(l.itemId, lang))}</td><td>${fmtN(l.need, lang)}</td><td>${fmtN(l.delivered, lang)}</td><td>${fmtN(l.reserved, lang)}</td><td class="${lineMissing(l) ? 'miss' : 'okc'}">${fmtN(lineMissing(l), lang)}</td></tr>`).join('')
      + '</tbody></table>';
    if (s.role === 'visitor' || s.status !== 'building') return h;
    const plan = planDeposit(s, sources, use, source.reachM);
    h += `<div class="cn-plan" id="cnPlan"><b>${T('Предпросмотр взноса', 'Deposit preview')}</b>`;
    if (!plan.picks.length) h += `<p>${use.size ? T('Из выбранных источников ничего не подойдёт.', 'Nothing usable in the chosen sources.') : T('Выберите источники выше.', 'Choose sources above.')}</p>`;
    else h += `<ul>${plan.picks.map((p) => `<li>${fmtN(p.qty, lang)} × ${esc(itemName(p.itemId, lang))} ← ${esc(srcName(p.sourceId))}</li>`).join('')}</ul>`;
    const short = Object.entries(plan.short);
    if (short.length && plan.picks.length) h += `<p class="cn-warn">${T('Останется не хватать', 'Will still miss')}: ${short.map(([k, v]) => `${fmtN(v, lang)} × ${esc(itemName(k, lang))}`).join(', ')}. ${T('Взнос будет в резерве, этап закроется после остатка.', 'The deposit is held in reserve; the stage closes after the rest.')}</p>`;
    for (const k of plan.skipped) h += `<p class="cn-warn">${esc(srcName(k.sourceId))}: ${esc(whyText(k.why))}</p>`;
    h += '</div>';
    h += `<h3 class="cn-h">${T('Откуда взять', 'Take from')} <small>(${T('до', 'within')} ${source.reachM} ${T('м', 'm')})</small></h3><div class="cn-src">`;
    for (const x of sources) {
      const far = x.distM > source.reachM;
      const off = !x.authorized || far;
      const stock = stage.lines.filter((l) => lineMissing(l) > 0).map((l) => `${itemName(l.itemId, lang)} ${fmtN(x.stock[l.itemId] ?? 0, lang)}`).join(' · ');
      h += `<button class="cn-s" data-src="${x.id}" aria-pressed="${use.has(x.id)}" ${off ? 'aria-disabled="true"' : ''}><b>${esc(name(x.name))}</b><small>${x.distM} ${T('м', 'm')} · ${off ? esc(whyText(!x.authorized ? x.why : 'far')) : esc(stock || T('всё покрыто', 'all covered'))}</small></button>`;
    }
    h += '</div>';
    return h;
  }

  function footHtml(s: CnSite): string {
    if (confirmCancel) {
      const hasRes = s.reserves.reduce((n, r) => n + r.qty, 0) > 0;
      return `<span class="cn-confirm">${T('Отменить стройку?', 'Cancel this build?')} ${hasRes ? T('Резерв вернётся только в доступные вам источники; внесённое в законченные этапы не возвращается.', 'Reserves return only to sources you may use; material in finished stages does not come back.') : T('Внесённое в законченные этапы не возвращается.', 'Material in finished stages does not come back.')}</span><button data-act="cancel-no">${T('Нет', 'No')}</button><button class="danger" data-act="cancel-yes">${T('Да, отменить', 'Yes, cancel')}</button>`;
    }
    const plan = planDeposit(s, sources, use, source.reachM);
    const can = s.status === 'building' && s.role !== 'visitor';
    const cancelOk = (s.status === 'building' && s.role === 'owner') || (s.status === 'cancelled' && s.role !== 'visitor' && s.reserves.length > 0);
    return `<button data-act="deposit" class="primary" ${can && plan.picks.length && !busy ? '' : 'disabled'}>${busy ? T('Вносим…', 'Depositing…') : T('Внести материалы', 'Deposit materials')}</button><button data-act="auto" ${can && !busy ? '' : 'disabled'}>${T('Все источники', 'Use all sources')}</button><button data-act="cancel" ${cancelOk && !busy ? '' : 'disabled'}>${s.status === 'cancelled' ? T('Забрать своё', 'Take mine back') : T('Отменить стройку', 'Cancel build')}</button>`;
  }

  async function load(): Promise<void> {
    try {
      const list = await source.sites();
      loadError = false;
      sites = list;
      if (!siteId || !sites.some((s) => s.siteId === siteId)) siteId = sites[0]?.siteId ?? '';
      const s = site();
      sources = s ? await source.sources(s.siteId) : [];
      if (s && useInit !== s.siteId) {
        use.clear();
        for (const x of sources) if (x.authorized && x.distM <= source.reachM) use.add(x.id);
        useInit = s.siteId;
      }
    } catch {
      loadError = true;
    }
  }
  async function refresh(): Promise<void> {
    if (busy || destroyed) return;
    await load();
    if (!destroyed && !busy) render();
  }

  function apply(r: CnDepositResult | CnCancelResult): void {
    const i = sites.findIndex((s) => s.siteId === r.site.siteId);
    if (i >= 0) sites[i] = r.site;
  }

  async function deposit(): Promise<void> {
    const s = site();
    if (!s || busy) return;
    const plan = planDeposit(s, sources, use, source.reachM);
    if (!plan.picks.length) return;
    busy = true;
    note = null;
    render();
    const id = pending ?? newId();
    pending = id;
    try {
      const r = await source.deposit({ siteId: s.siteId, revision: s.revision, requestId: id, picks: plan.picks });
      pending = null;
      apply(r);
      if (r.ok) {
        const n = plan.picks.reduce((a, p) => a + p.qty, 0);
        note = { kind: 'ok', text: r.committed.length ? T(`Внесено ${fmtN(n, lang)}. Закрыт этап: ${r.committed.map(stageName).join(', ')}.`, `Deposited ${fmtN(n, lang)}. Stage done: ${r.committed.map(stageName).join(', ')}.`) : T(`Внесено ${fmtN(n, lang)} в резерв этапа.`, `Deposited ${fmtN(n, lang)} into the stage reserve.`) };
      } else {
        const why = (r as { reason: CnFail }).reason;
        note = { kind: why === 'stale' ? 'warn' : 'err', text: failText(why) };
      }
    } catch {
      note = { kind: 'err', text: T('Нет связи. Повторное нажатие не задвоит взнос: запрос помечен.', 'No connection. Pressing again will not double the deposit: the request is tagged.') };
    }
    busy = false;
    await load();
    render();
  }

  async function cancel(): Promise<void> {
    const s = site();
    if (!s || busy) return;
    busy = true;
    confirmCancel = false;
    note = null;
    render();
    try {
      const r = await source.cancel(s.siteId, s.revision, newId());
      apply(r);
      if (r.ok) {
        const back = r.refunds.reduce((a, x) => a + x.qty, 0);
        const held = r.held.reduce((a, x) => a + x.qty, 0);
        note = { kind: held ? 'warn' : 'ok', text: T(`Возвращено ${fmtN(back, lang)}${held ? `, осталось в стройке ${fmtN(held, lang)} (нет доступа к источнику)` : ''}.`, `Returned ${fmtN(back, lang)}${held ? `, ${fmtN(held, lang)} stays on the site (no access to the source)` : ''}.`) };
      } else note = { kind: 'err', text: failText((r as { reason: CnFail }).reason) };
    } catch {
      note = { kind: 'err', text: T('Нет связи, отмена не выполнена.', 'No connection, nothing was cancelled.') };
    }
    busy = false;
    await load();
    render();
  }

  el.addEventListener('click', (ev) => {
    const t = (ev.target as HTMLElement).closest<HTMLElement>('[data-site],[data-tab],[data-src],[data-act]');
    if (!t || (t as HTMLButtonElement).disabled) return;
    if (t.dataset.site) {
      siteId = t.dataset.site;
      useInit = '';
      note = null;
      confirmCancel = false;
      void load().then(render);
    } else if (t.dataset.tab) {
      tab = t.dataset.tab as 'mat' | 'log';
      render();
    } else if (t.dataset.src) {
      if (t.getAttribute('aria-disabled') === 'true') return;
      if (use.has(t.dataset.src)) use.delete(t.dataset.src);
      else use.add(t.dataset.src);
      render();
    } else if (t.dataset.act === 'refresh') void refresh();
    else if (t.dataset.act === 'deposit') void deposit();
    else if (t.dataset.act === 'auto') {
      use.clear();
      for (const x of sources) if (x.authorized && x.distM <= source.reachM) use.add(x.id);
      render();
    } else if (t.dataset.act === 'cancel') {
      confirmCancel = true;
      render();
    } else if (t.dataset.act === 'cancel-no') {
      confirmCancel = false;
      render();
    } else if (t.dataset.act === 'cancel-yes') void cancel();
  });
  const onStorage = (e: StorageEvent): void => {
    if (e.key && e.key.startsWith('tf-g04')) void refresh();
  };
  window.addEventListener('storage', onStorage);
  if (opts.pollMs) timer = window.setInterval(() => void refresh(), opts.pollMs);
  void now;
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
      window.removeEventListener('storage', onStorage);
      el.remove();
    },
    state: () => ({ siteId, tab, use: [...use], busy }),
  };
}
