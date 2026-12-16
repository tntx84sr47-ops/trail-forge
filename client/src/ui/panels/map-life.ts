/**
 * WORLD MAP-REAL-24 «living map»: what moves in the world shows on the map.
 * - Caravans (st.caravans) on every zoom: a small cart turned along its way (a horse ahead if it has one), its cargo as
 *   emoji, and a faint dotted line to the village it is going to.
 * - On the ×4 / ×8 close-up, the village people (st.npcs) as small figures by what they do: builders (orange, a hammer
 *   tick that rises and falls) at the house going up, workers (green), walkers (sand), resting (grey); a carried load is
 *   a small dot of its colour. Hostile people and fights are left out (Family / Classic are non-violent; raids too).
 * Pure 2D canvas, no three import (root tests can load it).
 */
import { STOCK_ICON } from './map-buildings';

export interface MapCaravan { id: string; fromId?: string; toId: string; x: number; z: number; yaw: number; horse?: boolean; cargo: Partial<Record<string, number>> }
export interface MapVillagePoint { id: string; center: { x: number; z: number } }
export interface MapPerson { id: string; x: number; z: number; yaw: number; anim: string; hostile?: boolean; cargo?: { resource: string; amount: number } | null }

export interface CaravanHit { id: string; px: number; py: number; r: number }
export const mapLifeStats = { crossList: [] as { id: string; kind: string; x: number; z: number }[], crossings: 0, roads: 0, caravans: 0, cargo: '', people: 0, builders: 0, workers: 0, fanned: 0, hits: [] as CaravanHit[] };

/** MAP-REAL-25: «Meadow → Lakeside · 🪵 12 🍞 6» — where a caravan comes from, where it goes, what it carries. */
export function caravanCardText(c: MapCaravan, name: (id: string) => string): string {
  const load = Object.entries(c.cargo).filter(([, n]) => (n ?? 0) > 0).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)).map(([k, n]) => `${STOCK_ICON[k] ?? k} ${Math.round(n ?? 0)}`).join(' ');
  return `${c.fromId ? `${name(c.fromId)} → ` : '→ '}${name(c.toId)}${load ? ` · ${load}` : ''}`;
}

/** MAP-REAL-28: a river crossing on a cart road. */
export interface MapCrossing { kind: 'bridge' | 'ford' | 'ferry'; x: number; z: number }

