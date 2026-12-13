/**
 * On-screen Mount / Dismount / Call.
 * While riding, a big Dismount button sits beside the horse (it used to hide, and the only
 * "get off" control was one chip in the horse bar). On foot it shows beside the horse when
 * that spot is clear of other buttons, otherwise in the old HUD slot.
 * Pointerup fires once — a click as well used to remount immediately (G147).
 */
import type { Game } from '@shared/types.ts';
import { mountMode, RIDE_RANGE } from '@shared/mount-mode.ts';
import { getLocale, t } from '../../i18n';
import { codeLabel, loadBindings, loadPad } from '../../input/bindings.ts';
import { padGlyph } from '../../input/pad-glyph.ts';
import { markBigDismount } from '../ride-seen.ts';
import { esc } from './text.ts';

type Project = (x: number, y: number, z: number) => { sx: number; sy: number; behind: boolean };
type Mode = 'hide' | 'ride' | 'call' | 'dismount';

export interface MountPromptUi {
  update(game: Game): void;
}

function mountKey(): string {
  try {
    const b = loadBindings();
    return codeLabel(b.keys.mount[0] ?? b.keys.mount[1]);
  } catch {
    return 'R';
  }
}

function useCssSlot(el: HTMLElement): void {
  el.classList.remove('anchored');
  el.style.left = '';
  el.style.top = '';
  el.style.right = '';
  el.style.bottom = '';
}

function overlapArea(el: HTMLElement): number {
  const m = el.getBoundingClientRect();
  if (m.width < 4 || m.height < 4) return 0;
  let area = 0;
  const pad = 10;
  const add = (r: DOMRect) => {
    const ow = Math.min(m.right, r.right + pad) - Math.max(m.left, r.left - pad);
    const oh = Math.min(m.bottom, r.bottom + pad) - Math.max(m.top, r.top - pad);
    if (ow > 1 && oh > 1) area += ow * oh;
  };
  const buttons = document.querySelectorAll('button');
  for (let i = 0; i < buttons.length; i++) {
    const node = buttons[i]!;
    if (node === el || el.contains(node)) continue;
    const cs = getComputedStyle(node);
    if (cs.display === 'none' || cs.visibility === 'hidden' || node.closest('[hidden]') || Number(cs.opacity) < 0.2) continue;
    add(node.getBoundingClientRect());
  }
  for (const id of ['tf-horse-aa', 'tf-ride-gears', 'tf-ride-hint', 'tf-horse-moves', 'minimapWrap']) {
    const box = document.getElementById(id);
    if (!box || box.hidden || box.contains(el)) continue;
    add(box.getBoundingClientRect());
  }
  return area;
}

/** Put the button beside the horse, or in the clearest spot that does not cover the pace row. */
function placeNear(el: HTMLElement, proj: Project | null, x: number, y: number, z: number, big: boolean): void {
  const w = big ? 176 : 128;
  const h = big ? 72 : 58;
  const pt = proj ? proj(x, y + 1.7, z) : null;
  const spots: { x: number; y: number }[] = [];
  if (pt && !pt.behind) {
    spots.push({ x: pt.sx + (big ? 96 : 70), y: pt.sy - 36 });
    spots.push({ x: pt.sx - w - 16, y: pt.sy - 36 });
    spots.push({ x: pt.sx + 24, y: pt.sy - h - 24 });
  }
  const gears = document.getElementById('tf-ride-gears');
  if (big && gears && !gears.hidden) {
    const r = gears.getBoundingClientRect();
    spots.unshift({ x: r.left - w - 14, y: r.top });
    spots.unshift({ x: r.right + 14, y: r.top });
    spots.unshift({ x: r.right - w, y: r.bottom + 12 });
    spots.unshift({ x: 16, y: r.bottom + 12 });
  }
  spots.push({ x: window.innerWidth - w - 200, y: 64 });
  spots.push({ x: 16, y: 64 });
  spots.push({ x: 16, y: window.innerHeight - h - 12 });
  const clamp = (s: { x: number; y: number }) => ({
    x: Math.max(8, Math.min(window.innerWidth - w - 8, s.x)),
    y: Math.max(8, Math.min(window.innerHeight - h - 8, s.y)),
  });
  let best = { x: 12, y: 168, area: Number.POSITIVE_INFINITY };
  for (const raw of spots) {
    const s = clamp(raw);
    el.classList.add('anchored');
    el.style.left = `${Math.round(s.x)}px`;
    el.style.top = `${Math.round(s.y)}px`;
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    const area = overlapArea(el);
    if (area < best.area) best = { x: s.x, y: s.y, area };
    if (area === 0) return;
  }
  if (!big) {
    useCssSlot(el);
    return;
  }
  el.classList.add('anchored');
  el.style.left = `${Math.round(best.x)}px`;
  el.style.top = `${Math.round(best.y)}px`;
  el.style.right = 'auto';
  el.style.bottom = 'auto';
}

