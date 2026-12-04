/**
 * T-22: a "Chapters" tab inside the existing journal panel (Diary | Chapters). The diary (Iva's pages, museum) stays the
 * hud's own markup; this module only adds the tab bar and the chapter list to `#panel` while `panel === 'journal'`.
 */
import type { Game } from '@shared/types.ts';
import { chapterRows, stepText, titleOf, type ObjectiveCtx } from './q1-data.ts';
import { L, esc, loc, nameOf } from './text.ts';
import { trophyCount, trophySlots } from './trophies-data.ts';
import { assetUrl } from '../art';

export interface ChaptersUi {
  update(game: Game): void;
}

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
      const list = scroll.querySelector('#q1-chapters') as HTMLElement;
      const l = loc();
      const rows = chapterRows(game.state);
      const ctx: ObjectiveCtx = {
        loc: l,
        nameOf,
        villageName: (id) => game.state.villages.find((v) => v.id === id)?.name[l] ?? id,
      };
      const slots = trophySlots(game.state);
      const next = `${tab}|${l}|${rows.map((r) => `${r.id}:${r.state}:${r.stepNo}`).join(',')}|${slots.map((s) => (s.filled ? 1 : 0)).join('')}`;
      if (next === sig) return;
      sig = next;
      const [bDiary, bCh, bTr] = Array.from(bar.children) as HTMLElement[];
      const shelf = scroll.querySelector('#q1-trophies') as HTMLElement;
      const tc = trophyCount(slots);
      bTr!.textContent = `${L('Трофеи', 'Trophies')} ${tc.got}/${tc.all}`;
      bTr!.classList.toggle('on', tab === 'trophies');
      shelf.hidden = tab !== 'trophies';
      bDiary!.textContent = L('Дневник', 'Diary');
      bCh!.textContent = L('Главы', 'Chapters');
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
      list.innerHTML = rows
        .map((r) => {
          const icon = r.state === 'done' ? '✓' : r.state === 'active' ? '▶' : '🔒';
          const head = r.side ? L('Доп.', 'Side') : r.chapter === 0 ? L('Пролог', 'Prologue') : `${L('Глава', 'Chapter')} ${r.chapter}`;
          const sub =
            r.state === 'active' && r.step
              ? `<small>${r.stepNo}/${r.stepCount} · ${esc(stepText(r.step, ctx))}</small>`
              : r.state === 'done'
                ? `<small>${L('пройдено', 'done')}</small>`
                : `<small>${L('закрыто', 'locked')}</small>`;
          return `<div class="q1-ch ${r.state}" data-quest="${r.id}"><span class="q1-ch-ico">${icon}</span><div><b>${head} · ${esc(titleOf(r.id, l))}</b>${sub}</div></div>`;
        })
        .join('');
    },
  };
}
