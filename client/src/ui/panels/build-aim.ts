/**
 * G148: Rust-like build aim UI — piece bar (Place / Rotate / Cancel) + ground pin.
 * Finger drag is wired from the look pad in hud (GROK block) via aimBuildAt().
 */
import type { Game } from '@shared/types.ts';
import { L } from './text.ts';
import { t, has } from '../../i18n';
import { armedKit } from './build-ext.ts'; // LEAD: a blueprint kit has its own bar

export type GroundHit = (sx: number, sy: number) => { x: number; z: number } | null;

let liveHit: GroundHit | null = null;
let getGame: (() => Game) | null = null;

export function setBuildGroundHit(fn: GroundHit | null): void {
  liveHit = fn;
}

/** Pin the ghost under a screen point. Returns true if a command was sent. */
export function aimBuildAt(sx: number, sy: number): boolean {
  const g = getGame?.();
  if (!g?.state.build.selected || g.state.panel) return false;
  const hit = liveHit?.(sx, sy);
  if (!hit) return false;
  g.command({ type: 'buildGhost', x: hit.x, z: hit.z });
  return true;
}

export function isBuildAiming(g: Game): boolean {
  return !!g.state.build.selected && !g.state.panel;
}

export interface BuildAimUi {
  update(game: Game): void;
}

export function mountBuildAim(root: HTMLElement, getG: () => Game): BuildAimUi {
  getGame = getG;
  const bar = document.createElement('div');
  bar.id = 'tf-piece-bar';
  bar.className = 'w1-kitbar tf-piece-bar';
  bar.hidden = true;
  bar.innerHTML = `
    <b id="tf-piece-name"></b>
    <small class="w1-kitcost" id="tf-piece-cost"></small>
    <button type="button" data-pa="place"></button>
    <button type="button" data-pa="rot"></button>
    <button type="button" data-pa="off" aria-label="x">✕</button>`;
  root.appendChild(bar);
  const nameEl = bar.querySelector('#tf-piece-name') as HTMLElement;
  const costEl = bar.querySelector('#tf-piece-cost') as HTMLElement;
  const bPlace = bar.querySelector('[data-pa="place"]') as HTMLButtonElement;
  const bRot = bar.querySelector('[data-pa="rot"]') as HTMLButtonElement;

  const hint = document.createElement('div');
  hint.id = 'tf-build-aim-hint';
  hint.className = 'tf-build-aim-hint';
  hint.hidden = true;
  root.appendChild(hint);

  bar.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('[data-pa]') as HTMLElement | null;
    if (!btn) return;
    e.stopPropagation();
    const g = getG();
    const act = btn.dataset.pa;
    if (act === 'place') {
      if (!g.state.build.canPlace) return;
      g.command({ type: 'buildPlace' });
    } else if (act === 'rot') g.command({ type: 'buildRotate' });
    else if (act === 'off') g.command({ type: 'buildCancel' });
  });

  return {
    update(g) {
      const b = g.state.build;
      // LEAD: while a kit (house, warehouse, ...) is armed the kit bar (#w1-kitbar) owns Place / Rotate / Cancel and sits in the same
      // spot; this piece bar used to cover it, so Place put one foundation instead of the whole kit (found by g38)
      const active = !!b.selected && !g.state.panel && !armedKit();
      bar.hidden = !active;
      hint.hidden = !active;
      if (!active) return;
      const id = b.selected!;
      const key = `bld.${id}`;
      nameEl.textContent = has(key) ? t(key) : id;
      costEl.textContent = b.craftRefund
        ? L('Уже оплачено крафтом', 'Paid by craft')
        : b.pin
          ? L(b.canPlace ? 'Можно ставить' : 'Сюда нельзя', b.canPlace ? 'Can place' : 'Cannot place here')
          : L('Тяните палец по земле', 'Drag finger on the ground');
      bPlace.textContent = L('Поставить', 'Place');
      bPlace.classList.toggle('lack', !b.canPlace);
      bRot.textContent = `⟳ ${L('Повернуть', 'Rotate')}`;
      hint.textContent = b.pin
        ? L('Контур на земле — «Поставить» или тяните снова', 'Ghost on the ground — Place or drag again')
        : L('Как в выживалках: тяните палец по земле, чтобы выбрать место', 'Like Rust: drag on the ground to choose the spot');
      hint.classList.toggle('ok', !!b.canPlace);
      hint.classList.toggle('bad', !b.canPlace);
    },
  };
}