/** MAP-REAL-28: a small mark on the road line — ford: two blue ripples; bridge: two brown rails; ferry: a hull with a mast. */
export function drawCrossing(ctx: CanvasRenderingContext2D, x: number, y: number, kind: MapCrossing['kind'], scale = 1): void {
  const r = 4 * scale;
  ctx.save();
  ctx.fillStyle = 'rgba(250,244,228,.92)';
  ctx.beginPath();
  ctx.arc(x, y, r + 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  if (kind === 'ford') {
    ctx.strokeStyle = '#2f78b5';
    for (const oy of [-1.4, 1.4]) {
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const px = x - r + (2 * r * i) / 8, py = y + oy * scale + Math.sin((i / 8) * Math.PI * 2) * 0.9 * scale;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
  } else if (kind === 'bridge') {
    ctx.strokeStyle = '#7a4a22';
    for (const oy of [-1.6, 1.6]) {
      ctx.beginPath();
      ctx.moveTo(x - r, y + oy * scale);
      ctx.lineTo(x + r, y + oy * scale);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = '#5b3a1e';
    ctx.beginPath();
    ctx.moveTo(x - r, y + 0.5 * scale);
    ctx.quadraticCurveTo(x, y + 3.2 * scale, x + r, y + 0.5 * scale);
    ctx.moveTo(x, y + 1.5 * scale);
    ctx.lineTo(x, y - 3 * scale);
    ctx.stroke();
  }
  ctx.restore();
  mapLifeStats.crossings++;
}

/** MAP-REAL-27: «~4 min» / «~4 мин» to the destination from road metres and pace (m/s); «<1 min» when nearly there. */
export function etaText(metres: number, mps: number, ru: boolean): string {
  const min = metres / Math.max(0.1, mps) / 60;
  if (min < 1) return ru ? '<1 мин' : '<1 min';
  return `~${Math.round(min)} ${ru ? 'мин' : 'min'}`;
}

/** MAP-REAL-25: page offsets that fan carts standing on (almost) the same spot round it, instead of stacking them. */
export function fanOffsets(pts: readonly { x: number; y: number }[], near = 6, radius = 9): { dx: number; dy: number }[] {
  const out = pts.map(() => ({ dx: 0, dy: 0 }));
  const done = new Set<number>();
  for (let i = 0; i < pts.length; i++) {
    if (done.has(i)) continue;
    const group = [i];
    for (let j = i + 1; j < pts.length; j++) if (!done.has(j) && Math.hypot(pts[j]!.x - pts[i]!.x, pts[j]!.y - pts[i]!.y) < near) group.push(j);
    if (group.length > 1) group.forEach((g, n) => {
      const a = -Math.PI / 2 + (2 * Math.PI * n) / group.length;
      out[g] = { dx: Math.cos(a) * radius, dy: Math.sin(a) * radius };
    });
    group.forEach((g) => done.add(g));
  }
  return out;
}

/** MAP-REAL-25: the cart under a tap, or null. */
export function caravanAtTap(hits: readonly CaravanHit[], px: number, py: number): CaravanHit | null {
  let best: CaravanHit | null = null;
  let bd = Infinity;
  for (const h of hits) {
    const d = Math.hypot(px - h.px, py - h.py);
    if (d <= h.r && d < bd) { bd = d; best = h; }
  }
  return best;
}

/** The two biggest loads of a caravan as emoji («🪵🌾»), or '' when it travels empty. */
export function cargoIcons(cargo: Partial<Record<string, number>>): string {
  return Object.entries(cargo)
    .filter(([, n]) => (n ?? 0) > 0)
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
    .slice(0, 2)
    .map(([k]) => STOCK_ICON[k] ?? '')
    .join('');
}

/** Caravans on the map; `scale` grows the cart a little on the close-ups. Returns how many were drawn. */
export function drawCaravans(ctx: CanvasRenderingContext2D, list: readonly MapCaravan[], villages: readonly MapVillagePoint[], X: (x: number) => number, Z: (z: number) => number, side: number, scale = 1, roadFor?: (c: MapCaravan) => readonly { x: number; z: number }[] | null, crossFor?: (c: MapCaravan) => readonly MapCrossing[]): number {
  let n = 0;
  const cargoSeen: string[] = [];
  const hits: CaravanHit[] = [];
  const vis = list.filter((c) => { const x = X(c.x), y = Z(c.z); return x > -20 && y > -20 && x < side + 20 && y < side + 20; });
  const fan = fanOffsets(vis.map((c) => ({ x: X(c.x), y: Z(c.z) })), 6 * scale, 9 * scale);
  mapLifeStats.fanned = fan.filter((f) => f.dx || f.dy).length;
  mapLifeStats.roads = 0;
  mapLifeStats.crossings = 0;
  mapLifeStats.crossList = [];
  ctx.save();
  for (const [ci, c] of vis.entries()) {
    const x = X(c.x) + fan[ci]!.dx, y = Z(c.z) + fan[ci]!.dy;
    const to = villages.find((v) => v.id === c.toId);
    const road = roadFor?.(c) ?? null; // MAP-REAL-26: on v2 the road still ahead along the trails
    if (to || road) { // where it is going: a faint dotted line
      ctx.strokeStyle = 'rgba(110,70,30,.45)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      if (road) for (const q of road.slice(1)) ctx.lineTo(X(q.x), Z(q.z));
      else ctx.lineTo(X(to!.center.x), Z(to!.center.z));
      ctx.stroke();
      ctx.setLineDash([]);
      if (road) mapLifeStats.roads++;
    }
    for (const q of crossFor?.(c) ?? []) {
      drawCrossing(ctx, X(q.x), Z(q.z), q.kind, scale); // MAP-REAL-28
      mapLifeStats.crossList.push({ id: c.id, kind: q.kind, x: q.x, z: q.z });
    }
    const dx = Math.sin(c.yaw), dy = Math.cos(c.yaw); // heading on the page (x right, z down)
    const L = 5 * scale, W = 3 * scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = '#8a5a2b'; // the cart bed
    ctx.strokeStyle = '#3d2a14';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-L, -W, 2 * L, 2 * W, 1.5);
    else ctx.rect(-L, -W, 2 * L, 2 * W);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b1d0e'; // wheels
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(-L * 0.2, s * (W + 0.8 * scale), 1.3 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    if (c.horse) { // the horse ahead of the cart
      ctx.fillStyle = '#6b4423';
      ctx.beginPath();
      ctx.ellipse(L + 4 * scale, 0, 3.2 * scale, 1.6 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    const icons = cargoIcons(c.cargo);
    if (icons) {
      ctx.font = `${Math.round(10 * Math.max(1, scale * 0.8))}px system-ui`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(icons, x + L + 3, y - W - 5);
      cargoSeen.push(icons);
    }
    hits.push({ id: c.id, px: x, py: y, r: Math.max(10, 7 * scale) });
    n++;
  }
  ctx.restore();
  mapLifeStats.hits = hits;
  mapLifeStats.caravans = n;
  mapLifeStats.cargo = cargoSeen.join(',');
  return n;
}

const CARGO_RGB: Record<string, string> = { wood: '#8a5a2b', stone: '#8d8a82', fiber: '#c9b45a', food: '#d08a3a', hide: '#9a6a4a', tools: '#5a6470', goods: '#b07a3a', coins: '#d8b040' };
const ANIM_FILL: Record<string, string> = { build: '#e07a2a', work: '#4f8a3a', walk: '#d8c39a', idle: '#9a958a' };

/** Village people on the close-up (k = px per metre, t = seconds for the builders' hammer). Returns how many were drawn. */
export function drawPeople(ctx: CanvasRenderingContext2D, list: readonly MapPerson[], X: (x: number) => number, Z: (z: number) => number, k: number, side: number, t: number): number {
  let n = 0;
  let builders = 0;
  let workers = 0;
  const r = Math.max(2.3, 0.45 * k); // px: a person stays a readable dot on the ×4 close-up (~1.6 px/m)
  ctx.save();
  for (const p of list) {
    if (p.hostile || p.anim === 'fight') continue; // non-violent maps: no fights shown
    const x = X(p.x), y = Z(p.z);
    if (x < -5 || y < -5 || x > side + 5 || y > side + 5) continue;
    ctx.fillStyle = ANIM_FILL[p.anim] ?? ANIM_FILL.idle!;
    ctx.strokeStyle = 'rgba(40,25,10,.8)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (p.anim === 'build') { // a hammer tick that rises and falls
      builders++;
      const a = -Math.PI / 4 + 0.6 * Math.sin(t * 6 + n);
      ctx.strokeStyle = '#3d2a14';
      ctx.lineWidth = Math.max(1, r * 0.4);
      ctx.beginPath();
      ctx.moveTo(x + r * 0.6, y - r * 0.6);
      ctx.lineTo(x + r * 0.6 + Math.cos(a) * r * 1.6, y - r * 0.6 + Math.sin(a) * r * 1.6);
      ctx.stroke();
    } else if (p.anim === 'work') workers++;
    if (p.cargo && p.cargo.amount > 0) { // what they carry, on their back
      ctx.fillStyle = CARGO_RGB[p.cargo.resource] ?? '#8a5a2b';
      ctx.beginPath();
      ctx.arc(x - Math.sin(p.yaw) * r * 1.1, y - Math.cos(p.yaw) * r * 1.1, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    n++;
  }
  ctx.restore();
  mapLifeStats.people = n;
  mapLifeStats.builders = builders;
  mapLifeStats.workers = workers;
  return n;
}

if (typeof window !== 'undefined') (window as unknown as { __tfMapLife?: unknown }).__tfMapLife = mapLifeStats;
