/**
 * WORLD MAP-REAL-29 «bridges on the map close-up»: at ×4/×8 the v2 big map draws every bridge the 3D world builds
 * (roads.ts `bridges`: wherever a trail crosses a river a plank deck is laid) at its true length and width — a deck
 * across the river with planks, side rails and corner posts; stone trails get a grey stone deck. A tap on a bridge
 * names it: «Plank bridge · 10 m · Quiet stream». The ch1 story crossing (`bridge_or_ferry`) is the story's own and is
 * not drawn here. Pure canvas code over plain data, no three.js, so root tests can import it.
 */

export interface MapBridge { road: string; river: string; x: number; z: number; yaw: number; length: number; width: number; surface: string }
export interface BridgeHit { i: number; x: number; z: number; px: number; py: number; r: number }

export const mapBridgeStats = { drawn: 0, hits: [] as BridgeHit[], all: [] as { x: number; z: number }[] };

/** The decks the map can show (for the e2e jump to one; the story crossing left out). */
export function noteBridges(list: readonly MapBridge[]): void {
  mapBridgeStats.all = list.filter((b) => b.surface !== 'bridge_or_ferry').map((b) => ({ x: b.x, z: b.z }));
}

const STONE = new Set(['stone', 'stone_steps', 'gravel']);
const RIVER_NAME: Readonly<Record<string, readonly [string, string]>> = {
  quiet: ['Тихий ручей', 'Quiet stream'],
  lake_outflow: ['Сток озера', 'Lake outflow'],
  ridge_run: ['Горный ручей', 'Ridge stream'],
};

/** Draws the decks; returns the tap targets. `k` = page pixels per metre. */
export function drawBridges(ctx: CanvasRenderingContext2D, list: readonly MapBridge[], X: (x: number) => number, Z: (z: number) => number, k: number, side: number, stats = true): BridgeHit[] {
  const hits: BridgeHit[] = [];
  list.forEach((b, i) => {
    if (b.surface === 'bridge_or_ferry') return; // the story's crossing
    const cx = X(b.x), cy = Z(b.z);
    const L = Math.max(6, b.length * k), W = Math.max(3, b.width * k);
    if (cx < -L || cy < -L || cx > side + L || cy > side + L) return;
    const stone = STONE.has(b.surface);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-b.yaw + Math.PI / 2); // page x along the road (yaw = atan2(dx, dz); page y grows with z)
    ctx.fillStyle = 'rgba(40,30,20,.25)'; // shadow on the water
    ctx.fillRect(-L / 2 + 1, -W / 2 + 1.5, L, W);
    ctx.fillStyle = stone ? '#a59f94' : '#b58a5a';
    ctx.fillRect(-L / 2, -W / 2, L, W);
    ctx.strokeStyle = stone ? 'rgba(80,76,70,.55)' : 'rgba(90,58,28,.55)';
    ctx.lineWidth = Math.max(0.6, k * 0.08);
    const step = stone ? Math.max(3, k * 1.2) : Math.max(2, k * 0.35); // planks (or stone courses) across the deck
    for (let x = -L / 2 + step; x < L / 2 - 0.5; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, -W / 2);
      ctx.lineTo(x, W / 2);
      ctx.stroke();
    }
    ctx.strokeStyle = stone ? '#6e6a62' : '#6b4424'; // rails along both sides
    ctx.lineWidth = Math.max(1, k * 0.18);
    for (const y of [-W / 2, W / 2]) {
      ctx.beginPath();
      ctx.moveTo(-L / 2, y);
      ctx.lineTo(L / 2, y);
      ctx.stroke();
    }
    ctx.fillStyle = stone ? '#5d5952' : '#553419'; // corner posts on the banks
    const ps = Math.max(1.6, k * 0.3);
    for (const x of [-L / 2, L / 2]) for (const y of [-W / 2, W / 2]) ctx.fillRect(x - ps / 2, y - ps / 2, ps, ps);
    ctx.restore();
    hits.push({ i, x: b.x, z: b.z, px: cx, py: cy, r: Math.max(10, L / 2) });
  });
  if (stats) { // MAP-REAL-30: the minimap draws decks too, without touching the big map's tap targets
    mapBridgeStats.drawn = hits.length;
    mapBridgeStats.hits = hits;
  }
  return hits;
}

/** The bridge under a tap (nearest within its half-length), or null. */
export function bridgeAtTap(hits: readonly BridgeHit[], px: number, py: number): BridgeHit | null {
  let best: BridgeHit | null = null;
  let bd = Infinity;
  for (const h of hits) {
    const d = Math.hypot(h.px - px, h.py - py);
    if (d <= h.r && d < bd) [best, bd] = [h, d];
  }
  return best;
}

/** «Plank bridge · 10 m · Quiet stream» / «Дощатый мост · 10 м · Тихий ручей». */
export function bridgeCardText(b: MapBridge, ru: boolean): string {
  const kind = STONE.has(b.surface) ? (ru ? 'Каменный мост' : 'Stone bridge') : b.surface === 'bridge' ? (ru ? 'Мост' : 'Bridge') : ru ? 'Дощатый мост' : 'Plank bridge';
  const river = RIVER_NAME[b.river];
  return `${kind} · ${Math.round(b.length)} ${ru ? 'м' : 'm'}${river ? ` · ${river[ru ? 0 : 1]}` : ''}`;
}

if (typeof window !== 'undefined') (window as unknown as { __tfMapBridges?: unknown }).__tfMapBridges = mapBridgeStats;
