/**
 * One short fly-by each for the first mount, the first sight of camp, and one sunset.
 * A tap skips. ?cine=0 is off. A headless test stays off unless ?cine=1.
 */
import type { Game } from '@shared/index.ts';
import { flyPose, sunsetWindow, type CinemaBeat } from '@shared/cinema-fly.ts';
import { switched } from '../ui/play-flags.ts';
import { photoHold } from '../photo/photo-rig.ts';
import { t } from '../i18n';

const DUR = 8000;
const KEY: Record<CinemaBeat, string> = {
  mount: 'tf.cine.mount',
  camp: 'tf.cine.camp',
  sunset: 'tf.cine.sunset',
};

export function cineOn(): boolean {
  return switched('cine', true);
}

function seen(beat: CinemaBeat): boolean {
  try {
    return localStorage.getItem(KEY[beat]) === '1';
  } catch {
    return true;
  }
}

function mark(beat: CinemaBeat): void {
  try {
    localStorage.setItem(KEY[beat], '1');
  } catch {
    /* the fly can play again next visit */
  }
}

let beat: CinemaBeat | null = null;
let t0 = 0;
let wasMounted = false;

function skipEl(): HTMLButtonElement {
  let el = document.getElementById('tf-cine-skip') as HTMLButtonElement | null;
  if (!el) {
    el = document.createElement('button');
    el.id = 'tf-cine-skip';
    el.type = 'button';
    el.className = 'tf-cine-skip';
    el.hidden = true;
    el.addEventListener('pointerup', (e) => {
      e.preventDefault();
      skipCinema();
    });
    document.body.append(el);
  }
  return el;
}

export function skipCinema(): void {
  if (beat) mark(beat);
  beat = null;
  const el = document.getElementById('tf-cine-skip');
  if (el) el.hidden = true;
}

export function cinemaTick(game: Game, now = performance.now()): void {
  const mounted = !!game.state.player.mounted;
  if (!cineOn() || photoHold() || game.state.dialog || game.state.panel) {
    wasMounted = mounted;
    if (beat) skipCinema();
    return;
  }
  if (beat) {
    if (now - t0 >= DUR) skipCinema();
    wasMounted = mounted;
    return;
  }
  let next: CinemaBeat | null = null;
  if (mounted && !wasMounted && !seen('mount')) next = 'mount';
  else if (!seen('camp')) {
    const c = game.state.camp;
    const p = game.state.player.position;
    if (Math.hypot(p.x - c.x, p.z - c.z) < 16) next = 'camp';
  } else if (!seen('sunset') && sunsetWindow(game.state.timeOfDay)) next = 'sunset';
  wasMounted = mounted;
  if (!next) return;
  beat = next;
  t0 = now;
  const el = skipEl();
  el.hidden = false;
  el.textContent = t('cine.skip');
}

export function cinemaPose(game: Game, now = performance.now()): { x: number; y: number; z: number; lx: number; ly: number; lz: number } | null {
  if (!beat) return null;
  const u = Math.max(0, Math.min(1, (now - t0) / DUR));
  const p = game.state.player.position;
  return flyPose(beat, u, p.x, p.y, p.z, game.state.player.yaw);
}
