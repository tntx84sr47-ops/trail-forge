/**
 * GFX-47 (ITEMS/GFX) «the hotbar shows tool condition». The tool slots are on screen all the time, but their icon looked new
 * until the tool broke (hud.ts re-renders the hotbar only when ids or the selection change; icon-atlas ignores the row).
 * This module decorates the hotbar buttons it finds in the DOM, without editing hud.ts / icon-atlas.ts:
 * - the GFX-45 wear look on the icon (the picture dulled by a filter + rust / dust blotches masked by the icon itself,
 *   a crack when broken), from the SAME condition the hand shows (held-look-model heldCondition: the equipped instance);
 * - below half, a thin strip along the bottom of the slot: its length is the condition, amber < 50 %, orange ≤ 25 %,
 *   red ≤ 10 %; a broken tool shows a red strip stub (the hud's own «Broken» badge already names it).
 * Cheap: ~10 checks a second of a short band signature; the DOM is touched only when a band changes or hud.ts rebuilt
 * the buttons. Zero draw calls. Off with ?hotbarwear=0. QA readout: window.__tfHotbarWear.
 */
import type { GameState } from '@shared/types.ts';
import { heldCondition } from '../../actors/held-look-model.ts';
import { iconWear, type IconWear } from './items-icon-wear.ts';
import { ensureItemsCss, wearFilter } from './items-art.ts';

/** 0 fresh (≥ 50 %), 1 below half, 2 ≤ 25 %, 3 ≤ 10 %, 4 broken. */
export function slotBand(cond: number | null | undefined): 0 | 1 | 2 | 3 | 4 {
  if (cond === null || cond === undefined || cond >= 0.5) return 0;
  if (cond <= 0) return 4;
  return cond <= 0.1 ? 3 : cond <= 0.25 ? 2 : 1;
}

/** Per hotbar slot: the condition (0..1) of the tool the hero would hold, or null (empty slot / no durability). */
export function slotConditions(state: GameState): (number | null)[] {
  return state.hotbar.map((id) => (id ? (heldCondition(state, id)?.cond ?? null) : null));
}

export const STRIP = ['', '#d8b24a', '#e08a3a', '#d9544d', '#d9544d'] as const;

const CSS = `
.hb .hbw-strip { position: absolute; left: 6px; right: 6px; bottom: 3px; height: 3px; border-radius: 2px; background: rgba(0,0,0,.55);
  pointer-events: none; overflow: hidden; }
.hb .hbw-strip b { display: block; height: 100%; border-radius: 2px; background: var(--hbw); }
.hb .it-wear.hbw { position: absolute; inset: auto; }
`;

export function hotbarWearOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('hotbarwear') !== '0';
}

export class HotbarWear {
  private on = hotbarWearOn();
  private n = 0;
  private sig = '';
  private first: Element | null = null;
  /** e2e: the bands last applied per slot, and how many DOM refreshes happened. */
  bands: number[] = [];
  refreshes = 0;

  constructor() {
    if (this.on && typeof window !== 'undefined') (window as unknown as { __tfHotbarWear?: HotbarWear }).__tfHotbarWear = this;
  }

  /** Once a frame from main.ts; real work at most every 6th call and only on a change. */
  sync(state: GameState): void {
    if (!this.on || typeof document === 'undefined' || ++this.n % 6) return;
    const bar = document.getElementById('hotbar');
    if (!bar) return;
    const conds = slotConditions(state);
    const bands = conds.map(slotBand);
    const sig = state.hotbar.join(',') + '|' + bands.join('');
    if (sig === this.sig && bar.firstElementChild === this.first) return;
    this.sig = sig;
    this.first = bar.firstElementChild;
    this.bands = bands;
    this.refreshes++;
    ensureItemsCss();
    ensureItemsCss('items-hotbar-wear-css', CSS);
    bar.querySelectorAll<HTMLElement>('[data-h]').forEach((btn) => {
      const i = Number(btn.dataset.h);
      btn.querySelectorAll('.hbw').forEach((e) => e.remove());
      const img = btn.querySelector<HTMLImageElement>('img.gi');
      if (img) img.style.filter = '';
      const id = state.hotbar[i];
      const cond = conds[i];
      const band = bands[i] ?? 0;
      if (!id || cond === null || cond === undefined || band === 0) return;
      const w = iconWear(id, cond, 1);
      if (img && w) {
        img.style.filter = wearFilter(w);
        btn.appendChild(overlay(img, w));
      }
      const strip = document.createElement('span');
      strip.className = 'hbw hbw-strip';
      strip.setAttribute('aria-hidden', 'true');
      strip.innerHTML = `<b style="width:${Math.max(8, Math.round(cond * 100))}%;--hbw:${STRIP[band]}"></b>`;
      btn.appendChild(strip);
    });
  }
}

/** The GFX-45 overlay over the slot's icon, sized to the picture's own box (read once per refresh). */
function overlay(img: HTMLImageElement, w: IconWear): HTMLElement {
  const o = document.createElement('i');
  o.className = `hbw it-wear ${w.kind}${w.crack ? ' crack' : ''}`;
  o.setAttribute('aria-hidden', 'true');
  o.dataset.wear = String(w.band);
  const src = img.currentSrc || img.src;
  const k = (v: number) => v.toFixed(2);
  o.style.cssText = `left:${img.offsetLeft}px;top:${img.offsetTop}px;width:${img.offsetWidth}px;height:${img.offsetHeight}px;` +
    `--src:url('${src}');--mp:center;--ms:100% 100%;--rust:${k(w.rust)};--fade:${k(w.fade)};--grime:${k(w.grime)}`;
  o.innerHTML = '<b class="gr"></b>';
  return o;
}
