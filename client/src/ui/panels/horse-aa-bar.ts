/**
 * G150: ArcheAge-style mount control bar — Summon, Mount/Dismount, Follow/Stay, Dash.
 */
import type { Game } from '@shared/types.ts';
import { AA_HORSE, canHorseDash, ensureHorseAa, tamedHorse } from '@shared/horse-aa.ts';
import { getLocale, t } from '../../i18n';
import { L, esc } from './text.ts';

export interface HorseAaBarUi {
  update(game: Game): void;
}

export function mountHorseAaBar(root: HTMLElement, getGame: () => Game): HorseAaBarUi {
  const bar = document.createElement('div');
  bar.id = 'tf-horse-aa';
  bar.className = 'tf-horse-aa';
  bar.hidden = true;
  bar.innerHTML = `
    <button type="button" data-ha="summon"></button>
    <button type="button" data-ha="ride"></button>
    <button type="button" data-ha="mode"></button>
    <button type="button" data-ha="dash"></button>
    <button type="button" data-ha="dismiss" title="x">✕</button>`;
  root.appendChild(bar);
  const [bSum, bRide, bMode, bDash] = Array.from(bar.querySelectorAll('button')) as HTMLButtonElement[];

  bar.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('[data-ha]') as HTMLElement | null;
    if (!btn) return;
    e.stopPropagation();
    const g = getGame();
    const act = btn.dataset.ha;
    if (act === 'summon') g.command({ type: 'callHorse' });
    else if (act === 'ride') {
      if (g.state.player.mounted) g.command({ type: 'dismount' });
      else g.command({ type: 'mount' });
    } else if (act === 'mode') {
      const h = tamedHorse(g.state);
      if (!h) return;
      ensureHorseAa(h);
      g.command({ type: 'horseMode', mode: h.follow === 'stay' ? 'follow' : 'stay' });
    } else if (act === 'dash') g.command({ type: 'horseDash' });
    else if (act === 'dismiss') g.command({ type: 'horseDismiss' });
  });

  let sig = '';
  return {
    update(g) {
      if (g.state.panel || g.state.dialog) {
        bar.hidden = true;
        return;
      }
      // G153: never cover quest choice cards / toasts while a story scene is up
      if (g.state.quests?.scenes?.length) {
        bar.hidden = true;
        return;
      }
      const h = tamedHorse(g.state);
      if (!h) {
        bar.hidden = true;
        return;
      }
      ensureHorseAa(h);
      const mounted = !!g.state.player.mounted;
      const p = g.state.player.position;
      const d = Math.hypot(h.x - p.x, h.z - p.z);
      // Only when mounted or next to a summoned horse (COMBAT: was covering toasts/choices)
      if (!mounted && (!h.summoned || d > 14)) {
        bar.hidden = true;
        return;
      }
      bar.hidden = false;
      const dash = canHorseDash(g.state);
      const next = [
        getLocale(),
        mounted ? 1 : 0,
        h.follow,
        h.summoned ? 1 : 0,
        Math.round(h.dashCd ?? 0),
        Math.round(h.dashT ?? 0),
        dash.ok ? 1 : 0,
        d < AA_HORSE.mountRange ? 1 : 0,
      ].join('|');
      if (next === sig) return;
      sig = next;

      bSum.textContent = h.summoned ? L('Позвать', 'Summon') : L('Призвать', 'Summon');
      bSum.disabled = !!h.summoned && d <= AA_HORSE.mountRange + 0.5 && !mounted;
      bRide.textContent = mounted ? L('Спешиться', 'Dismount') : L('Сесть', 'Mount');
      bRide.disabled = !mounted && (!h.summoned || d > AA_HORSE.mountRange);
      bMode.textContent = h.follow === 'stay' ? L('Ждать', 'Stay') : L('За мной', 'Follow');
      bMode.disabled = mounted || !h.summoned;
      bMode.classList.toggle('on', h.follow === 'follow');
      const cd = Math.ceil(h.dashCd ?? 0);
      bDash.textContent =
        (h.dashT ?? 0) > 0
          ? L('Рывок!', 'Dash!')
          : cd > 0
            ? L(`Рывок ${cd}с`, `Dash ${cd}s`)
            : L('Рывок', 'Dash');
      bDash.disabled = !dash.ok;
      bDash.classList.toggle('hot', (h.dashT ?? 0) > 0);
      void esc;
      void t;
    },
  };
}
