/**
 * Pace while riding: Stop, Walk, Trot, Canter, Gallop.
 * The stick steers. These buttons set the speed, and the lit one says which pace you are in.
 * A one-time hint tells you how to get off (the thing the playtest could not find).
 */
import type { Game } from '@shared/types.ts';
import type { RideGear } from '@shared/ride-controls.ts';
import { glideCaption } from '@shared/camera-play.ts';
import { getLocale, t } from '../../i18n';
import { codeLabel, loadBindings } from '../../input/bindings.ts';
import { toddlerHold } from '../toddler-dismount.ts';

const KEY = 'tf.ride.hint';
const GEARS: RideGear[] = ['stop', 'walk', 'trot', 'canter', 'gallop'];
const DOTS = ['■', '·', '··', '···', '····'];

export interface RideGearsUi {
  update(game: Game): void;
}

function seen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return true;
  }
}

function markSeen(): void {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    /* blocked storage: the hint can show again next visit */
  }
}

export function mountRideGears(root: HTMLElement, getGame: () => Game): RideGearsUi {
  const bar = document.createElement('div');
  bar.id = 'tf-ride-gears';
  bar.className = 'tf-ride-gears';
  bar.hidden = true;
  bar.innerHTML = `<div class="tf-ride-now" data-ride-now></div><div class="tf-ride-row">${GEARS.map(
    (g, i) => `<button type="button" data-gear="${g}"><i aria-hidden="true">${DOTS[i]}</i><b></b></button>`,
  ).join('')}</div><p class="tf-ride-help" data-ride-help></p>`;
  const hint = document.createElement('div');
  hint.id = 'tf-ride-hint';
  hint.className = 'tf-ride-hint';
  hint.hidden = true;
  hint.setAttribute('role', 'status');
  const glide = document.createElement('div');
  glide.id = 'tf-cam-glide';
  glide.className = 'tf-cam-glide';
  glide.hidden = true;
  glide.setAttribute('role', 'status');
  root.append(bar, hint, glide);

  let lockUntil = 0;
  const fire = (gear: string | undefined) => {
    if (!gear) return;
    const now = performance.now();
    if (now < lockUntil) return;
    lockUntil = now + 280;
    getGame().command({ type: 'rideGear', gear: gear as RideGear });
  };
  const onGear = (e: Event) => {
    const btn = (e.target as HTMLElement).closest('[data-gear]') as HTMLElement | null;
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    fire(btn.dataset.gear);
  };
  let gallopPointer = -1;
  let gallopTimer = 0;
  const clearGallop = () => {
    gallopPointer = -1;
    if (gallopTimer) window.clearTimeout(gallopTimer);
    gallopTimer = 0;
  };
  bar.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const btn = (e.target as HTMLElement).closest('[data-gear]') as HTMLElement | null;
    if (btn?.dataset.gear !== 'gallop') return;
    fire('gallop');
    gallopPointer = e.pointerId;
    gallopTimer = window.setTimeout(() => {
      gallopTimer = 0;
      if (gallopPointer === e.pointerId) getGame().command({ type: 'horseDash' });
    }, 320);
  });
  bar.addEventListener('pointerup', (e) => {
    const wasHold = e.pointerId === gallopPointer;
    if (wasHold) clearGallop();
    else onGear(e);
  });
  bar.addEventListener('pointercancel', (e) => {
    if ((e as PointerEvent).pointerId === gallopPointer) clearGallop();
  });
  bar.addEventListener('click', onGear);

  let sig = '';
  let hintUntil = 0;
  let wasMounted = false;

  return {
    update(g) {
      const mounted = !!g.state.player.mounted;
      const blocked = !!(g.state.panel || g.state.dialog || g.state.quests?.scenes?.length);
      if (!mounted || blocked) {
        glide.hidden = true;
        if (!bar.hidden) bar.hidden = true;
        if (wasMounted && !mounted) {
          markSeen();
          hint.hidden = true;
        }
        wasMounted = mounted;
        sig = '';
        return;
      }
      wasMounted = true;
      const showGlide = glideCaption(g.state.player.rideEase ?? 0);
      glide.hidden = !showGlide;
      if (showGlide) {
        const line = t('ride.glide');
        if (glide.textContent !== line) glide.textContent = line;
      }
      const gear: RideGear = g.state.player.rideGear ?? 'gallop';
      const loc = getLocale();
      const bursting = (g.state.horses.find((h) => h.mounted)?.dashT ?? 0) > 0;
      const next = `${loc}|${gear}|${bursting ? 1 : 0}`;
      if (next !== sig) {
        sig = next;
        bar.hidden = false;
        const now = bar.querySelector('[data-ride-now]') as HTMLElement;
        now.textContent = bursting ? t('ride.now.burst') : t('ride.now.' + gear);
        const help = bar.querySelector('[data-ride-help]') as HTMLElement;
        help.hidden = true;
        const buttons = bar.querySelectorAll('button');
        for (let i = 0; i < buttons.length; i++) {
          const b = buttons[i]!;
          const id = b.dataset.gear ?? '';
          const name = id === 'gallop' ? t('ride.gallop.hold') : t('ride.' + id);
          (b.querySelector('b') as HTMLElement).textContent = id === 'gallop' ? t('ride.gallop') : name;
          b.classList.toggle('on', id === gear);
          b.classList.toggle('hot', id === 'gallop' && bursting);
          b.classList.toggle('stop', id === 'stop' && id === gear);
          b.setAttribute('aria-label', name);
          b.setAttribute('aria-pressed', id === gear ? 'true' : 'false');
        }
      } else if (bar.hidden) bar.hidden = false;

      const desk = document.documentElement.dataset.desk === '1';
      if (!seen() && hint.hidden && hintUntil === 0) hintUntil = performance.now() + 8000;
      if (!seen() && performance.now() < hintUntil) {
        hint.hidden = false;
        let key = 'R';
        try {
          const b = loadBindings();
          key = codeLabel(b.keys.mount[0] ?? b.keys.mount[1]);
        } catch {
          /* keep R */
        }
        const text = t('ride.hint') + (desk ? ` ${t('ride.hint.key').replace('{key}', key)}` : '');
        if (hint.textContent !== text) hint.textContent = text;
      } else if (!hint.hidden) {
        hint.hidden = true;
        markSeen();
        const help = bar.querySelector('[data-ride-help]') as HTMLElement | null;
        if (help) help.hidden = true;
      }
      if (toddlerHold()) hint.hidden = true;
    },
  };
}
