/**
 * LAIR-COMPASS (COMBAT, claude5) — map side of shared/combat/lair-trails.ts.
 *
 * - World map (v2): after rain, a dotted trail of prints (small paired ovals, turned along the walk) from where a walking
 *   boss roamed back to its lair's wake ring. Known lairs: always while wet. Unknown lairs: once someone in the family has
 *   walked within 30 m of the trail; it ends in a «?» there. Drawn under every lair mark.
 * - Minimap: the same prints inside its range; an AWAKE known lair beyond the rim → a small pulsing red ring on the rim at
 *   its bearing with the boss picture and the distance («320 м»).
 * Read-only: the rain counter and the found set live here (client, per session), nothing goes to the save or the server.
 */
import type { GameState } from '@shared/types.ts';
import { allLairs, lairMarks } from '@shared/combat/lair-marks.ts';
import { distLabel, lairTrail, printAlpha, rimSpot, trailClarity, trailDist, trailLine, type TrailPoint } from '@shared/combat/lair-trails.ts';
import { playersOf } from '@shared/combat/mobs.ts';
import { BOSS_TRACKS } from './combat-tracks';
import { BOSS_TITLES } from './boss-encounter';
import { fx } from '../render/fx';
import { getLocale } from '../i18n';

const ru = (): boolean => getLocale() === 'ru';

/** For tests / e2e (`__tfB1.lairTrails`). `qaWet` (0..1) overrides the ground wetness when set ≥ 0. */
export const lairTrailStats = {
  qaWet: -1,
  rainNo: 0,
  wet: 0,
  /** trails drawn on the last world-map frame / minimap frame */
  map: 0,
  mini: 0,
  prints: 0,
  unknown: 0,
  found: [] as string[],
  /** rim rings on the last minimap frame: [boss id, rim x px, rim y px, metres] */
  rim: [] as [string, number, number, number][],
  line: '',
  /** the minimap range (m) last drawn */
  range: 0,
};

let lastWeather = '';
const found = new Set<string>();
const cache = new Map<string, TrailPoint[]>();

function wetNow(): number {
  return lairTrailStats.qaWet >= 0 ? lairTrailStats.qaWet : fx.wet.value;
}

/** Called each minimap frame: counts rains, and marks unknown trails that someone walked near. */
function step(st: GameState): void {
  const w = st.weather ?? 'clear';
  const raining = w === 'rain' || w === 'storm';
  if (raining && lastWeather !== '' && lastWeather !== 'rain' && lastWeather !== 'storm') {
    lairTrailStats.rainNo++;
    found.clear();
    cache.clear();
  }
  lastWeather = w;
  lairTrailStats.wet = wetNow();
}

interface Trail {
  id: string;
  known: boolean;
  pts: TrailPoint[];
}

/** The trails to draw now (empty when the ground is dry). */
export function liveTrails(st: GameState): Trail[] {
  const clar = trailClarity(wetNow());
  if (clar <= 0) return [];
  const known = new Set(lairMarks(st).map((m) => m.id));
  const people = playersOf(st).map((p) => p.pos);
  const out: Trail[] = [];
  for (const a of allLairs(st)) {
    if (!BOSS_TRACKS[a.id]) continue; // flyers / swimmers leave no prints
    const key = `${a.id}|${lairTrailStats.rainNo}`;
    let pts = cache.get(key);
    if (!pts) {
      pts = lairTrail(a, lairTrailStats.rainNo);
      cache.set(key, pts);
    }
    if (!pts.length) continue;
    const k = known.has(a.id);
    if (!k && !found.has(a.id)) {
      if (!people.some((p) => trailDist(pts!, p.x, p.z) <= 30)) continue;
      found.add(a.id);
    }
    out.push({ id: a.id, known: k, pts });
  }
  lairTrailStats.found = [...found];
  return out;
}

