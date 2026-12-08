/**
 * S-37225f5 — the dashed aim arc (hud.ts #aimPath) brightens when the throw is ready: the sling at full spin or in its
 * perfect window, the bow at full draw. Warm white, thicker, solid — the same warm colour as the sling cord's perfect
 * flash (sling-charge.ts 0xfff2c8). A CSS class on the existing SVG (CSS overrides its stroke attribute), so hud.ts needs
 * no new line. Every mode where the weapon throws.
 * S-f72b4e2: the same for the reload tools (blowpipe `dart_rifle`, throwing net `net_gun`): bright while aiming and
 * reloaded; aimed again during the reload after a shot it stays dashed until the reload ends — "you can shoot again".
 * S-1536c54: the crossbow too (Hardcore only, where it shoots: crossbowLive), 2.6 s spanning the string again.
 */
import type { GameState } from '../../../shared/types.ts';
import { rangedGate } from '../../../shared/combat/ranged.ts';
import { crossbowLive } from '../../../shared/combat/crossbow.ts';

export const aimFullStats = { on: false, frames: 0, reloadReady: false };
const RELOAD_TOOLS = ['dart_rifle', 'net_gun'];

/** Aiming a blowpipe / net that has finished its reload? */
export function reloadReady(state: Pick<GameState, 'hotbar' | 'hotbarIndex' | 'player'> & Partial<GameState>): boolean {
  const tool = state.hotbar[state.hotbarIndex];
  if (!tool || !state.player.aiming) return false;
  if (!RELOAD_TOOLS.includes(tool) && !crossbowLive(state as GameState, tool)) return false; // S-1536c54
  return rangedGate(state as GameState, tool).reload >= 1;
}

export interface DrawLike {
  spinning: boolean;
  p: number;
  perfect: boolean;
  drawing: boolean;
  d: number;
}

/** Ready to let go at full power? */
export function fullDraw(s: DrawLike): boolean {
  return (s.spinning && (s.perfect || s.p >= 0.999)) || (s.drawing && s.d >= 0.999);
}

let styled = false;
function style(): void {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const st = document.createElement('style');
  st.id = 'b1AimFull';
  st.textContent = '#aimPath.b1-full polyline{stroke:#fff2c8;stroke-width:3;stroke-dasharray:none;filter:drop-shadow(0 0 3px rgba(255,220,140,.9))}';
  document.head.appendChild(st);
}

/** Every frame (boss-render, after the sling): toggles `b1-full` on the aim arc. */
export function markFullDraw(s: DrawLike, state?: GameState): boolean {
  const rr = !!state && reloadReady(state); // S-f72b4e2
  aimFullStats.reloadReady = rr;
  const on = fullDraw(s) || rr;
  aimFullStats.on = on;
  if (on) aimFullStats.frames++;
  if (typeof document === 'undefined') return on;
  style();
  document.getElementById('aimPath')?.classList.toggle('b1-full', on);
  return on;
}