export function mountMountPrompt(root: HTMLElement, getGame: () => Game, getProjector?: () => Project | null): MountPromptUi {
  const el = document.createElement('button');
  el.id = 'tf-mount';
  el.type = 'button';
  el.className = 'tf-mount';
  el.hidden = true;
  el.setAttribute('aria-live', 'polite');
  root.append(el);
  let sig = '';
  let armed = false;
  let lockUntil = 0;

  const doAction = () => {
    const now = performance.now();
    if (now < lockUntil) return;
    lockUntil = now + 280;
    const g = getGame();
    if (g.state.player.mounted) {
      markBigDismount();
      g.command({ type: 'dismount' });
      return;
    }
    if (mountMode(g.state) === 'call') g.command({ type: 'callHorse' });
    else g.command({ type: 'mount' });
  };

  el.addEventListener(
    'pointerdown',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      armed = true;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    },
    { passive: false },
  );
  el.addEventListener(
    'pointerup',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!armed) return;
      armed = false;
      doAction();
    },
    { passive: false },
  );
  el.addEventListener('pointercancel', () => {
    armed = false;
  });
  el.addEventListener(
    'click',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
    },
    { passive: false },
  );

  return {
    update(g) {
      if (g.state.panel || g.state.dialog) {
        if (!el.hidden) el.hidden = true;
        sig = '';
        return;
      }
      const next: Mode = mountMode(g.state);
      if (next === 'hide') {
        if (!el.hidden) el.hidden = true;
        sig = '';
        useCssSlot(el);
        return;
      }
      const horse = g.state.player.mounted
        ? g.state.horses.find((h) => h.mounted) ?? g.state.horses.find((h) => h.tamed)
        : nearestTamed(g);
      const label = next === 'call' ? t('btn.call_horse') : next === 'dismount' ? t('ride.off') : t('ride.mount');
      const desk = typeof document !== 'undefined' && document.documentElement.dataset.desk === '1';
      const pad = typeof document !== 'undefined' && document.documentElement.dataset.input === 'pad';
      let key = '';
      if (next !== 'call') {
        if (pad) {
          try {
            key = padGlyph(loadPad().mount);
          } catch {
            key = '↓';
          }
        } else if (desk) key = mountKey();
      }
      const cache = `${getLocale()}:${next}:${label}:${key}`;
      const relabel = cache !== sig || el.hidden;
      sig = cache;
      el.hidden = false;
      el.setAttribute('aria-label', key ? `${label} (${key})` : label);
      el.dataset.ride = next;
      el.classList.toggle('mounted', next === 'dismount');
      el.classList.toggle('dismount', next === 'dismount');
      el.classList.toggle('call', next === 'call');
      el.classList.add('pulse');
      if (relabel) {
        const ico = next === 'call' ? '📣' : next === 'dismount' ? '⬇️' : '🐴';
        const kbd = key ? `<kbd class="tf-mount-key">${esc(key)}</kbd>` : '';
        el.innerHTML = `<span class="tf-mount-ico" aria-hidden="true">${ico}</span><b>${esc(label)}</b>${kbd}`;
      }
      if (next !== 'call' && horse) placeNear(el, getProjector?.() ?? null, horse.x, horse.y, horse.z, next === 'dismount');
      else useCssSlot(el);
    },
  };
}

function nearestTamed(g: Game): Game['state']['horses'][number] | undefined {
  const p = g.state.player.position;
  let best: { d: number; h: Game['state']['horses'][number] } | null = null;
  for (const h of g.state.horses) {
    if (!h.tamed || h.mounted) continue;
    const d = Math.hypot(h.x - p.x, h.z - p.z);
    if (!best || d < best.d) best = { d, h };
  }
  if (!best || best.d > RIDE_RANGE + 0.5) return undefined;
  return best.h;
}
