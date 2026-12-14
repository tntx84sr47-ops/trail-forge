/**
 * WORLD W96 TRACKS-CHIP — «Чьи следы?» / "Whose tracks?": standing by fresh wild-animal tracks (W93, within 2.5 m) a small
 * chip names the animal (emoji + name, RU/EN) and shows an arrow (heading-up, like the minimap) the way it went, so the
 * 9-year-old can follow a trail to a deer and calm-capture it. Read-only: tracks-store.ts trail.animals; no command.
 * Never over an open window; hidden in a boat (no tracks there anyway).
 * W99: «свежие» / «fresh» when the tracks are under 15 s old — the animal is close.
 */
import type { Game } from '@shared/types.ts';
import { TRACK_NAMES, arrowTurn, freshTracks, trail, whoseTracks } from '../../render/world2/tracks-store.ts';
import { L } from './text.ts';
import { windowOpen } from './boat-ui.ts';

export function tracksLabel(sp: string, fresh = false): string {
  const n = TRACK_NAMES[sp];
  const name = n ? `${n.e} ${L(`Следы ${n.ru}`, `${n.en} tracks`)}` : `🐾 ${L('Следы зверя', 'Animal tracks')}`;
  return fresh ? `${name} · ${L('свежие', 'fresh')}` : name; // W99: the animal is close
}

export function mountTracksChip(root: HTMLElement): { update(game: Game): void } {
  const style = document.createElement('style');
  style.textContent = `
    #tf-tracks-chip[hidden] { display: none !important; }
    #tf-tracks-chip { position: fixed; z-index: 22; left: 50%; transform: translateX(-50%); bottom: calc(max(10px, env(safe-area-inset-bottom)) + 96px); /* above the quest line and the hotbar; the top centre holds the craft / goal card */
      display: flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: 999px; pointer-events: none;
      background: rgba(58,44,28,.88); border: 1px solid #c9a86a; color: #fff6e2; font: 700 15px Outfit, system-ui, sans-serif; box-shadow: 0 4px 14px rgba(0,0,0,.45); }
    #tf-tracks-chip .tf-tr-arrow { display: block; width: 18px; height: 18px; }
    @media (max-width: 420px) { #tf-tracks-chip { font-size: 13px; padding: 4px 10px; } }
  `;
  const box = document.createElement('div');
  box.id = 'tf-tracks-chip';
  box.hidden = true;
  box.setAttribute('role', 'status');
  root.append(style, box);
  let sig = '';
  let tick = 0;
  return {
    update(game) {
      if (++tick % 6 !== 0) return; // ~10 Hz
      const st = game.state;
      const p = st.player.position;
      const hit = windowOpen(game) || (st.boats ?? []).some((b) => b.rower === st.activeId || b.passenger === st.activeId) ? null : whoseTracks(trail.animals, p.x, p.z);
      if (!hit) {
        if (sig) { sig = ''; box.hidden = true; box.innerHTML = ''; delete box.dataset.sp; }
        return;
      }
      const turn = arrowTurn(hit.yaw, st.player.yaw);
      const deg = Math.round((turn * 180) / Math.PI / 15) * 15; // steady in 15° steps
      const fresh = freshTracks(hit.age);
      const next = `${hit.sp}|${deg}|${fresh}|${L('ru', 'en')}`;
      if (next === sig) return;
      sig = next;
      box.dataset.sp = hit.sp;
      box.dataset.turn = String(deg);
      box.dataset.fresh = fresh ? '1' : '';
      box.innerHTML = `<span>${tracksLabel(hit.sp, fresh)}</span><svg class="tf-tr-arrow" viewBox="0 0 18 18" style="transform: rotate(${deg}deg)" role="img" aria-label="${L('туда', 'that way')}"><path d="M9 1 L16 15 L9 11 L2 15 Z" fill="#ffd58a"/></svg>`;
      box.hidden = false;
    },
  };
}
