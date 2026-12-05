/**
 * G140 / G158: clothing strip lives in Bag mode only (not on the play HUD).
 * Play mode: new clothes pulse the bag button — no floating 6-slot chrome over the world.
 */
import type { Game, GearSlot, InvStack } from '@shared/types.ts';
import { GEAR, ITEMS, type ItemId } from '@shared/data.ts';
import { getLocale, t } from '../../i18n';
import { gi } from '../gicon.ts';
import { itemIcon } from './items-art.ts';
import { esc } from './text.ts';

export const GEAR_SLOTS: GearSlot[] = ['head', 'chest', 'legs', 'hands', 'feet', 'bag'];

/** G159: painted placeholders — no emoji in Bag chrome */
const SLOT_PH: Record<GearSlot, string> = {
  head: 'cloth_hat',
  chest: 'hide_vest',
  legs: 'hide_pants',
  hands: 'leather_gloves',
  feet: 'trail_boots',
  bag: 'ranger_bag',
};

export interface GearStripUi {
  update(game: Game): void;
}

function pulseBag(root: HTMLElement) {
  const bag = root.querySelector('[data-act="bag"]') as HTMLElement | null;
  if (!bag) return;
  bag.classList.add('tf-bag-pulse');
  window.setTimeout(() => bag.classList.remove('tf-bag-pulse'), 1200);
}

function gearOf(id: string): GearSlot | undefined {
  return (ITEMS[id] as { gear?: GearSlot } | undefined)?.gear;
}

function bagGear(st: Game['state'], slot: GearSlot): InvStack[] {
  return st.inventory.filter((r) => gearOf(r.id) === slot);
}

function nm(id: string): string {
  const k = 'item.' + id;
  const v = t(k);
  return v && v !== k ? v : id;
}

function statsLine(id: string): string {
  const g = GEAR[id];
  if (!g) return '';
  const bits: string[] = [];
  if (g.armor) bits.push(`🛡 ${g.armor}%`);
  if (g.warmth) bits.push(`🔥 +${g.warmth}`);
  if (g.bagSlots) bits.push(`🎒 +${g.bagSlots}`);
  return bits.length ? bits.join(' · ') : '';
}