/** One print: a pair of small ovals across the walk (left / right foot); `ang` = screen angle across the walk. */
function print(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, s: number, a: number): void {
  ctx.globalAlpha = a;
  const c = Math.cos(ang);
  const sn = Math.sin(ang);
  for (const side of [-1, 1]) {
    const ox = x + c * side * s * 0.9;
    const oy = y + sn * side * s * 0.9;
    ctx.beginPath();
    ctx.ellipse(ox, oy, s * 0.55, s, ang, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** World map (v2): every live trail, under the lair marks. Returns nothing (prints are not label obstacles). */
export function drawMapTrails(ctx: CanvasRenderingContext2D, st: GameState, X: (x: number) => number, Z: (z: number) => number, side: number): void {
  step(st);
  const trails = liveTrails(st);
  const clar = trailClarity(wetNow());
  const s = Math.max(2.4, side / 170);
  let prints = 0;
  let unknown = 0;
  ctx.save();
  // Map: north up, X/Z map world to px directly, so the walk's screen angle comes from the projected step.
  for (const t of trails) {
    // A faint dashed path under the prints so the walk reads as one line at map scale.
    ctx.globalAlpha = 0.55 * clar;
    ctx.strokeStyle = 'rgba(250,240,215,.9)';
    ctx.lineWidth = s * 1.9;
    ctx.lineCap = 'round';
    ctx.setLineDash([s * 1.2, s * 1.6]);
    ctx.beginPath();
    t.pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Z(p.z)) : ctx.moveTo(X(p.x), Z(p.z))));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#3d2310';
    let n = 0;
    for (let i = 0; i < t.pts.length; i++) {
      const p = t.pts[i];
      const x = X(p.x);
      const y = Z(p.z);
      if (x < 0 || y < 0 || x > side || y > side) continue;
      const nx = t.pts[Math.min(t.pts.length - 1, i + 1)];
      const pv = t.pts[Math.max(0, i - 1)];
      const ang = Math.atan2(Z(nx.z) - Z(pv.z), X(nx.x) - X(pv.x)) + Math.PI / 2;
      print(ctx, x, y, ang, s * 0.7, printAlpha(p.t, clar) * 0.95);
      n++;
    }
    prints += n;
    if (!t.known && n) {
      unknown++;
      const e = t.pts[t.pts.length - 1];
      const x = X(e.x);
      const y = Z(e.z);
      ctx.globalAlpha = clar;
      ctx.fillStyle = 'rgba(40,28,18,.85)';
      ctx.beginPath();
      ctx.arc(x, y, s * 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2e3c4';
      ctx.font = `bold ${Math.round(s * 5.4)}px system-ui`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', x, y + 0.5);
      ctx.fillStyle = '#3d2310';
    }
  }
  ctx.restore();
  lairTrailStats.map = trails.length;
  lairTrailStats.prints = prints;
  lairTrailStats.unknown = unknown;
  const first = trails[0];
  if (first) {
    const t = BOSS_TITLES[first.id];
    lairTrailStats.line = trailLine(t ? { ru: t[0], en: t[1] } : null, first.known, ru());
  }
}

/** Minimap (heading-up, `range` m to the rim): the prints inside it + the awake-lair compass on the rim. */
export function drawMiniTrails(ctx: CanvasRenderingContext2D, st: GameState, w: number, range: number, icon: Readonly<Record<string, string>>): void {
  step(st);
  lairTrailStats.range = range;
  const p = st.player.position;
  const yaw = st.player.yaw;
  const scale = (w * 0.46) / range;
  const c = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const toPx = (x: number, z: number): [number, number] => {
    const dx = x - p.x;
    const dz = z - p.z;
    const rx = -dx * c + dz * sn;
    const rz = dx * sn + dz * c;
    return [w / 2 + rx * scale, w / 2 - rz * scale];
  };
  ctx.save();
  const trails = liveTrails(st);
  const clar = trailClarity(wetNow());
  const s = Math.max(1.3, w * 0.011);
  ctx.fillStyle = '#3b2412';
  const rim2 = (w * 0.43) ** 2;
  for (const t of trails) {
    for (let i = 0; i < t.pts.length; i++) {
      const q = t.pts[i];
      const [x, y] = toPx(q.x, q.z);
      if ((x - w / 2) ** 2 + (y - w / 2) ** 2 > rim2) continue;
      const nx = t.pts[Math.min(t.pts.length - 1, i + 1)];
      const pv = t.pts[Math.max(0, i - 1)];
      const [ax, ay] = toPx(pv.x, pv.z);
      const [bx, by] = toPx(nx.x, nx.z);
      const ang = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
      print(ctx, x, y, ang, s, printAlpha(q.t, clar) * 0.9);
    }
  }
  lairTrailStats.mini = trails.length;
  // Compass: awake known lairs beyond the rim. Inset like MAP-WILD-2's rim (the wooden frame covers the edge).
  ctx.globalAlpha = 1;
  const rim: [string, number, number, number][] = [];
  const rr = Math.max(6, w * 0.052);
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 170);
  for (const m of lairMarks(st)) {
    if (m.state !== 'awake') continue;
    const at = rimSpot({ x: p.x, z: p.z, yaw }, m, range, w * 0.46 - w * 0.07 - rr * 0.4);
    if (!at) continue;
    const x = w / 2 + at.rx;
    const y = w / 2 + at.ry;
    ctx.fillStyle = 'rgba(40,28,18,.9)';
    ctx.strokeStyle = '#d6402b';
    ctx.lineWidth = 2 + 1.5 * pulse;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // A small wedge pointing out, past the rim.
    const a = Math.atan2(at.ry, at.rx);
    ctx.fillStyle = '#d6402b';
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (rr + 5), y + Math.sin(a) * (rr + 5));
    ctx.lineTo(x + Math.cos(a + 0.5) * rr, y + Math.sin(a + 0.5) * rr);
    ctx.lineTo(x + Math.cos(a - 0.5) * rr, y + Math.sin(a - 0.5) * rr);
    ctx.closePath();
    ctx.fill();
    ctx.font = `${Math.round(rr * 1.1)}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(icon[m.id] ?? '👑', x, y + 1);
    // Distance under (or over, near the bottom) the ring, towards the centre.
    const lbl = distLabel(at.dist, ru());
    ctx.font = `bold ${Math.round(Math.max(8, w * 0.06))}px system-ui`;
    const ly = y + (at.ry > 0 ? -rr - 6 : rr + 7);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(30,20,10,.85)';
    ctx.strokeText(lbl, x, ly);
    ctx.fillStyle = '#ffd9c9';
    ctx.fillText(lbl, x, ly);
    rim.push([m.id, Math.round(x), Math.round(y), Math.round(at.dist)]);
  }
  ctx.restore();
  lairTrailStats.rim = rim;
  ctx.canvas.dataset.lairRim = String(rim.length);
}
