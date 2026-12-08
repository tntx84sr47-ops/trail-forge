/**
 * S-37225f5 — the dashed aim arc (hud.ts #aimPath) brightens when the throw is ready: the sling at full spin or in its
 * perfect window, the bow at full draw. Warm white, thicker, solid — the same warm colour as the sling cord's perfect
 * flash (sling-charge.ts 0xfff2c8). A CSS class on the existing SVG (CSS overrides its stroke attribute), so hud.ts needs
 * no new line. Every mode where the weapon throws.
 */
export const aimFullStats = { on: false, frames: 0 };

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
export function markFullDraw(s: DrawLike): boolean {
  const on = fullDraw(s);
  aimFullStats.on = on;
  if (on) aimFullStats.frames++;
  if (typeof document === 'undefined') return on;
  style();
  document.getElementById('aimPath')?.classList.toggle('b1-full', on);
  return on;
}
