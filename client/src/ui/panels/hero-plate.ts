/**
 * G149: Rust / ArcheAge-style plate over the local hero — name · Lv · HP + stamina.
 * Top-left vitals stack is slimmed (HP/STA/level live on this plate instead).
 */
import type { Game } from '@shared/types.ts';
import { getLocale, t } from '../../i18n';
import type { Projector } from './quest-ui.ts';
import { esc } from './text.ts';

export interface HeroPlateUi {
  update(game: Game): void;
}

export function mountHeroPlate(root: HTMLElement, getProjector: () => Projector | null): HeroPlateUi {
  // Do not parent under #presenceLayer — hud rebuilds that layer every frame.
  const el = document.createElement('div');
  el.id = 'tf-hero-plate';
  el.className = 'cplate self';
  el.hidden = true;
  root.appendChild(el);

  const vitals = root.querySelector('#vitals');
  vitals?.classList.add('rust-slim');

  return {
    update(g) {
      // G158: systems chrome wins — no floating plate while any panel/dialog/story is up
      if (g.state.panel || g.state.dialog || g.state.quests?.scenes?.length) {
        el.hidden = true;
        return;
      }
      const pr = getProjector();
      if (!pr) {
        el.hidden = true;
        return;
      }
      const p = g.state.player.position;
      const headY = p.y + (g.state.player.crouching ? 1.15 : 1.75);
      const s = pr(p.x, headY, p.z);
      const fp = g.state.cameraMode === 'first';
      const offscreen =
        s.behind || s.sx < 8 || s.sx > window.innerWidth - 8 || s.sy < 8 || s.sy > window.innerHeight - 8;
      // First-person / behind-camera: keep the plate under the crosshair (still over "you")
      const sx = fp || offscreen ? window.innerWidth * 0.5 : s.sx;
      const sy = fp || offscreen ? window.innerHeight * 0.5 + 40 : s.sy;
      const v = g.state.vitals;
      const nick = (g.state.nickname || '').trim() || (getLocale() === 'ru' ? 'Следопыт' : 'Trailhand');
      const hpPct = Math.max(0, Math.min(100, (v.hp / Math.max(1, v.maxHp)) * 100));
      const staPct = Math.max(0, Math.min(100, (v.stamina / Math.max(1, v.maxStamina)) * 100));
      el.hidden = false;
      el.classList.toggle('fp', fp || offscreen);
      el.style.left = `${sx}px`;
      el.style.top = `${sy}px`;
      el.innerHTML = `<span class="cp-t"><b>${esc(nick)}</b> <i>${t('tag.lv') || 'Lv'} ${v.level}</i></span>
        <span class="cp-hp" title="${t('hud.hp')}"><s style="width:${hpPct.toFixed(0)}%"></s></span>
        <span class="cp-sta" title="${t('hud.stamina')}"><s style="width:${staPct.toFixed(0)}%"></s></span>`;
    },
  };
}