export function mountGearStrip(root: HTMLElement, getGame: () => Game): GearStripUi {
  const strip = document.createElement('div');
  strip.id = 'tf-gear';
  strip.className = 'tf-gear';
  strip.hidden = true;
  strip.setAttribute('aria-label', t('gear.strip'));

  const sheet = document.createElement('div');
  sheet.id = 'tf-gear-sheet';
  sheet.className = 'tf-gear-sheet';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');

  root.append(strip, sheet);

  let openSlot: GearSlot | null = null;
  let sig = '';
  const bagCount: Partial<Record<GearSlot, number>> = {};
  let bagInit = false;

  const closeSheet = () => {
    openSlot = null;
    sheet.hidden = true;
    sheet.innerHTML = '';
    strip.querySelectorAll('.tf-gear-slot.open').forEach((el) => el.classList.remove('open'));
  };

  const renderSheet = (g: Game, slot: GearSlot) => {
    const st = g.state;
    const worn = st.equipment?.[slot];
    const rows = bagGear(st, slot);
    const head = `<div class="tf-gear-sheet-head"><b>${esc(t('slot.' + slot))}</b><button type="button" class="tf-gear-x" data-gx="1" aria-label="${esc(t('ui.close'))}">✕</button></div>`;
    const wornBlock = worn
      ? `<button type="button" class="tf-gear-row on" data-unequip="${slot}">
          <span class="tf-gear-row-ico">${itemIcon({ id: worn, ...st.equipQ?.[slot] }, 32)}</span>
          <span class="tf-gear-row-txt"><b>${esc(nm(worn))}</b><small>${esc(t('gear.wearing'))}${statsLine(worn) ? ' · ' + esc(statsLine(worn)) : ''}</small></span>
          <span class="tf-gear-row-act">${esc(t('inv.unequip'))}</span>
        </button>`
      : `<p class="tf-gear-empty">${esc(t('gear.empty_slot'))}</p>`;
    const list =
      rows.length === 0
        ? `<p class="tf-gear-empty">${esc(t('gear.none_in_bag'))}</p>`
        : rows
            .map((r) => {
              const key = r.uid ? `u:${r.uid}` : `i:${r.id}`;
              const stLine = statsLine(r.id);
              return `<button type="button" class="tf-gear-row" data-wear="${esc(key)}">
                <span class="tf-gear-row-ico">${itemIcon(r, 32)}</span>
                <span class="tf-gear-row-txt"><b>${esc(nm(r.id))}</b>${stLine ? `<small>${esc(stLine)}</small>` : ''}</span>
                <span class="tf-gear-row-act">${esc(t('inv.equip'))}</span>
              </button>`;
            })
            .join('');
    sheet.innerHTML = `${head}<div class="tf-gear-sheet-body">${wornBlock}<h4>${esc(t('gear.in_bag'))}</h4>${list}</div>`;
    sheet.hidden = false;
    openSlot = slot;
    strip.querySelectorAll('.tf-gear-slot').forEach((el) => {
      el.classList.toggle('open', (el as HTMLElement).dataset.slot === slot);
    });

    sheet.querySelector('[data-gx]')?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeSheet();
    });
    sheet.querySelectorAll('[data-unequip]').forEach((el) =>
      el.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        g.command({ type: 'unequip', slot });
        closeSheet();
      }),
    );
    sheet.querySelectorAll('[data-wear]').forEach((el) =>
      el.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const raw = (el as HTMLElement).dataset.wear ?? '';
        if (raw.startsWith('u:')) g.command({ type: 'equipUid', uid: raw.slice(2) });
        else if (raw.startsWith('i:')) g.command({ type: 'equip', itemId: raw.slice(2) as ItemId });
        closeSheet();
      }),
    );
  };

  strip.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('[data-slot]') as HTMLElement | null;
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const slot = btn.dataset.slot as GearSlot;
    const g = getGame();
    if (openSlot === slot && !sheet.hidden) {
      closeSheet();
      return;
    }
    renderSheet(g, slot);
  });

  // Tap outside sheet closes it (not the strip)
  sheet.addEventListener('pointerdown', (e) => e.stopPropagation());
  root.addEventListener(
    'pointerdown',
    (e) => {
      if (sheet.hidden) return;
      const t = e.target as HTMLElement;
      if (t.closest?.('#tf-gear-sheet, #tf-gear')) return;
      closeSheet();
    },
    true,
  );

  return {
    update(g) {
      const st = g.state;
      const panel = st.panel;

      // Track bag gear even in play so we can pulse Bag when clothes land
      let gained: GearSlot | null = null;
      for (const slot of GEAR_SLOTS) {
        const n = bagGear(st, slot).length;
        if (bagInit && n > (bagCount[slot] ?? 0)) gained ??= slot;
        bagCount[slot] = n;
      }
      bagInit = true;

      // G158: strip is Bag-mode chrome only — never float over the world
      if (panel !== 'inventory') {
        if (!strip.hidden) strip.hidden = true;
        if (!sheet.hidden) closeSheet();
        if (gained) pulseBag(root);
        sig = '';
        return;
      }

      if (gained) {
        renderSheet(g, gained);
        strip.classList.add('pulse');
        window.setTimeout(() => strip.classList.remove('pulse'), 900);
      }

      const gearBag = GEAR_SLOTS.map((s) => `${s}:${bagCount[s] ?? 0}`).join(',');
      const wornKey = GEAR_SLOTS.map((s) => `${s}:${st.equipment?.[s] ?? ''}`).join(',');
      const next = `${getLocale()}:${wornKey}:${openSlot ?? ''}:${gearBag}`;
      if (next === sig && !strip.hidden) return;
      sig = next;
      strip.hidden = false;
      strip.innerHTML = GEAR_SLOTS.map((slot) => {
        const id = st.equipment?.[slot];
        const bagN = bagCount[slot] ?? 0;
        const label = t('slot.' + slot);
        const ico = id
          ? itemIcon({ id, ...st.equipQ?.[slot] }, 32)
          : `<span class="tf-gear-ph">${gi(SLOT_PH[slot]) || '＋'}</span>`;
        const badge = !id && bagN > 0 ? `<i class="tf-gear-badge">${bagN}</i>` : '';
        return `<button type="button" class="tf-gear-slot ${id ? 'on' : ''} ${bagN && !id ? 'has' : ''} ${openSlot === slot ? 'open' : ''}" data-slot="${slot}" title="${esc(label)}" aria-label="${esc(label)}">${ico}${badge}<small>${esc(label)}</small></button>`;
      }).join('');
      strip.setAttribute('aria-label', t('gear.strip'));
    },
  };
}
