/**
 * G13: sawmill site panel from ITEMS jobView (E08/E09). Chip when near a village market;
 * queue / ETA / crew / Start / Cancel / Claim. Commands go through shared production via ItemsCommand.
 */
import type { Game } from '@shared/types.ts';
import { jobQuote, jobView, sitesOf } from '@shared/production.ts';
import { plainTotal } from '@shared/inventory.ts'; // I-E7
import { gi } from '../gicon';
import { L, esc, localToast, nameOf, txId } from './text.ts';
import { shiftHtml, shiftSig } from './shift-ui.ts'; // ==== LEAD ==== G-5c

export interface SawmillUi {
  update(game: Game): void;
}

function nearestSawmill(g: Game): string | null {
  const pid = g.state.activeId;
  let best: string | null = null;
  for (const site of sitesOf(g.state)) {
    if (!site.startsWith('sawmill:')) continue;
    const v = jobView(g.state, pid, site);
    if (v.site?.near) best = site;
  }
  return best;
}

export function mountSawmillUi(root: HTMLElement, getGame: () => Game): SawmillUi {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-sawmill-chip';
  chip.className = 'tf-site-chip';
  chip.hidden = true;
  const sheet = document.createElement('div');
  sheet.id = 'tf-sawmill';
  sheet.className = 'tf-site';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  root.append(chip, sheet);

  let openSite: string | null = null;
  let units = 3;
  let sig = '';
  let repairing = false;
  let repairCond = -1;
  let repairTimer: ReturnType<typeof setTimeout> | undefined;

  function clearRepairing(): void {
    repairing = false;
    if (repairTimer !== undefined) clearTimeout(repairTimer);
    repairTimer = undefined;
  }

  function close(): void {
    clearRepairing();
    openSite = null;
    sheet.hidden = true;
    sig = '';
  }

  chip.addEventListener('click', () => {
    const g = getGame();
    const site = nearestSawmill(g);
    if (!site) return;
    openSite = site;
    sheet.hidden = false;
    sig = '';
    render(g);
  });

  sheet.addEventListener('click', (ev) => {
    const el = (ev.target as HTMLElement).closest('[data-sm]') as HTMLElement | null;
    if (!el || !openSite) return;
    const g = getGame();
    const act = el.dataset.sm!;
    if (act === 'x') return close();
    if (act === 'u') {
      units = Math.max(1, Math.min(50, Number(el.dataset.n) || units));
      sig = '';
      return render(g);
    }
    if (act === 'start') {
      const q = jobQuote(g.state, openSite, units);
      const r = g.command({
        type: 'jobStart',
        site: openSite,
        units,
        quote: { wage: q.wage, n: q.out.n },
        txId: txId(g.state.activeId),
      });
      if (!r) {
        const why =
          q.reason === 'far'
            ? L('Подойди ближе к пилораме', 'Get closer to the sawmill')
            : q.reason === 'limit'
              ? L('Слишком много твоих заказов', 'Too many of your jobs here')
              : q.reason === 'need'
                ? L('Нужны дерево и монеты по смете', 'Need wood and coins for the quote')
                : L('Не удалось запустить пилораму', 'Could not start the sawmill job');
        localToast(why);
      }
      sig = '';
      return render(g);
    }
    if (act === 'shift') {
      g.command({ type: 'jobShift', site: openSite, on: !shiftSig(g, openSite).startsWith('true') } as never); // ==== LEAD ==== G-5c
      sig = '';
      return render(g);
    }
    if (act === 'fix') {
      // I-E7: repair the sawmill's tools with own wood + scrap
      if (repairing) return; // double-tap guard
      repairing = true;
      repairCond = jobView(g.state, g.state.activeId, openSite).tools.cond;
      repairTimer = setTimeout(() => {
        repairTimer = undefined;
        repairing = false;
        sig = '';
        if (openSite) render(getGame());
      }, 1500);
      g.command({ type: 'siteRepair', site: openSite, txId: txId(g.state.activeId) } as never);
      sig = '';
      return render(g);
    }
    if (act === 'claim') {
      g.command({ type: 'jobClaim', site: openSite, txId: txId(g.state.activeId) });
      sig = '';
      return render(g);
    }
    if (act === 'cancel') {
      const id = el.dataset.id!;
      g.command({ type: 'jobCancel', id, txId: txId(g.state.activeId) });
      sig = '';
      return render(g);
    }
  });

  function render(g: Game): void {
    if (!openSite) return;
    const view = jobView(g.state, g.state.activeId, openSite);
    const site = view.site;
    if (!site || !site.near) return close();
    const wood = g.state.inventory.filter((r) => r.id === 'wood' && r.uid === undefined && r.g === undefined && r.dur === undefined).reduce((a, r) => a + r.qty, 0);
    const boxN = Object.values(view.box).reduce((a, n) => a + n, 0);
    const tl = view.tools;
    const fixCost = Object.entries(tl.repair);
    if (repairing && tl.cond !== repairCond) clearRepairing();
    const haveAll = fixCost.every(([k, n]) => plainTotal(g.state.inventory, k as never) >= n);
    const missing = fixCost
      .map(([k, n]) => [k, n - plainTotal(g.state.inventory, k as never)] as const)
      .filter(([, m]) => m > 0);
    const q = jobQuote(g.state, openSite, units);
    const next = [
      openSite,
      units,
      wood,
      site.stored,
      boxN,
      q.ok,
      q.reason ?? '',
      q.wage,
      q.out.n,
      q.eta,
      q.crew,
      view.jobs.map((j) => `${j.id}:${j.state}:${j.done}/${j.units}:${j.eta}`).join(','),
      view.crew.map((c) => c.id + c.profession).join(','),
      shiftSig(g, openSite),
      tl.cond,
      tl.mul,
      haveAll,
      repairing,
      missing.map(([k, m]) => k + m).join(','),
      L('x', 'x'),
    ].join('|');
    if (next === sig) return;
    sig = next;
    const why =
      q.reason === 'far'
        ? L('далеко', 'too far')
        : q.reason === 'need'
          ? L('нужны ресурсы', 'need resources')
          : q.reason === 'limit'
            ? L('лимит заказов', 'job limit')
            : q.reason === 'bad'
              ? L('нельзя', 'not allowed')
              : '';
    const quoteLine = `${gi('wood')} −${q.inputs.wood ?? units} · ${L('монеты', 'coins')} −${q.wage} · ${gi(q.out.item || 'plank')} +${q.out.n} · ETA ~${q.eta}s${
      q.crew === 0 ? ` · ${L('ждёт бригаду', 'waits for crew')}` : ''
    }${why ? ` · ${why}` : ''}`;
    const crew =
      view.crew.length === 0
        ? `<p class="tf-site-note">${L('Ждём работников деревни…', 'Waiting for village workers…')}</p>`
        : `<ul class="tf-site-crew">${view.crew
            .map((c) => `<li>${esc(c.profession)} <small>×${c.speed}</small></li>`)
            .join('')}</ul>`;
    const toolsLine = `<p class="tf-site-tools${tl.cond < 60 ? ' worn' : ''}" data-sm-tools="${tl.cond}">🛠 ${L('Инструмент', 'Tools')} ${tl.cond}%${
      tl.mul <= 0
        ? ` · ${L('остановлено', 'stopped')}`
        : tl.mul < 1
          ? ` · ${L('скорость', 'speed')} ×${tl.mul.toFixed(2).replace(/0$/, '')}`
          : ` · ${L('полная скорость', 'full speed')}`
    }${
      fixCost.length
        ? ` <button type="button" data-sm="fix" ${haveAll && !repairing ? '' : 'disabled'}>🔧 ${
            haveAll
              ? `${L('Починить', 'Repair')}: ${fixCost.map(([k, n]) => `${gi(k)} ${n}`).join(' ')}`
              : `${L('нужно', 'need')}: ${missing.map(([k, m]) => `${gi(k)} ${m}`).join(' ')}`
          }</button>`
        : ''
    }</p>`;
    const jobs =
      view.jobs.length === 0
        ? `<p class="tf-site-muted">${L('Очереди нет', 'No jobs in queue')}</p>`
        : view.jobs
            .map((j) => {
              const st =
                j.state === 'idle'
                  ? L('ждёт людей', 'waiting for crew')
                  : j.state === 'blocked'
                    ? L('склад полон', 'storage full')
                    : j.state === 'queued'
                      ? L('в очереди', 'queued')
                      : L('пилит', 'sawing');
              const mine = j.mine ? '' : ` · ${L('чужой', 'other')}`;
              const cancel = j.mine
                ? `<button type="button" data-sm="cancel" data-id="${esc(j.id)}">${L('Отмена', 'Cancel')}</button>`
                : '';
              return `<div class="tf-site-job" data-job="${esc(j.id)}">
                <b>${j.done}/${j.units}</b> <span>${st}${mine}</span>
                <em>ETA ${j.eta}s</em>${cancel}
              </div>`;
            })
            .join('');
    const boxRows = Object.entries(view.box)
      .map(([id, n]) => `${gi(id)} ${esc(nameOf(id))} ×${n}`)
      .join(' · ');
    sheet.innerHTML = `
      <div class="tf-site-head">
        <h3>🪚 ${L('Пилорама', 'Sawmill')}</h3>
        <span>${L('Склад', 'Storage')} ${site.stored}/${site.outCap}</span>
        <button type="button" class="tf-site-x" data-sm="x" aria-label="close">✕</button>
      </div>
      <div class="tf-site-scroll">
        <p class="tf-site-muted">${L('1 дерево → 2 доски', '1 wood → 2 planks')} · ${L('плата', 'wage')} ${site.wagePerUnit}</p>
        <h4>${L('Бригада', 'Crew')}</h4>
        ${crew}
        ${shiftHtml(g, openSite, 'data-sm')}
        ${toolsLine}
        <h4>${L('Очередь', 'Queue')}</h4>
        ${jobs}
        <h4>${L('Ваш ящик', 'Your box')}</h4>
        <p>${boxRows || L('пусто', 'empty')}</p>
      </div>
      <div class="tf-site-foot">
        <div class="tf-site-units">
          ${[1, 3, 10].map((n) => `<button type="button" class="${units === n ? 'on' : ''}" data-sm="u" data-n="${n}">${n}</button>`).join('')}
          <span>${L('в сумке', 'in bag')} ${wood} ${gi('wood')}</span>
        </div>
        <p class="tf-site-muted" data-sm-quote="1">${quoteLine}</p>
        <button type="button" class="tf-site-go" data-sm="start" ${q.ok ? '' : 'disabled'} title="${esc(why)}">${L('Запустить', 'Start')} ×${units}</button>
        <button type="button" class="tf-site-go claim" data-sm="claim" ${boxN <= 0 ? 'disabled' : ''}>${L('Забрать', 'Claim')}</button>
      </div>`;
  }

  return {
    update(g) {
      const near = nearestSawmill(g);
      chip.textContent = L('Пилорама', 'Sawmill');
      chip.hidden = !(near && sheet.hidden);
      if (!sheet.hidden) {
        if (!openSite || !jobView(g.state, g.state.activeId, openSite).site?.near) close();
        else render(g);
      }
    },
  };
}
