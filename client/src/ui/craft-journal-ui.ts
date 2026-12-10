/** LEAD CRAFT-2 §6.2 — the «Crafting journal» fold in the Skills window: the first time you made each thing, and your first Legendary. Read-only; logic in shared/craft-journal.ts. */
import { craftJournal } from '@shared/craft-journal.ts';
import type { GameState } from '@shared/types.ts';
import { L, esc, nameOf } from './panels/text.ts';

const play = (sec: number): string => {
  const m = Math.floor(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)} ${L('ч', 'h')} ${m % 60} ${L('мин', 'min')}` : `${m} ${L('мин', 'min')}`;
};

/** A closed 44 px fold (empty string when nothing is written yet, so a new player sees no empty box). */
export function craftJournalHtml(st: GameState): string {
  const j = craftJournal(st, st.player.id);
  if (!j.rows.length && !j.legendary) return '';
  const rows = j.rows
    .slice(0, 40)
    .map((r) => `<li data-cj-item="${esc(r.item)}">${esc(nameOf(r.item))} <small>${L('в игре', 'at')} ${play(r.t)}</small></li>`)
    .join('');
  const leg = j.legendary ? `<p class="cj-leg" data-cj-legend="${esc(j.legendary.item)}">🏆 ${L('Первая легенда', 'First Legendary')}: <b>${esc(nameOf(j.legendary.item))}</b> <small>${L('в игре', 'at')} ${play(j.legendary.t)}</small></p>` : '';
  return `<details class="cj-fold" data-cj="${j.rows.length}" style="margin:8px 0"><summary style="min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:700">📖 ${L('Журнал мастера', 'Crafting journal')} (${j.rows.length})</summary>${leg}<small style="display:block;opacity:.75">${L('Что вы сделали впервые', 'What you made for the first time')}</small><ul style="margin:4px 0 0;padding-left:18px;font-size:13px">${rows}</ul></details>`;
}
