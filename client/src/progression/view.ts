/**
 * G06 progression panel. Pure DOM over a `ProgressionSource` (dto.ts). Left: hero level and exact XP. Centre: six paths x five
 * milestones (four real, two explicitly planned). Right: the selected node, current -> next actual effect, prerequisites and a
 * Learn button. What the panel shows before pressing Learn is a preview; only the source's answer changes the state.
 */
import './progression.css';
import type { Lang, PrLearnFail, PrState, ProgressionSource } from './dto.ts';
import { PATHS, STAGES, aggregateLog, curveRows, fmtN, fmtPct, fmtStat, nodeInfo, pathOf, pointsInfo, summaryOf, xpView, type NodeInfo, type PathId } from './derive.ts';

export interface ProgressionOptions {
  lang: Lang;
  badge?: string;
  pollMs?: number;
  level?: never;
}
export interface ProgressionHandle {
  refresh(): Promise<void>;
  setLang(l: Lang): void;
  destroy(): void;
  state(): { sel: { path: PathId; stage: number }; busy: boolean; advanced: boolean; revision: number };
}

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
let seq = 0;
const newId = (): string => `l${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function mountProgression(root: HTMLElement, source: ProgressionSource, opts: ProgressionOptions): ProgressionHandle {
  let lang = opts.lang;
  const T = (ru: string, en: string): string => (lang === 'ru' ? ru : en);
  let st: PrState | null = null;
  let sel: { path: PathId; stage: number } = { path: 'builder', stage: 2 };
  let busy = false;
  let advanced = false;
  let loadError = false;
  let note: { kind: 'ok' | 'warn' | 'err'; text: string } | null = null;
  let pending: { id: string; sig: string } | null = null;
  let timer = 0;
  let destroyed = false;

  const el = document.createElement('div');
  el.className = 'pr';
  el.setAttribute('role', 'dialog');
  root.append(el);

  const failText = (r: PrLearnFail): string =>
    ({
      stale: T('Данные устарели — обновлено, проверьте и нажмите ещё раз', 'Data was out of date — refreshed, check and press again'),
      no_points: T('Нет свободных очков', 'No free training point'),
      bad_rank: T('Нужно учить ступени по порядку', 'Ranks are learned in order'),
      maxed: T('Путь уже пройден до конца', 'This path is already complete'),
      unknown_branch: T('Такого пути нет', 'No such path'),
    })[r];
  const statusText = (n: NodeInfo): string =>
    ({ learned: T('изучено', 'learned'), next: T('следующая ступень', 'next rank'), locked: T('закрыто', 'locked'), planned: T('запланировано', 'planned') })[n.status];

  function heroHtml(s: PrState): string {
    const x = xpView(s.level, s.xp);
    const pts = pointsInfo(s);
    const nx = x.next;
    const lv = fmtN(s.level, lang);
    const ptsHtml = pts.allLearned
      ? `<div class="pr-pts done">${T('Все пути пройдены. Дальше — только мастерство уровня.', 'All paths learned. From here on, level mastery only.')}</div>`
      : pts.free > 0
        ? `<div class="pr-pts has"><b>${pts.free}</b> ${T('свободных очков обучения', 'free training points')}</div>`
        : `<div class="pr-pts">${T('Свободных очков нет. Следующее — на уровне', 'No free points. Next one at level')} <b>${fmtN(pts.nextAtLevel!, lang)}</b></div>`;
    const log = aggregateLog(s.log)
      .map((l) => `<li><b>+${fmtN(l.xp, lang)} XP</b> · ${esc(l.src[lang])}${l.n > 1 ? ` ×${l.n}` : ''}</li>`)
      .join('');
    return `<div class="pr-medal"><div class="pr-lv ${lv.length > 4 ? 'long' : ''}" aria-label="${T('Уровень', 'Level')} ${lv}"><small>${T('Уровень', 'Level')}</small><b>${lv}</b></div>
      <div class="pr-xp"><div class="pr-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${x.need}" aria-valuenow="${x.xp}"><i style="width:${(x.pct * 100).toFixed(1)}%"></i></div>
      <span id="prXp">${fmtN(x.xp, lang)} / ${fmtN(x.need, lang)} XP</span><small>${T('до следующего', 'to next')}: ${fmtN(x.remaining, lang)}</small></div></div>
      <div class="pr-next"><b>${T('Следующий уровень', 'Next level')}</b>: +${fmtStat(nx.maxHp, lang)} ❤️ · +${fmtStat(nx.maxStamina, lang)} ⚡ · +${fmtStat(nx.maxLp, lang)} LP${nx.bagSlots ? ` · +${nx.bagSlots} ${T('мест', 'slots')}` : ''}</div>
      ${ptsHtml}
      <div class="pr-log"><b>${T('Откуда опыт', 'XP sources')}</b>${log ? `<ul>${log}</ul>` : `<p>${T('Пока пусто', 'Nothing yet')}</p>`}</div>`;
  }

  function pathsHtml(s: PrState): string {
    const rows = PATHS.map((p) => {
      const pips = STAGES.map((stg, i) => {
        const n = nodeInfo(s, p.id, i + 1);
        const on = sel.path === p.id && sel.stage === i + 1;
        const mark = n.status === 'learned' ? '✓' : n.status === 'next' ? '＋' : n.status === 'planned' ? '?' : String(i + 1);
        return `<button class="pr-pip ${n.status}" data-path="${p.id}" data-stage="${i + 1}" aria-pressed="${on}" aria-label="${esc(p.name[lang])}: ${esc(stg[lang])}, ${statusText(n)}">${mark}</button>`;
      }).join('');
      const have = p.real ? (s.ranks[s.viewerId]?.[p.id as 'builder'] ?? 0) : 0;
      return `<div class="pr-path ${p.real ? '' : 'planned'} p-${p.id}"><div class="pr-pn"><span class="pr-gl" aria-hidden="true">${p.glyph}</span><span><b>${esc(p.name[lang])}</b><small>${p.real ? `${have}/5` : T('план', 'planned')}</small></span></div><div class="pr-pips">${pips}</div></div>`;
    }).join('');
    return rows;
  }

  function nodeHtml(s: PrState): string {
    const n = nodeInfo(s, sel.path, sel.stage);
    const p = n.path;
    const stg = STAGES[sel.stage - 1]![lang];
    const head = `<div class="pr-nh"><span class="pr-gl" aria-hidden="true">${p.glyph}</span><div><b>${esc(p.name[lang])} · ${esc(stg)}</b><span class="pr-tag ${n.status}">${statusText(n)}</span></div></div>`;
    if (n.status === 'planned') {
      return `${head}<p class="pr-plan">${T('Это направление пока только в плане: на сервере для него нет механики, поэтому учить здесь нечего и очки на него не тратятся.', 'This path is only planned: the server has no mechanic for it yet, so there is nothing to learn and no point can be spent on it.')}</p><p class="pr-blurb">${esc(p.blurb[lang])}</p>`;
    }
    const rows = n.rows
      .map((r) => {
        const learned = n.status === 'learned';
        const cmp = learned ? `<b>${fmtPct(r.now)}</b>` : r.coveredBy ? `<b>${fmtPct(r.now)}</b>` : `${fmtPct(r.now)} → <b>${fmtPct(r.at)}</b>`;
        const cov = r.coveredBy && !learned ? `<em>${T('без изменений: ступень уже у', 'no change: this rank is already held by')} ${esc(s.names[r.coveredBy]?.[lang] ?? r.coveredBy)}</em>` : '';
        return `<li><span>${esc(r.label[lang])}</span><span class="pr-v">${cmp}</span><span class="pr-sc ${r.scope}">${r.scope === 'own' ? T('только вы', 'you only') : T('вся семья', 'whole family')}</span>${cov}</li>`;
      })
      .join('');
    const pts = pointsInfo(s);
    const reqRank = n.needsRank ? `<li class="${n.rankMet ? 'met' : 'unmet'}">${n.rankMet ? '✓' : '✗'} ${T(`Ступень ${n.needsRank} этого пути`, `Rank ${n.needsRank} of this path`)}</li>` : '';
    const reqPt = `<li class="${n.pointMet ? 'met' : 'unmet'}">${n.pointMet ? '✓' : '✗'} ${T('1 очко обучения', '1 training point')} (${T('свободно', 'free')}: ${pts.free})</li>`;
    const label = n.status === 'learned' ? T('Изучено', 'Learned') : n.status === 'next' ? T('Изучить', 'Learn') : T('Сначала предыдущая ступень', 'Learn the previous rank first');
    const disabled = !n.canLearn || busy;
    return `${head}<div class="pr-prev">${n.status === 'learned' ? T('Действует сейчас', 'Active now') : T('Предпросмотр — пока не подтверждено сервером', 'Preview — not confirmed by the server yet')}</div>
      <ul class="pr-rows">${rows}</ul>
      ${n.status === 'learned' ? '' : `<ul class="pr-req">${reqRank}${reqPt}</ul>`}
      <button class="primary" id="prLearn" ${disabled ? 'disabled' : ''}>${busy ? T('Отправляю…', 'Sending…') : label}</button>`;
  }

  function advancedHtml(s: PrState): string {
    const lv = Array.from(new Set([1, 5, 30, 150, 1000, s.level])).sort((a, b) => a - b);
    const rows = curveRows(lv)
      .map((r) => `<tr class="${r.level === s.level ? 'cur' : ''}"><th>${fmtN(r.level, lang)}</th><td>${fmtStat(r.maxHp, lang)}</td><td>${fmtStat(r.maxStamina, lang)}</td><td>${fmtStat(r.maxLp, lang)}</td><td>${r.bagSlots}</td><td>×${fmtStat(r.gatherSpeed, lang)}</td><td>×${fmtStat(r.gatherYield, lang)}</td></tr>`)
      .join('');
    return `<div class="pr-adv"><b>${T('Кривая силы уровня (реальная формула)', 'Level power curve (the real formula)')}</b>
      <table><thead><tr><th>${T('Ур.', 'Lvl')}</th><th>❤️</th><th>⚡</th><th>LP</th><th>${T('Мест', 'Slots')}</th><th>${T('Сбор', 'Gather')}</th><th>${T('Выход', 'Yield')}</th></tr></thead><tbody>${rows}</tbody></table>
      <p>${T('Сила растёт всё медленнее и никогда не упирается в потолок уровня. Следующий уровень после 150 даёт доли пункта, а не +10.', 'Power keeps growing ever more slowly and there is no level ceiling. Past 150 a level adds fractions of a point, not +10.')}</p>
      <p class="pr-pvp">${T('PvP-множители (здоровье ×' + fmtStat(curveRows([s.level])[0]!.pvpHp, lang) + ', урон ×' + fmtStat(curveRows([s.level])[0]!.pvpDamage, lang) + ') — только предложение, в бою не подключены.', 'PvP factors (health ×' + fmtStat(curveRows([s.level])[0]!.pvpHp, lang) + ', damage ×' + fmtStat(curveRows([s.level])[0]!.pvpDamage, lang) + ') are a proposal only and not wired into combat.')}</p></div>`;
  }

  function render(): void {
    if (!st) {
      el.innerHTML = `<header class="pr-head"><div class="pr-title"><b>${T('Развитие', 'Progression')}</b>${opts.badge ? `<span class="pr-badge" id="prBadge">${esc(opts.badge)}</span>` : ''}</div></header><div class="pr-empty">${loadError ? T('Не удалось загрузить развитие.', 'Could not load progression.') : T('Загрузка…', 'Loading…')}</div>`;
      return;
    }
    const keepScroll = el.querySelector('.pr-side')?.scrollTop ?? 0;
    el.innerHTML = `<header class="pr-head"><div class="pr-title"><b>${T('Развитие', 'Progression')}</b>${opts.badge ? `<span class="pr-badge" id="prBadge">${esc(opts.badge)}</span>` : ''}</div>
      <span class="pr-who">${esc(st.names[st.viewerId]?.[lang] ?? st.viewerId)}</span>
      <button data-act="adv" id="prAdv" aria-pressed="${advanced}">${T('Подробно', 'Advanced')}</button><button class="pr-icon" data-act="refresh" aria-label="${T('Обновить', 'Refresh')}">⟳</button></header>
      ${note ? `<div class="pr-note ${note.kind}" role="status">${esc(note.text)}</div>` : ''}
      <div class="pr-body"><aside class="pr-hero">${heroHtml(st)}</aside>
      <section class="pr-mid">${advanced ? advancedHtml(st) : pathsHtml(st)}</section>
      <aside class="pr-side">${nodeHtml(st)}</aside></div>
      <footer class="pr-sum" id="prSum">${esc(summaryOf(st, lang))}</footer>`;
    (el.querySelector('.pr-side') as HTMLElement).scrollTop = keepScroll;
  }

  async function refresh(): Promise<void> {
    try {
      st = await source.read();
      loadError = false;
    } catch {
      loadError = !st;
      if (st) note = { kind: 'warn', text: T('Нет связи: показаны последние данные', 'No connection: showing the last data') };
    }
    if (!destroyed) render();
  }

  async function learn(): Promise<void> {
    if (!st || busy) return;
    const n = nodeInfo(st, sel.path, sel.stage);
    if (!n.canLearn) return;
    const req = { branch: sel.path as 'builder', toRank: sel.stage, revision: st.revision };
    const sig = `${req.branch}|${req.toRank}|${req.revision}`;
    if (!pending || pending.sig !== sig) pending = { id: newId(), sig };
    busy = true;
    note = null;
    render();
    try {
      const r = await source.learn({ ...req, requestId: pending.id });
      pending = null;
      st = r.state;
      if (r.ok) {
        note = { kind: 'ok', text: T(`Подтверждено сервером: ${pathOf(sel.path).name.ru}, ступень ${sel.stage}`, `Confirmed by the server: ${pathOf(sel.path).name.en}, rank ${sel.stage}`) };
        const cur = st.ranks[st.viewerId]?.[sel.path as 'builder'] ?? 0;
        if (sel.stage < 5 && cur === sel.stage) sel = { path: sel.path, stage: sel.stage + 1 };
      } else note = { kind: 'err', text: failText((r as { reason: PrLearnFail }).reason) };
    } catch {
      note = { kind: 'warn', text: T('Связь потеряна. Нажмите ещё раз — запрос не применится дважды.', 'Connection lost. Press again — the request will not be applied twice.') };
    }
    busy = false;
    render();
  }

  el.addEventListener('click', (ev) => {
    const t = (ev.target as HTMLElement).closest<HTMLElement>('[data-path],[data-act],#prLearn');
    if (!t) return;
    if (t.id === 'prLearn') void learn();
    else if (t.dataset.path) {
      sel = { path: t.dataset.path as PathId, stage: Number(t.dataset.stage) };
      advanced = false;
      render();
    } else if (t.dataset.act === 'adv') {
      advanced = !advanced;
      render();
    } else if (t.dataset.act === 'refresh') void refresh();
  });

  if (opts.pollMs) timer = window.setInterval(() => { if (!busy) void refresh(); }, opts.pollMs);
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
    state: () => ({ sel, busy, advanced, revision: st?.revision ?? 0 }),
  };
}
