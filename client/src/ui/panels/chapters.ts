/**
 * T-22: a "Chapters" tab inside the existing journal panel (Diary | Chapters). The diary (Iva's pages, museum) stays the
 * hud's own markup; this module only adds the tab bar and the chapter list to `#panel` while `panel === 'journal'`.
 */
import { artIcon } from '../../render/gfx/ui-art-icons.ts'; // ==== LEAD ==== ChatGPT quest marks
import type { Game } from '@shared/types.ts';
import { chapterRows, type ObjectiveCtx } from './q1-data.ts';
import { questLog, type LogEntry } from './quest-log-data.ts';
import { recapList } from '../story-skip.ts';
import { L, esc, loc, nameOf } from './text.ts';
import { trophyCount, trophySlots } from './trophies-data.ts';
import { assetUrl } from '../art';

export interface ChaptersUi {
  update(game: Game): void;
}

let wantQuests = false;
/** LEAD Q-C: the quest tracker pin opens the journal straight on the Quests tab. */
export function wantQuestsTab(): void { wantQuests = true; }

export function mountChapters(panelEl: HTMLElement): ChaptersUi {
  let tab: 'diary' | 'chapters' | 'trophies' = 'diary';
  let sig = '';

  function ensureTabs(scroll: HTMLElement): HTMLElement {
    let bar = scroll.querySelector(':scope > #q1-tabs') as HTMLElement | null;
    if (bar) return bar;
    sig = '';
    bar = document.createElement('div');
    bar.id = 'q1-tabs';
    bar.className = 'q1-tabs';
    bar.innerHTML = `<button type="button" data-q1tab="diary"></button><button type="button" data-q1tab="chapters"></button><button type="button" data-q1tab="trophies"></button>`;
    bar.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('[data-q1tab]') as HTMLElement | null;
      if (!b) return;
      tab = b.dataset.q1tab as typeof tab;
      sig = '';
    });
    scroll.prepend(bar);
    const list = document.createElement('div');
    list.id = 'q1-chapters';
    list.className = 'q1-chapters';
    bar.after(list);
    const shelf = document.createElement('div');
    shelf.id = 'q1-trophies';
    shelf.className = 'q1-trophies';
    shelf.hidden = true;
    list.after(shelf);
    return bar;
  }

  return {
    update(game) {
      if (game.state.panel !== 'journal') {
        sig = '';
        return;
      }
      const scroll = panelEl.querySelector('.pn-scroll') as HTMLElement | null;
      if (!scroll) return;
      const bar = ensureTabs(scroll);
      if (wantQuests) { wantQuests = false; tab = 'chapters'; sig = ''; }
      const list = scroll.querySelector('#q1-chapters') as HTMLElement;
      const l = loc();
      const rows = chapterRows(game.state);
      const ctx: ObjectiveCtx = {
        loc: l,
        nameOf,
        villageName: (id) => game.state.villages.find((v) => v.id === id)?.name[l] ?? id,
      };
      const slots = trophySlots(game.state);
      const next = `${tab}|${l}|${rows.map((r) => `${r.id}:${r.state}:${r.stepNo}`).join(',')}|${recapList().length}|${slots.map((s) => (s.filled ? 1 : 0)).join('')}`;
      if (next === sig) return;
      sig = next;
      const [bDiary, bCh, bTr] = Array.from(bar.children) as HTMLElement[];
      const shelf = scroll.querySelector('#q1-trophies') as HTMLElement;
      const tc = trophyCount(slots);
      bTr!.textContent = `${L('Трофеи', 'Trophies')} ${tc.got}/${tc.all}`;
      bTr!.classList.toggle('on', tab === 'trophies');
      shelf.hidden = tab !== 'trophies';
      bDiary!.textContent = L('Дневник', 'Diary');
      bCh!.textContent = L('Квесты', 'Quests');
      bDiary!.classList.toggle('on', tab === 'diary');
      bCh!.classList.toggle('on', tab === 'chapters');
      for (const k of Array.from(scroll.children) as HTMLElement[]) {
        if (k === bar || k === list || k === shelf) continue;
        k.style.display = tab === 'diary' ? '' : 'none';
      }
      list.hidden = tab !== 'chapters';
      if (tab === 'trophies') {
        void import('../../g6/museum.ts')
          .then((m) => {
            m.bindMuseum(shelf, (p) => assetUrl(p), l);
            m.renderMuseum(slots);
            shelf.dataset.ready = '1';
          })
          .catch(() => {
            shelf.textContent = L('Трофеи пока недоступны', 'Trophies unavailable');
          });
      }
      if (tab !== 'chapters') return;
      const log = questLog(game.state, ctx);
      const head = (e: LogEntry) => (e.kind === 'side' ? L('Доп.', 'Side') : e.chapter === 0 ? L('Пролог', 'Prologue') : `${L('Глава', 'Chapter')} ${e.chapter}`);
      const rew = (e: LogEntry) => {
        const bits = [e.reward.coins ? `${e.reward.coins} ${L('монет', 'coins')}` : '', ...e.reward.items.map(([id, n]) => `${nameOf(id)}${n > 1 ? ' ×' + n : ''}`)].filter(Boolean);
        return bits.length ? `<div class="ql-rew">🎁 ${esc(bits.join(' · '))}</div>` : '';
      };
      const card = (e: LogEntry) => `<div class="q1-ch active ql-card" data-quest="${e.id}"><span class="q1-ch-ico">${artIcon(e.kind === 'side' ? 'side' : 'main', 20) /* ==== LEAD ==== ChatGPT ui-art-icons: main / side quest mark */}</span><div class="ql-body">
        <b>${head(e)} · ${esc(e.title)} <em>${e.no}/${e.of}</em></b>
        <div class="ql-now">${L('Сейчас', 'Now')}: ${esc(e.now)}</div>
        ${e.why ? `<div class="ql-why">${esc(e.why)}</div>` : ''}
        <ul class="ql-steps">${e.steps.map((st) => `<li class="${st.state}">${st.state === 'done' ? '✓' : st.state === 'now' ? '▶' : '○'} ${esc(st.text)}</li>`).join('')}</ul>
        ${rew(e)}
        ${e.target ? `<button type="button" class="ql-map" data-ql-map="${e.id}">📍 ${L('Показать на карте', 'Show on map')}</button>` : ''}
      </div></div>`;
      const doneRow = (e: LogEntry) => `<div class="q1-ch done" data-quest="${e.id}"><span class="q1-ch-ico">${artIcon('done', 20) /* ==== LEAD ==== */}</span><div><b>${head(e)} · ${esc(e.title)}</b><small>${L('пройдено', 'done')}</small></div></div>`;
      const recap = recapList();
      list.innerHTML = `${log.active.map(card).join('') || `<p class="muted">${L('Сейчас нет открытых квестов', 'No open quests right now')}</p>`}
        ${log.ahead ? `<p class="ql-ahead">${L('Впереди ещё', 'More ahead')}: ${log.ahead}</p>` : ''}
        ${log.done.length ? `<details class="ql-done"><summary>${L('Пройдено', 'Done')} (${log.done.length})</summary>${log.done.map(doneRow).join('')}</details>` : ''}
        ${recap.length ? `<details class="ql-recap"><summary>${artIcon('recap', 16)} ${L('Что было раньше', 'Story so far')} (${recap.length})</summary>${recap.slice(-30).reverse().map((r) => `<p><b>${esc(r.who)}</b> ${esc(r.text)}</p>`).join('')}</details>` : ''}`;
      list.querySelectorAll('[data-ql-map]').forEach((b) => b.addEventListener('click', () => game.command({ type: 'openPanel', panel: 'craftmap' })));
    },
  };
}
