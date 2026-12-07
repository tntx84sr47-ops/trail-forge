/**
 * LEAD — LOADOUT v1 UI (owner directive 2026-12-07): tools and weapons have their own slots beside the clothing row, shown in the Bag.
 * Six slots = the six hotbar slots (3 Tool, 3 Ranged). Tap a slot → sheet with every candidate (stat delta vs the equipped one),
 * Auto-best for all unlocked slots, a lock per slot (locked slots are never touched by Auto), a gold ▲ when something better is owned.
 * Logic lives in shared/loadout.ts; this file only draws and sends `loadoutSet` / `loadoutAuto`.
 */
import type { Game } from '@shared/types.ts';
import { SLOT_COUNT, betterHints, slotCandidates, slotKind, type Cand } from '@shared/loadout.ts';
import { getLocale, t } from '../../i18n';
import { itemIcon } from './items-art.ts';
import { esc } from './text.ts';

const LOCK_KEY = 'tf-loadout-lock';
const loadLocks = (): number[] => {
  try {
    const v = JSON.parse(localStorage.getItem(LOCK_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((n) => Number.isInteger(n) && n >= 0 && n < SLOT_COUNT) : [];
  } catch {
    return [];
  }
};
const saveLocks = (l: number[]) => {
  try {
    localStorage.setItem(LOCK_KEY, JSON.stringify(l));
  } catch {
    /* storage unavailable */
  }
};

const nm = (id: string) => {
  const v = t('item.' + id);
  return v && v !== 'item.' + id ? v : id;
};

export interface LoadoutStripUi {
  update(game: Game): void;
}

export function mountLoadoutStrip(root: HTMLElement, getGame: () => Game): LoadoutStripUi {
  const strip = document.createElement('div');
  strip.id = 'tf-loadout';
  strip.className = 'tf-loadout';
  strip.hidden = true;
  const sheet = document.createElement('div');
  sheet.id = 'tf-loadout-sheet';
  sheet.className = 'tf-loadout-sheet';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  root.append(strip, sheet);

  let locks = loadLocks();
  let open: number | null = null;
  let sig = '';

  const close = () => {
    open = null;
    sheet.hidden = true;
    sheet.innerHTML = '';
    strip.querySelectorAll('.tf-lo-slot.open').forEach((e) => e.classList.remove('open'));
  };

  const stat = (c: Cand, base: Cand | undefined): string => {
    const bits: string[] = [t('grade.' + c.grade)];
    if (c.dur !== null && c.max) bits.push(c.broken ? t('items.broken') : `${Math.round((c.dur / c.max) * 100)}%`);
    if (base && c !== base && c.id === base.id && base.value > 0) {
      const d = Math.round(((c.value - base.value) / base.value) * 100);
      if (d !== 0) bits.push(`${d > 0 ? '+' : ''}${d}%`);
    }
    return bits.join(' · ');
  };

  const renderSheet = (g: Game, slot: number) => {
    const st = g.state;
    const cands = slotCandidates(st, slot);
    const cur = st.hotbar[slot] as string | null | undefined;
    const base = cands.find((c) => c.id === cur);
    const locked = locks.includes(slot);
    const rows = cands.length
      ? cands
          .map((c) => {
            const on = c.id === cur;
            return `<button type="button" class="tf-lo-row ${on ? 'on' : ''}" data-lo-pick="${esc(c.id)}" data-lo-uid="${esc(c.uid ?? '')}">
              <span class="tf-lo-ico">${itemIcon({ id: c.id as never, g: c.grade, dur: c.dur ?? undefined, uid: c.uid } as never, 32)}</span>
              <span class="tf-lo-txt"><b>${esc(nm(c.id))}</b><small>${esc(stat(c, base))}</small></span>
              <span class="tf-lo-act">${on ? '✓' : esc(t('inv.in_hand'))}</span>
            </button>`;
          })
          .join('')
      : `<p class="tf-lo-empty">${esc(t('loadout.none'))}</p>`;
    sheet.innerHTML = `<div class="tf-lo-head"><b>${esc(t('loadout.slot.' + slotKind(slot)))} ${((slot % 3) + 1)}</b>
      <button type="button" class="tf-lo-lock ${locked ? 'on' : ''}" data-lo-lock="1" aria-pressed="${locked}">${esc(locked ? t('loadout.locked') : t('loadout.lock'))}</button>
      <button type="button" class="tf-lo-x" data-lo-x="1" aria-label="${esc(t('ui.close'))}">✕</button></div>
      <div class="tf-lo-body">${rows}</div>
      <div class="tf-lo-foot"><button type="button" class="tf-lo-auto" data-lo-auto="1">${esc(t('loadout.auto'))}</button></div>`;
    sheet.hidden = false;
    open = slot;
    strip.querySelectorAll('.tf-lo-slot').forEach((e) => e.classList.toggle('open', Number((e as HTMLElement).dataset.slot) === slot));
  };

  sheet.addEventListener('pointerdown', (e) => e.stopPropagation());
  sheet.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    const g = getGame();
    e.preventDefault();
    e.stopPropagation();
    if (el.closest('[data-lo-x]')) return close();
    if (el.closest('[data-lo-lock]') && open !== null) {
      locks = locks.includes(open) ? locks.filter((s) => s !== open) : [...locks, open];
      saveLocks(locks);
      sig = '';
      return renderSheet(g, open);
    }
    if (el.closest('[data-lo-auto]')) {
      g.command({ type: 'loadoutAuto', skip: locks });
      sig = '';
      return close();
    }
    const pick = el.closest('[data-lo-pick]') as HTMLElement | null;
    if (pick && open !== null) {
      if (locks.includes(open)) return; // a locked slot is never changed by a tap by accident: unlock first
      g.command({ type: 'loadoutSet', slot: open, itemId: pick.dataset.loPick!, uid: pick.dataset.loUid || undefined });
      sig = '';
      close();
    }
  });
  strip.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('[data-slot]') as HTMLElement | null;
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    const slot = Number(b.dataset.slot);
    if (open === slot && !sheet.hidden) return close();
    renderSheet(getGame(), slot);
  });
  root.addEventListener(
    'pointerdown',
    (e) => {
      if (sheet.hidden) return;
      if ((e.target as HTMLElement).closest?.('#tf-loadout-sheet, #tf-loadout')) return;
      close();
    },
    true,
  );

  return {
    update(g) {
      const st = g.state;
      if (st.panel !== 'inventory') {
        if (!strip.hidden) strip.hidden = true;
        if (!sheet.hidden) close();
        sig = '';
        return;
      }
      const hints = betterHints(st);
      const next = `${getLocale()}|${st.hotbar.join(',')}|${st.hotbarIndex}|${locks.join(',')}|${hints.map((h) => h.slot + h.id + h.kind).join(',')}|${st.inventory.length}|${open ?? ''}`;
      if (next === sig && !strip.hidden) return;
      sig = next;
      strip.hidden = false;
      strip.innerHTML = Array.from({ length: SLOT_COUNT }, (_, slot) => {
        const id = st.hotbar[slot] as string | null | undefined;
        const hint = hints.find((h) => h.slot === slot);
        const label = `${t('loadout.short.' + slotKind(slot))}${(slot % 3) + 1}`;
        const ico = id ? itemIcon({ id: id as never }, 32) : '<span class="tf-lo-ph">＋</span>';
        return `<button type="button" class="tf-lo-slot ${id ? 'on' : ''} ${st.hotbarIndex === slot ? 'cur' : ''} ${locks.includes(slot) ? 'locked' : ''} ${open === slot ? 'open' : ''}" data-slot="${slot}" title="${esc(id ? nm(id) : label)}">
          ${ico}<small>${esc(label)}</small>${hint ? `<i class="tf-lo-up" title="${esc(t('loadout.better'))}">▲</i>` : ''}${locks.includes(slot) ? '<i class="tf-lo-lk">🔒</i>' : ''}</button>`;
      }).join('');
      strip.setAttribute('aria-label', t('loadout.title'));
      if (open !== null && !sheet.hidden) renderSheet(g, open);
    },
  };
}
