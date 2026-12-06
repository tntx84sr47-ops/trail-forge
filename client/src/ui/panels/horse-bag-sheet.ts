/**
 * G162: saddlebag transfer sheet — put/take with live weight + slot meter.
 * Opens from the horse AA bar; not a full PanelId (avoids covering the whole HUD).
 */
import type { Game } from '@shared/types.ts';
import { AA_HORSE, ensureHorseAa, horseItemWeight, tamedHorse } from '@shared/horse-aa.ts';
import { canPutInSaddlebag, hasTradePackBurden } from '@shared/horse-pack-split.ts';
import { getLocale } from '../../i18n';
import { L, esc } from './text.ts';

export interface HorseBagSheetUi {
  open: boolean;
  setOpen(v: boolean): void;
  update(game: Game): void;
}

export function mountHorseBagSheet(root: HTMLElement, getGame: () => Game): HorseBagSheetUi {
  const sheet = document.createElement('div');
  sheet.id = 'tf-horse-bag';
  sheet.className = 'tf-horse-bag';
  sheet.hidden = true;
  sheet.innerHTML = `
    <div class="tf-horse-bag-head">
      <strong data-hb="title"></strong>
      <span data-hb="meter"></span>
      <button type="button" data-hb="close" aria-label="close">✕</button>
    </div>
    <div class="tf-horse-bag-cols">
      <div class="tf-horse-bag-col">
        <div class="tf-horse-bag-label" data-hb="you-label"></div>
        <div class="tf-horse-bag-list" data-hb="you"></div>
      </div>
      <div class="tf-horse-bag-col">
        <div class="tf-horse-bag-label" data-hb="horse-label"></div>
        <div class="tf-horse-bag-list" data-hb="horse"></div>
      </div>
    </div>`;
  root.appendChild(sheet);

  const youEl = sheet.querySelector('[data-hb="you"]') as HTMLElement;
  const horseEl = sheet.querySelector('[data-hb="horse"]') as HTMLElement;
  const titleEl = sheet.querySelector('[data-hb="title"]') as HTMLElement;
  const meterEl = sheet.querySelector('[data-hb="meter"]') as HTMLElement;
  const youLabel = sheet.querySelector('[data-hb="you-label"]') as HTMLElement;
  const horseLabel = sheet.querySelector('[data-hb="horse-label"]') as HTMLElement;

  let open = false;
  let sig = '';

  sheet.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('[data-hb]') as HTMLElement | null;
    if (!btn) return;
    e.stopPropagation();
    const act = btn.dataset.hb;
    if (act === 'close') {
      open = false;
      sheet.hidden = true;
      return;
    }
    const g = getGame();
    if (act === 'put') {
      const id = btn.dataset.id;
      const qty = Number(btn.dataset.qty || 1);
      if (id) g.command({ type: 'horseBagPut', item: id, qty });
    } else if (act === 'take') {
      const id = btn.dataset.id;
      const qty = Number(btn.dataset.qty || 1);
      if (id) g.command({ type: 'horseBagTake', item: id, qty });
    }
  });

  const row = (id: string, qty: number, mode: 'put' | 'take') => {
    const w = horseItemWeight(id, 1);
    const label = mode === 'put' ? L('→ лошадь', '→ horse') : L('← себе', '← you');
    return `<button type="button" data-hb="${mode}" data-id="${esc(id)}" data-qty="1">
      <span>${esc(id)} ×${qty}</span>
      <small>${w.toFixed(1)} кг · ${label}</small>
    </button>`;
  };

  return {
    get open() {
      return open;
    },
    setOpen(v) {
      open = v;
      sheet.hidden = !v;
      if (v) sig = '';
    },
    update(g) {
      if (!open) {
        sheet.hidden = true;
        return;
      }
      const h = tamedHorse(g.state);
      if (!h) {
        open = false;
        sheet.hidden = true;
        return;
      }
      ensureHorseAa(h);
      const w = h.bagWeight ?? 0;
      const slots = h.bag?.length ?? 0;
      const next = [
        getLocale(),
        Math.round(w * 10),
        slots,
        g.state.inventory.map((i) => `${i.id}:${i.qty}`).join(','),
        (h.bag ?? []).map((i) => `${i.id}:${i.qty}`).join(','),
      ].join('|');
      if (next === sig) return;
      sig = next;

      // G185: saddlebag (personal) — trade pack is a separate hauler load
      titleEl.textContent = L('Седельная сумка', 'Saddlebag');
      const packNote = hasTradePackBurden(g.state)
        ? L(' · груз на вас (не в сумку)', ' · pack on you (not in bag)')
        : '';
      meterEl.textContent = L(
        `${w.toFixed(1)} / ${AA_HORSE.bagWeightMax} кг · ${slots}/${AA_HORSE.bagSlots}${packNote}`,
        `${w.toFixed(1)} / ${AA_HORSE.bagWeightMax} kg · ${slots}/${AA_HORSE.bagSlots}${packNote}`,
      );
      youLabel.textContent = L('У вас', 'You');
      horseLabel.textContent = L('В седельной сумке', 'In saddlebag');
      const inv = g.state.inventory.filter((i) => (i.qty ?? 0) > 0 && canPutInSaddlebag(i.id));
      youEl.innerHTML = inv.length
        ? inv.map((i) => row(i.id, i.qty, 'put')).join('')
        : `<p class="tf-horse-bag-empty">${L('Пусто (груз сюда нельзя)', 'Empty (no pack here)')}</p>`;
      const bag = h.bag ?? [];
      horseEl.innerHTML = bag.length
        ? bag.map((i) => row(i.id, i.qty, 'take')).join('')
        : `<p class="tf-horse-bag-empty">${L('Пусто', 'Empty')}</p>`;
    },
  };
}
